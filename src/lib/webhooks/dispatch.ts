import { createHmac } from "crypto";
import { db } from "@/lib/db";
import { webhookEndpoints } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { logger } from "@/lib/logger";
import type { WebhookEventType } from "@/lib/dto/webhook";

interface WebhookPayload {
  event: WebhookEventType;
  data: Record<string, unknown>;
  timestamp: string;
}

function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export async function dispatchWebhook(
  companyId: string,
  event: WebhookEventType,
  data: Record<string, unknown>,
): Promise<void> {
  const endpoints = await db.query.webhookEndpoints.findMany({
    where: and(
      eq(webhookEndpoints.companyId, companyId),
      eq(webhookEndpoints.isActive, true),
    ),
  });

  const matching = endpoints.filter((ep) =>
    (ep.events as string[]).includes(event),
  );

  const payload: WebhookPayload = {
    event,
    data,
    timestamp: new Date().toISOString(),
  };

  const body = JSON.stringify(payload);

  await Promise.allSettled(
    matching.map(async (endpoint) => {
      const signature = signPayload(body, endpoint.secret);

      try {
        const response = await fetch(endpoint.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-ScriptSync-Signature": `sha256=${signature}`,
            "X-ScriptSync-Event": event,
            "X-ScriptSync-Delivery": crypto.randomUUID(),
          },
          body,
          signal: AbortSignal.timeout(10_000),
        });

        logger.info(
          { endpointId: endpoint.id, event, status: response.status },
          "Webhook delivered",
        );

        await db
          .update(webhookEndpoints)
          .set({ lastDeliveredAt: new Date() })
          .where(eq(webhookEndpoints.id, endpoint.id));
      } catch (error) {
        logger.error(
          { endpointId: endpoint.id, event, error },
          "Webhook delivery failed",
        );
      }
    }),
  );
}

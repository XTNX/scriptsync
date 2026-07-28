import { type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { webhookEndpoints } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { createWebhookSchema } from "@/lib/dto/webhook";
import { requireSession } from "@/lib/auth/session";
import { assertCan } from "@/lib/auth/rbac";
import { ok, created, handleError } from "@/lib/api/response";
import { randomBytes } from "crypto";

export async function GET() {
  try {
    const session = await requireSession();
    assertCan(session.role, "webhook:manage");

    const endpoints = await db.query.webhookEndpoints.findMany({
      where: eq(webhookEndpoints.companyId, session.companyId),
    });

    return ok(endpoints);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    assertCan(session.role, "webhook:manage");

    const body = await request.json();
    const { url, events } = createWebhookSchema.parse(body);

    const [endpoint] = await db
      .insert(webhookEndpoints)
      .values({
        companyId: session.companyId,
        url,
        events,
        secret: randomBytes(32).toString("hex"),
      })
      .returning();

    return created(endpoint);
  } catch (error) {
    return handleError(error);
  }
}

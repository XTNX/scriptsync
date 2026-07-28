import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { logger } from "@/lib/logger";
import type { TokenPayload } from "@/lib/dto/auth";

type AuditAction = (typeof auditLogs.action.enumValues)[number];

interface AuditEntry {
  action: AuditAction;
  resourceType?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export async function writeAuditLog(
  session: TokenPayload,
  entry: AuditEntry,
): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      companyId: session.companyId,
      userId: session.sub,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      metadata: entry.metadata,
      ipAddress: entry.ipAddress,
      userAgent: entry.userAgent,
    });
  } catch (error) {
    logger.error({ error, entry }, "Failed to write audit log");
  }
}

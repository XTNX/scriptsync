import { type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { translations, segments, episodes, projects } from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";
import {
  updateTranslationSchema,
  reviewTranslationSchema,
} from "@/lib/dto/project";
import { requireSession } from "@/lib/auth/session";
import { assertCan } from "@/lib/auth/rbac";
import { writeAuditLog } from "@/lib/audit/logger";
import { dispatchWebhook } from "@/lib/webhooks/dispatch";
import { ok, created, handleError } from "@/lib/api/response";

async function verifySegmentAccess(segmentId: string, companyId: string) {
  const result = await db
    .select({ projectCompanyId: projects.companyId })
    .from(segments)
    .innerJoin(episodes, eq(segments.episodeId, episodes.id))
    .innerJoin(projects, eq(episodes.projectId, projects.id))
    .where(eq(segments.id, segmentId))
    .limit(1);

  if (result.length === 0) return false;
  return result[0].projectCompanyId === companyId;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ segmentId: string }> },
) {
  try {
    const { segmentId } = await params;
    const session = await requireSession();
    assertCan(session.role, "segment:read");

    if (!(await verifySegmentAccess(segmentId, session.companyId))) {
      return ok({ error: "Segment not found" }, 404);
    }

    const translation = await db.query.translations.findFirst({
      where: eq(translations.segmentId, segmentId),
      orderBy: [desc(translations.version)],
    });

    return ok(translation ?? null);
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ segmentId: string }> },
) {
  try {
    const { segmentId } = await params;
    const session = await requireSession();
    assertCan(session.role, "translation:update");

    if (!(await verifySegmentAccess(segmentId, session.companyId))) {
      return ok({ error: "Segment not found" }, 404);
    }

    const body = await request.json();
    const { text } = updateTranslationSchema.parse(body);

    const existing = await db.query.translations.findFirst({
      where: eq(translations.segmentId, segmentId),
      orderBy: [desc(translations.version)],
    });

    let result;
    if (existing) {
      [result] = await db
        .update(translations)
        .set({
          text,
          translatorId: session.sub,
          status: "translated",
          updatedAt: new Date(),
        })
        .where(eq(translations.id, existing.id))
        .returning();
    } else {
      [result] = await db
        .insert(translations)
        .values({
          segmentId,
          text,
          translatorId: session.sub,
          status: "translated",
          version: 1,
        })
        .returning();
    }

    await writeAuditLog(session, {
      action: "edit_translation",
      resourceType: "translation",
      resourceId: result.id,
    });

    await dispatchWebhook(session.companyId, "translation.submitted", {
      translationId: result.id,
      segmentId,
    });

    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ segmentId: string }> },
) {
  try {
    const { segmentId } = await params;
    const session = await requireSession();
    assertCan(session.role, "translation:review");

    if (!(await verifySegmentAccess(segmentId, session.companyId))) {
      return ok({ error: "Segment not found" }, 404);
    }

    const body = await request.json();
    const { status, reviewNote } = reviewTranslationSchema.parse(body);

    const existing = await db.query.translations.findFirst({
      where: eq(translations.segmentId, segmentId),
      orderBy: [desc(translations.version)],
    });

    if (!existing) {
      return ok({ error: "No translation to review" }, 400);
    }

    const [result] = await db
      .update(translations)
      .set({
        status,
        reviewerId: session.sub,
        reviewNote: reviewNote ?? null,
        updatedAt: new Date(),
      })
      .where(eq(translations.id, existing.id))
      .returning();

    const auditAction = status === "approved" ? "approve_segment" : "reject_segment";
    await writeAuditLog(session, {
      action: auditAction,
      resourceType: "translation",
      resourceId: result.id,
    });

    const webhookEvent = status === "approved" ? "translation.approved" : "translation.rejected";
    await dispatchWebhook(session.companyId, webhookEvent, {
      translationId: result.id,
      segmentId,
      status,
    });

    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}

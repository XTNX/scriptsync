import { type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { voiceAnnotations, segments, episodes, projects } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { assertCan } from "@/lib/auth/rbac";
import { writeAuditLog } from "@/lib/audit/logger";
import { dispatchWebhook } from "@/lib/webhooks/dispatch";
import { ok, created, handleError } from "@/lib/api/response";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";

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

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    assertCan(session.role, "audio:record");

    const formData = await request.formData();
    const file = formData.get("audio") as File | null;
    const segmentId = formData.get("segmentId") as string | null;
    const durationMs = Number(formData.get("durationMs") ?? 0);
    const note = formData.get("note") as string | null;

    if (!file || !segmentId) {
      return ok({ error: "audio file and segmentId are required" }, 400);
    }

    if (!(await verifySegmentAccess(segmentId, session.companyId))) {
      return ok({ error: "Segment not found" }, 404);
    }

    // Save file locally (demo mode — production uses S3 presigned upload)
    const uploadsDir = join(process.cwd(), "public", "uploads", session.companyId);
    await mkdir(uploadsDir, { recursive: true });

    const filename = `${segmentId}-${Date.now()}.wav`;
    const filepath = join(uploadsDir, filename);
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(filepath, buffer);

    const audioKey = `/uploads/${session.companyId}/${filename}`;

    const [annotation] = await db
      .insert(voiceAnnotations)
      .values({
        segmentId,
        userId: session.sub,
        audioKey,
        durationMs,
        note,
      })
      .returning();

    await writeAuditLog(session, {
      action: "record_audio",
      resourceType: "voice_annotation",
      resourceId: annotation.id,
      metadata: { segmentId, durationMs },
    });

    await dispatchWebhook(session.companyId, "audio.recorded", {
      annotationId: annotation.id,
      segmentId,
      durationMs,
    });

    return created(annotation);
  } catch (error) {
    return handleError(error);
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    assertCan(session.role, "audio:listen");

    const segmentId = request.nextUrl.searchParams.get("segmentId");
    if (!segmentId) {
      return ok({ error: "segmentId is required" }, 400);
    }

    if (!(await verifySegmentAccess(segmentId, session.companyId))) {
      return ok({ error: "Segment not found" }, 404);
    }

    const annotations = await db.query.voiceAnnotations.findMany({
      where: eq(voiceAnnotations.segmentId, segmentId),
      with: { user: { columns: { id: true, name: true, role: true } } },
      orderBy: (va, { desc }) => [desc(va.createdAt)],
    });

    return ok(annotations);
  } catch (error) {
    return handleError(error);
  }
}

import { type NextRequest } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { assertCan } from "@/lib/auth/rbac";
import { generateUploadUrl, generateDownloadUrl } from "@/lib/s3/presign";
import { writeAuditLog } from "@/lib/audit/logger";
import { ok, handleError } from "@/lib/api/response";

const presignRequestSchema = z.object({
  action: z.enum(["upload", "download"]),
  bucket: z.enum(["media", "audio"]),
  key: z.string().min(1).max(1024),
  contentType: z.string().optional(),
});

const BUCKET_MAP = {
  media: process.env.S3_BUCKET_MEDIA ?? "scriptsync-media",
  audio: process.env.S3_BUCKET_AUDIO ?? "scriptsync-audio",
} as const;

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const { action, bucket, key, contentType } = presignRequestSchema.parse(body);

    // Scope the key to the company for tenant isolation
    const scopedKey = `${session.companyId}/${key}`;
    const resolvedBucket = BUCKET_MAP[bucket];

    let result;

    if (action === "upload") {
      assertCan(session.role, "audio:record");
      result = await generateUploadUrl({
        bucket: resolvedBucket,
        key: scopedKey,
        contentType,
      });
    } else {
      assertCan(session.role, "episode:read");
      result = await generateDownloadUrl({
        bucket: resolvedBucket,
        key: scopedKey,
      });

      await writeAuditLog(session, {
        action: "download_media",
        resourceType: "media",
        metadata: { bucket, key: scopedKey },
      });
    }

    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}

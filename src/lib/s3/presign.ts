import { logger } from "@/lib/logger";

interface PresignedUrlOptions {
  bucket: string;
  key: string;
  expiresIn?: number;
  contentType?: string;
}

interface PresignedUrlResult {
  url: string;
  key: string;
  expiresAt: Date;
}

export async function generateUploadUrl(
  options: PresignedUrlOptions,
): Promise<PresignedUrlResult> {
  const { bucket, key, expiresIn = 3600 } = options;

  // In production, this would use @aws-sdk/s3-request-presigner:
  //
  //   const command = new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType });
  //   const url = await getSignedUrl(s3Client, command, { expiresIn });
  //
  // For the demo, we generate a mock presigned URL pattern:

  const expiresAt = new Date(Date.now() + expiresIn * 1000);
  const signature = Buffer.from(`${bucket}:${key}:${expiresAt.toISOString()}`)
    .toString("base64url");

  const url = `https://${bucket}.s3.${process.env.AWS_REGION ?? "eu-central-1"}.amazonaws.com/${key}?X-Amz-Expires=${expiresIn}&X-Amz-Signature=${signature}`;

  logger.info({ bucket, key, expiresIn }, "Generated presigned upload URL");

  return { url, key, expiresAt };
}

export async function generateDownloadUrl(
  options: Omit<PresignedUrlOptions, "contentType">,
): Promise<PresignedUrlResult> {
  const { bucket, key, expiresIn = 3600 } = options;

  const expiresAt = new Date(Date.now() + expiresIn * 1000);
  const cfDomain = process.env.CLOUDFRONT_DOMAIN;

  // CloudFront Signed URL pattern (production would use @aws-sdk/cloudfront-signer)
  if (cfDomain) {
    const policy = JSON.stringify({
      Statement: [
        {
          Resource: `https://${cfDomain}/${key}`,
          Condition: { DateLessThan: { "AWS:EpochTime": Math.floor(expiresAt.getTime() / 1000) } },
        },
      ],
    });

    const signature = Buffer.from(policy).toString("base64url");
    const url = `https://${cfDomain}/${key}?Policy=${signature}&Key-Pair-Id=${process.env.CLOUDFRONT_KEY_PAIR_ID}`;
    return { url, key, expiresAt };
  }

  const signature = Buffer.from(`${bucket}:${key}:${expiresAt.toISOString()}`)
    .toString("base64url");
  const url = `https://${bucket}.s3.${process.env.AWS_REGION ?? "eu-central-1"}.amazonaws.com/${key}?X-Amz-Expires=${expiresIn}&X-Amz-Signature=${signature}`;

  return { url, key, expiresAt };
}

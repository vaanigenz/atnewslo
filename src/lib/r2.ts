import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET_NAME && process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.startsWith("https://")
  );
}

export async function createR2PresignedUpload(key: string, contentType: string, bytes: number) {
  if (!isR2Configured()) {
    throw new Error("Cloudflare R2 credentials not configured in .env.local.");
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!
    }
  });

  const cmd = new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME!,
    Key: key,
    ContentLength: bytes,
    ContentType: contentType
  });

  const uploadUrl = await getSignedUrl(client, cmd, { expiresIn: 300, signableHeaders: new Set(["content-type","content-length"]) });
  const publicBase = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL || "").replace(/\/$/, "");
  return {
    uploadUrl,
    publicUrl: publicBase ? `${publicBase}/${key}` : key
  };
}

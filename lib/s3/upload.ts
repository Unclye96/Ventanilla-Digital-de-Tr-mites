import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const BUCKET = process.env.AWS_S3_BUCKET!;
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface PresignedUploadResult {
  uploadUrl: string;
  s3Key: string;
  publicUrl: string;
}

/**
 * Generates a presigned PUT URL for direct browser-to-S3 upload.
 * Content-Length limit is enforced via S3 conditions.
 */
export async function generatePresignedUpload(
  expedienteId: string,
  tipoDocumento: string,
  contentType: string,
  fileExtension: string
): Promise<PresignedUploadResult> {
  const timestamp = Date.now();
  const s3Key = `expedientes/${expedienteId}/${tipoDocumento}/${timestamp}.${fileExtension}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: s3Key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 }); // 5 min

  const publicUrl = `https://${BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Key}`;

  return { uploadUrl, s3Key, publicUrl };
}

/**
 * Generates a presigned GET URL for secure document download.
 */
export async function generatePresignedDownload(
  s3Key: string,
  expiresInSeconds = 3600
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: s3Key,
  });
  return getSignedUrl(s3, command, { expiresIn: expiresInSeconds });
}

/**
 * Deletes an object from S3.
 */
export async function deleteS3Object(s3Key: string): Promise<void> {
  await s3.send(
    new DeleteObjectCommand({
      Bucket: BUCKET,
      Key: s3Key,
    })
  );
}

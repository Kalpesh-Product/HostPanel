// @ts-nocheck
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { config } from "dotenv";

config();

const s3Client = new S3Client({
  region: process.env.PROJECT_AWS_REGION,
  credentials: {
    accessKeyId: process.env.PROJECT_AWS_ACCESS_KEY,
    secretAccessKey: process.env.PROJECT_AWS_SECRET_KEY,
  },
});

export async function uploadFileToS3(route, file) {
  try {
    const uploadParams = {
      Bucket: process.env.PROJECT_S3_BUCKET_NAME,
      Key: route,
      Body: file.buffer,
      ContentType: file.mimetype,
      ACL: "public-read",
    };

    const command = new PutObjectCommand(uploadParams);
    await s3Client.send(command);
    const fileUrl = `https://${process.env.PROJECT_S3_BUCKET_NAME}.s3.${process.env.PROJECT_AWS_REGION}.amazonaws.com/${route}`;
    return {
      id: route,
      url: fileUrl,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`S3 upload failed: ${message}`);
  }
}

// Keeps the client filename ("Fire NOC 2026.pdf") while dropping characters S3
// keys should not carry.
export function toSafeS3FileName(name, fallback = "document") {
  const base = String(name || "")
    .replace(/[^A-Za-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(-120);
  return base || fallback;
}

// Private objects are read through the authenticated API.
export async function uploadPrivateFileToS3(key, file) {
  try {
    const command = new PutObjectCommand({
      Bucket: process.env.PROJECT_S3_BUCKET_NAME,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype || "application/octet-stream",
    });
    await s3Client.send(command);
    return {
      key,
      name: String(file.originalname || "").slice(0, 200),
      mimeType: file.mimetype || "application/octet-stream",
      size: Number(file.size || file.buffer?.length || 0),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`S3 upload failed: ${message}`);
  }
}

export async function deleteFileFromS3ByKey(key) {
  if (!key) return { success: true };
  await s3Client.send(
    new DeleteObjectCommand({ Bucket: process.env.PROJECT_S3_BUCKET_NAME, Key: key }),
  );
  return { success: true };
}

export async function deleteFileFromS3ByUrl(fileUrl) {
  const urlObj = new URL(fileUrl);
  const key = decodeURIComponent(urlObj.pathname.slice(1));

  // Step 2: Prepare and send the delete command
  const deleteParams = {
    Bucket: process.env.PROJECT_S3_BUCKET_NAME,
    Key: key,
  };

  const command = new DeleteObjectCommand(deleteParams);
  await s3Client.send(command);

  return { success: true, message: "File deleted successfully" };
}

// Pulls an object's raw bytes + content type back out of S3 so the API can
// stream it to the browser with a Content-Disposition: attachment header.
// This gives the frontend a same-origin (API) download that never touches
// the S3 bucket's CORS config, so the blob-fetch in report-download.ts no
// longer fails and silently falls back to opening the file in a new tab.
export async function getFileFromS3ByUrl(fileUrl) {
  const urlObj = new URL(fileUrl);
  const key = decodeURIComponent(urlObj.pathname.slice(1));
  return getFileFromS3ByKey(key);
}

export async function getFileFromS3ByKey(key) {
  const command = new GetObjectCommand({
    Bucket: process.env.PROJECT_S3_BUCKET_NAME,
    Key: key,
  });

  const response = await s3Client.send(command);
  const bytes = await response.Body.transformToByteArray();

  return {
    data: Buffer.from(bytes),
    contentType: response.ContentType || "application/octet-stream",
  };
}


import { LocalThumbnailStorage } from './local-storage';
import { S3ThumbnailStorage } from './s3-storage';
import type { ThumbnailStorage } from './storage';

/**
 * Returns true when all required S3/R2 configuration variables are set and non-empty.
 */
export function isS3Configured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(
    env.S3_BUCKET?.trim() &&
      env.S3_ACCESS_KEY_ID?.trim() &&
      env.S3_SECRET_ACCESS_KEY?.trim() &&
      env.S3_ENDPOINT?.trim(),
  );
}

/**
 * Creates the configured ThumbnailStorage adapter (S3/R2 when configured, otherwise local disk).
 */
export function createThumbnailStorage(
  env: NodeJS.ProcessEnv = process.env,
): ThumbnailStorage {
  if (isS3Configured(env)) {
    return new S3ThumbnailStorage({
      endpoint: env.S3_ENDPOINT!.trim(),
      region: env.S3_REGION?.trim() || 'auto',
      bucket: env.S3_BUCKET!.trim(),
      accessKeyId: env.S3_ACCESS_KEY_ID!.trim(),
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!.trim(),
      publicBaseUrl: env.S3_PUBLIC_BASE_URL?.trim() || undefined,
    });
  }
  return new LocalThumbnailStorage();
}

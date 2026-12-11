export const THUMBNAIL_STORAGE = Symbol('ThumbnailStorage');

export interface ThumbnailStorage {
  uploadUrl(key: string, contentType: string, ttlSeconds: number): Promise<string>;
  downloadUrl(key: string, ttlSeconds: number): Promise<string>;
  exists(key: string): Promise<boolean>;
  putObject(key: string, contentType: string, bytes: Buffer): Promise<void>;
  remove(key: string): Promise<void>;
}

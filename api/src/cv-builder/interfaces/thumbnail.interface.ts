export interface ThumbnailUploadUrl {
  key: string;
  uploadUrl: string;
  contentType: string;
  expiresInSeconds: number;
}

export interface ThumbnailDownloadUrl {
  key: string;
  downloadUrl: string;
  expiresInSeconds: number;
}

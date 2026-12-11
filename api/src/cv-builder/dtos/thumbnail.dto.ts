import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum } from 'class-validator';

export enum ThumbnailContentType {
  JPEG = 'image/jpeg',
  PNG = 'image/png',
  WEBP = 'image/webp',
}

export class ThumbnailUploadRequestDto {
  @ApiProperty({ enum: ThumbnailContentType })
  @IsEnum(ThumbnailContentType)
  contentType: ThumbnailContentType;
}

export class ThumbnailUploadUrlResponseDto {
  @ApiProperty({ description: 'Stable object key stored with the CV or CV template' })
  @Expose()
  key: string;

  @ApiProperty({ description: 'Short-lived URL used to upload the asset with an HTTP PUT request' })
  @Expose()
  uploadUrl: string;

  @ApiProperty({ description: 'MIME type that should be sent in the upload Content-Type header' })
  @Expose()
  contentType: string;

  @ApiProperty({ description: 'Number of seconds before the signed URL expires' })
  @Expose()
  expiresInSeconds: number;
}

export class ThumbnailDownloadUrlResponseDto {
  @ApiProperty({ description: 'Stable object key stored with the CV or CV template' })
  @Expose()
  key: string;

  @ApiProperty({ description: 'Short-lived URL used to download the asset' })
  @Expose()
  downloadUrl: string;

  @ApiProperty({ description: 'Number of seconds before the signed URL expires' })
  @Expose()
  expiresInSeconds: number;
}

import { Expose, Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  CV_VERSION_SOURCES,
  type CvVersionSnapshot,
  type CvVersionSource,
} from '../schemas/cv-version.schema';

export class CreateCvVersionDto {
  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;

  @Expose()
  @IsOptional()
  @IsIn(CV_VERSION_SOURCES)
  source?: CvVersionSource;
}

export class CvVersionResponseDto {
  @Expose()
  @Transform(({ obj }) => obj._id?.toString() ?? obj.id)
  id: string;

  @Expose()
  @Transform(({ obj }) => obj.cvId?.toString())
  cvId: string;

  @Expose()
  versionNumber: number;

  @Expose()
  label: string;

  @Expose()
  source: CvVersionSource;

  @Expose()
  snapshot: CvVersionSnapshot;

  @Expose()
  createdAt: Date;
}

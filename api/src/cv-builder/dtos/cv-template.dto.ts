import { PartialType } from '@nestjs/mapped-types';
import { Expose, Transform, Type } from 'class-transformer';
import { ArrayNotEmpty, IsString, IsNotEmpty, IsArray, IsOptional, ValidateNested } from 'class-validator';
import { Types } from 'mongoose';

export class CvTemplateRequestDto {
  @Expose()
  @IsString()
  @IsNotEmpty()
  name: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  description: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  template: string;

  @Expose()
  @IsArray()
  @IsString({ each: true })
  tags: string[];
}

export class BatchCvTemplateRequestDto {
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CvTemplateRequestDto)
  templates: CvTemplateRequestDto[];
}

export class UpdateCvTemplateRequestDto extends PartialType(CvTemplateRequestDto) {}

export class CvTemplateResponseDto {
  @Expose()
  @IsString()
  @IsNotEmpty()
  @Transform(({ obj }) => (<Types.ObjectId>obj._id).toString())
  id: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  name: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  description: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  template: string;

  @Expose()
  @IsArray()
  @IsString({ each: true })
  tags: string[];

  @Expose()
  @IsOptional()
  @IsString()
  thumbnailKey?: string;

  @Expose()
  createdAt?: Date;

  @Expose()
  updatedAt?: Date;
}

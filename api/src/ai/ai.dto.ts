import { Expose, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import type { AiImproveMode, AiImproveSection, AiProviderId } from './ai.types';

export const AI_PROVIDER_IDS = [
  'ollama',
  'agy',
  'claude',
  'codex',
  'gemini',
  'grok',
  'heuristic',
] as const;

export class UpdateAiConfigDto {
  @Expose()
  @IsOptional()
  @IsIn(AI_PROVIDER_IDS)
  provider?: AiProviderId;

  @Expose()
  @IsOptional()
  @IsString()
  ollamaUrl?: string;

  @Expose()
  @IsOptional()
  @IsString()
  ollamaModel?: string;

  @Expose()
  @IsOptional()
  @IsString()
  cliModel?: string;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(5000)
  @Max(180000)
  timeoutMs?: number;

  @Expose()
  @IsOptional()
  @IsBoolean()
  fallbackToHeuristic?: boolean;
}

export class TestAiConfigDto {
  @Expose()
  @IsOptional()
  @IsIn(AI_PROVIDER_IDS)
  provider?: AiProviderId;

  @Expose()
  @IsOptional()
  @IsString()
  ollamaUrl?: string;

  @Expose()
  @IsOptional()
  @IsString()
  ollamaModel?: string;

  @Expose()
  @IsOptional()
  @IsString()
  cliModel?: string;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(5000)
  @Max(180000)
  timeoutMs?: number;
}

export class AiRefreshRequestDto {
  @Expose()
  @IsOptional()
  @IsIn(AI_PROVIDER_IDS)
  provider?: AiProviderId;

  @Expose()
  @IsOptional()
  @IsString()
  ollamaUrl?: string;
}

export const AI_IMPROVE_SECTIONS = [
  'summary',
  'workExperience',
  'project',
  'education',
  'customSection',
] as const;

export const AI_IMPROVE_MODES = ['tighten', 'impact', 'ats', 'custom'] as const;

export class AiImproveContextDto {
  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  jobTitle?: string;

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  employer?: string;

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  projectName?: string;

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  builtAt?: string;

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  degree?: string;

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  school?: string;

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  sectionTitle?: string;

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  targetRole?: string;
}

export class AiImproveTextDto {
  @Expose()
  @IsIn(AI_IMPROVE_SECTIONS)
  section: AiImproveSection;

  @Expose()
  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  text: string;

  @Expose()
  @IsOptional()
  @IsIn(AI_IMPROVE_MODES)
  mode?: AiImproveMode;

  @Expose()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  instruction?: string;

  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => AiImproveContextDto)
  context?: AiImproveContextDto;
}

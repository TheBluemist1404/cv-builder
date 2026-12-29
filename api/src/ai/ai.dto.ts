import { Expose } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import type { AiProviderId } from './ai.types';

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

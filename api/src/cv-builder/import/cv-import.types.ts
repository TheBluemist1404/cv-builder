import type { CreateCvInput } from '../interfaces';

export type ExtractedCvDraft = Omit<CreateCvInput, 'userId' | 'templateId'>;

export type CvImportParserEngine =
  | 'heuristic'
  | 'ollama'
  | 'agy'
  | 'claude'
  | 'codex'
  | 'gemini'
  | 'grok';

export type CvImportMode = 'auto' | 'heuristic' | 'ollama';

export interface CvImportMeta {
  sourceFormat: string;
  textExtractor: string;
  parserEngine: CvImportParserEngine;
  model?: string;
  warnings: string[];
}

export interface CvImportExtractResult {
  draft: ExtractedCvDraft;
  parserEngine: CvImportParserEngine;
  model?: string;
  warnings: string[];
}

export interface CvImportExtractor {
  extract(input: {
    text: string;
    filename?: string;
  }): Promise<CvImportExtractResult> | CvImportExtractResult;
}

export interface CvImportResponse<TCv = unknown> {
  cv: TCv;
  importMeta: CvImportMeta;
}

export interface Stage1ExtractionResult {
  text: string;
  sourceFormat: string;
  textExtractor: string;
  warnings: string[];
}

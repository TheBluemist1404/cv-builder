import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AiRuntimeService } from '../../ai';
import { CVTemplateCollectionName } from '../../constants';
import { CVTemplateDocument } from '../schemas/cv-template.schema';
import { CvDocument } from '../schemas/cv.schema';
import { CvService } from '../services/cv.service';
import type { CvImportExtractResult, CvImportMeta } from './cv-import.types';
import { DocumentTextExtractor } from './document-text-extractor';
import { HeuristicCvParser } from './heuristic-cv-parser';
import {
  CV_EXTRACTION_SYSTEM_PROMPT,
  OllamaCvRefiner,
  sanitizeAiCvDraft,
  stripJsonFences,
} from './ollama-cv-refiner';

export const DEFAULT_IMPORT_TEMPLATE_ID = '6970e7f360ca813431fafbcb';

@Injectable()
export class CvImportService {
  private readonly textExtractor: DocumentTextExtractor;
  private readonly refiner: OllamaCvRefiner;
  private readonly heuristicParser: HeuristicCvParser;

  constructor(
    private readonly cvService: CvService,
    @InjectModel(CVTemplateCollectionName)
    private readonly cvTemplateModel: Model<CVTemplateDocument>,
    @Optional() textExtractor?: DocumentTextExtractor,
    @Optional() refiner?: OllamaCvRefiner,
    @Optional() private readonly aiRuntime?: AiRuntimeService,
    @Optional() heuristicParser?: HeuristicCvParser,
  ) {
    this.textExtractor = textExtractor ?? new DocumentTextExtractor();
    this.heuristicParser = heuristicParser ?? new HeuristicCvParser();
    this.refiner = refiner ?? new OllamaCvRefiner(this.heuristicParser);
  }

  private async runStage2Extraction(
    text: string,
    filename?: string,
  ): Promise<CvImportExtractResult> {
    if (process.env.CV_IMPORT_EXTRACTOR === 'heuristic') {
      return this.heuristicParser.extract({ text, filename });
    }

    const config = this.aiRuntime ? await this.aiRuntime.getConfig() : null;
    if (!config) {
      return this.refiner.extract({ text, filename });
    }

    if (config.provider === 'heuristic') {
      return this.heuristicParser.extract({ text, filename });
    }

    if (config.provider === 'ollama') {
      const result = await this.refiner.extract(
        { text, filename },
        {
          mode: 'ollama',
          ollamaUrl: config.ollamaUrl,
          model: config.ollamaModel,
          chatTimeoutMs: config.timeoutMs,
        },
      );
      if (!config.fallbackToHeuristic && result.parserEngine !== 'ollama') {
        throw new BadGatewayException(
          result.warnings.at(-1) || 'Ollama CV refinement failed.',
        );
      }
      return result;
    }

    const baseline = this.heuristicParser.extract({ text, filename });
    try {
      const completion = await this.aiRuntime!.complete(
        {
          systemPrompt: CV_EXTRACTION_SYSTEM_PROMPT,
          userPrompt: `Refine this extracted CV text into JSON.\n\nCV TEXT:\n${text.slice(0, 14_000)}`,
          jsonMode: true,
          timeoutMs: config.timeoutMs,
        },
        config,
      );
      const parsedJson: unknown = JSON.parse(stripJsonFences(completion.text));
      const refined = sanitizeAiCvDraft(parsedJson, baseline.draft);
      if (!refined) {
        throw new Error(`${config.provider} returned non-object JSON.`);
      }
      return {
        draft: refined,
        parserEngine: config.provider,
        ...(completion.model ? { model: completion.model } : {}),
        warnings: baseline.warnings,
      };
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'AI refinement failed.';
      if (!config.fallbackToHeuristic) {
        throw new BadGatewayException(detail);
      }
      return {
        ...baseline,
        warnings: [
          ...baseline.warnings,
          `${config.provider} refinement failed (${detail}); used heuristic parser.`,
        ],
      };
    }
  }

  private async resolveImportTemplateId(requestedTemplateId?: string): Promise<string> {
    const trimmed = requestedTemplateId?.trim();
    if (trimmed) {
      return trimmed;
    }

    const defaultObjectId = new Types.ObjectId(DEFAULT_IMPORT_TEMPLATE_ID);
    const defaultExists = await this.cvTemplateModel
      .exists({ _id: defaultObjectId, deletedAt: { $exists: false } })
      .exec();

    if (defaultExists) {
      return DEFAULT_IMPORT_TEMPLATE_ID;
    }

    const fallback = await this.cvTemplateModel
      .findOne({ deletedAt: { $exists: false } })
      .sort({ updatedAt: -1 })
      .exec();

    if (!fallback) {
      throw new BadRequestException('No CV template available for import.');
    }

    return fallback._id.toString();
  }

  async importCvFromFile(
    file: Express.Multer.File,
    userId: Types.ObjectId,
    requestedTemplateId?: string,
  ): Promise<{ cv: CvDocument; importMeta: CvImportMeta }> {
    const stage1 = await this.textExtractor.extract(file);
    const stage2 = await this.runStage2Extraction(stage1.text, file.originalname);

    const templateId = await this.resolveImportTemplateId(requestedTemplateId);
    const cv = await this.cvService.createCv({
      ...stage2.draft,
      userId,
      templateId,
    });

    const importMeta: CvImportMeta = {
      sourceFormat: stage1.sourceFormat,
      textExtractor: stage1.textExtractor,
      parserEngine: stage2.parserEngine,
      ...(stage2.model ? { model: stage2.model } : {}),
      warnings: [...stage1.warnings, ...stage2.warnings],
    };

    return { cv, importMeta };
  }
}

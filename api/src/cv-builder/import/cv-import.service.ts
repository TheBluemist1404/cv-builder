import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CVTemplateCollectionName } from '../../constants';
import { CVTemplateDocument } from '../schemas/cv-template.schema';
import { CvDocument } from '../schemas/cv.schema';
import { CvService } from '../services/cv.service';
import type { CvImportExtractor, CvImportMeta } from './cv-import.types';
import { DocumentTextExtractor } from './document-text-extractor';
import { OllamaCvRefiner } from './ollama-cv-refiner';

export const DEFAULT_IMPORT_TEMPLATE_ID = '6970e7f360ca813431fafbcb';

@Injectable()
export class CvImportService {
  private readonly textExtractor: DocumentTextExtractor;
  private readonly refiner: CvImportExtractor;

  constructor(
    private readonly cvService: CvService,
    @InjectModel(CVTemplateCollectionName)
    private readonly cvTemplateModel: Model<CVTemplateDocument>,
    @Optional() textExtractor?: DocumentTextExtractor,
    @Optional() refiner?: OllamaCvRefiner,
  ) {
    this.textExtractor = textExtractor ?? new DocumentTextExtractor();
    this.refiner = refiner ?? new OllamaCvRefiner();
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
    const stage2 = await this.refiner.extract({
      text: stage1.text,
      filename: file.originalname,
    });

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

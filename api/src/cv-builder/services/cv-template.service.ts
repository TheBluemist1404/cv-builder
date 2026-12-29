import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, Model } from 'mongoose';
import { THUMBNAIL_STORAGE, ThumbnailStorage } from '../../storage';
import { CVTemplateCollectionName } from '../../constants';

import { ThumbnailContentType, type PaginatedResponseDto } from '../dtos';
import { CreateCVTemplateInput, ThumbnailDownloadUrl, ThumbnailUploadUrl, UpdateCVTemplateInput } from '../interfaces';
import { CVTemplateDocument } from '../schemas/cv-template.schema';

const PRESIGNED_URL_EXPIRATION_SECONDS = 300;
const CATALOG_TAGS = ['modern', 'simple', 'ats', 'creative'] as const;

export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface TemplateTagFacetRow {
  all?: Array<{ count?: number }>;
  byTag?: Array<{ _id: string; count: number }>;
}

@Injectable()
export class CvTemplateService {
  constructor(
    @InjectModel(CVTemplateCollectionName)
    private readonly cvTemplateModel: Model<CVTemplateDocument>,
    @Inject(THUMBNAIL_STORAGE) private readonly storage: ThumbnailStorage,
  ) {}

  private async computeTagCounts(
    baseFilter: Record<string, unknown>,
  ): Promise<Record<string, number> | undefined> {
    if (typeof this.cvTemplateModel.aggregate !== 'function') {
      return undefined;
    }

    const aggregation = this.cvTemplateModel.aggregate<TemplateTagFacetRow>([
      { $match: baseFilter },
      {
        $facet: {
          all: [{ $count: 'count' }],
          byTag: [
            { $unwind: '$tags' },
            { $match: { tags: { $in: [...CATALOG_TAGS] } } },
            { $group: { _id: '$tags', count: { $sum: 1 } } },
          ],
        },
      },
    ]);

    const rows =
      aggregation && typeof (aggregation as { exec?: unknown }).exec === 'function'
        ? await (aggregation as { exec: () => Promise<TemplateTagFacetRow[]> }).exec()
        : await aggregation;

    const facet = rows?.[0];
    const counts: Record<string, number> = {
      all: facet?.all?.[0]?.count ?? 0,
      modern: 0,
      simple: 0,
      ats: 0,
      creative: 0,
    };

    for (const entry of facet?.byTag ?? []) {
      if (entry._id in counts) {
        counts[entry._id] = entry.count;
      }
    }

    return counts;
  }

  async getAllTemplates(
    page: number,
    pageSize: number,
    options?: { q?: string; tag?: string },
  ): Promise<PaginatedResponseDto<CVTemplateDocument>> {
    const skip = (page - 1) * pageSize;
    const baseFilter: Record<string, unknown> = { deletedAt: { $exists: false } };

    const trimmedQ = options?.q?.trim();
    if (trimmedQ) {
      const regex = new RegExp(escapeRegExp(trimmedQ), 'i');
      baseFilter.$or = [{ name: regex }, { description: regex }, { tags: regex }];
    }

    const filter: Record<string, unknown> = { ...baseFilter };
    const trimmedTag = options?.tag?.trim();
    if (trimmedTag && trimmedTag !== 'all-templates') {
      filter.tags = trimmedTag;
    }

    const [items, total, tagCounts] = await Promise.all([
      this.cvTemplateModel
        .find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .exec(),
      this.cvTemplateModel.countDocuments(filter).exec(),
      this.computeTagCounts(baseFilter),
    ]);

    return tagCounts ? { items, total, page, pageSize, tagCounts } : { items, total, page, pageSize };
  }

  async getTemplateById(id: Types.ObjectId): Promise<CVTemplateDocument> {
    const template = await this.cvTemplateModel.findOne({ _id: id, deletedAt: { $exists: false } }).exec();
    if (!template) throw new NotFoundException('CV template not found!');

    return template;
  }

  async getSavedTemplatesByUserId(
    userId: Types.ObjectId,
    page: number,
    pageSize: number,
  ): Promise<PaginatedResponseDto<CVTemplateDocument>> {
    const skip = (page - 1) * pageSize;
    const filter = { savedBy: userId, deletedAt: { $exists: false } };
    const [items, total] = await Promise.all([
      this.cvTemplateModel
        .find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .exec(),
      this.cvTemplateModel.countDocuments(filter).exec(),
    ]);
    return { items, total, page, pageSize };
  }

  async createTemplate(template: CreateCVTemplateInput): Promise<CVTemplateDocument> {
    const newTemplate = await this.cvTemplateModel.create(template);
    return newTemplate;
  }

  async createTemplates(templates: CreateCVTemplateInput[]): Promise<CVTemplateDocument[]> {
    return this.cvTemplateModel.insertMany(
      templates.map((template) => ({
        ...template,
        supportsPhoto: template.supportsPhoto ?? false,
      })),
    );
  }

  async updateTemplateById(id: Types.ObjectId, update: UpdateCVTemplateInput): Promise<CVTemplateDocument> {
    const template = await this.cvTemplateModel
      .findOneAndUpdate({ _id: id, deletedAt: { $exists: false } }, update, { new: true, runValidators: true })
      .exec();
    if (!template) throw new NotFoundException('Cannot update template!');

    return template;
  }

  async createThumbnailUploadUrl(id: Types.ObjectId, contentType: ThumbnailContentType): Promise<ThumbnailUploadUrl> {
    await this.getTemplateById(id);
    const key = `cv-template-thumbnails/${id.toString()}/thumbnail`;
    const uploadUrl = await this.storage.uploadUrl(
      key,
      contentType,
      PRESIGNED_URL_EXPIRATION_SECONDS,
    );

    return {
      key,
      uploadUrl,
      contentType,
      expiresInSeconds: PRESIGNED_URL_EXPIRATION_SECONDS,
    };
  }

  async confirmThumbnailUpload(id: Types.ObjectId): Promise<CVTemplateDocument> {
    const template = await this.getTemplateById(id);
    const key = `cv-template-thumbnails/${id.toString()}/thumbnail`;
    if (!(await this.storage.exists(key))) {
      throw new NotFoundException('CV template thumbnail upload not found!');
    }

    if (template.thumbnailKey !== key) {
      template.thumbnailKey = key;
      await template.save();
    }

    return template;
  }

  async getThumbnailDownloadUrl(id: Types.ObjectId): Promise<ThumbnailDownloadUrl> {
    const template = await this.getTemplateById(id);
    if (!template.thumbnailKey || !(await this.storage.exists(template.thumbnailKey))) {
      throw new NotFoundException('CV template thumbnail not found!');
    }

    const downloadUrl = await this.storage.downloadUrl(
      template.thumbnailKey,
      PRESIGNED_URL_EXPIRATION_SECONDS,
    );

    return {
      key: template.thumbnailKey,
      downloadUrl,
      expiresInSeconds: PRESIGNED_URL_EXPIRATION_SECONDS,
    };
  }

  async deleteThumbnail(id: Types.ObjectId): Promise<void> {
    const template = await this.getTemplateById(id);
    if (!template.thumbnailKey) throw new NotFoundException('CV template thumbnail not found!');

    const key = template.thumbnailKey;
    template.thumbnailKey = undefined;
    await template.save();
    await this.storage.remove(key);
  }

  async removeTemplateById(id: Types.ObjectId): Promise<void> {
    const result = await this.cvTemplateModel
      .findOneAndUpdate(
        { _id: id, deletedAt: { $exists: false } },
        { $set: { deletedAt: new Date() } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!result) throw new NotFoundException('Cannot delete template!');

    if (result.thumbnailKey) {
      await this.storage.remove(result.thumbnailKey);
    }
  }

  async removeSavedTemplateByUserId(id: Types.ObjectId, userId: Types.ObjectId): Promise<CVTemplateDocument> {
    const template = await this.cvTemplateModel
      .findOneAndUpdate({ _id: id, deletedAt: { $exists: false } }, { $pull: { savedBy: userId } }, { new: true })
      .exec();

    if (!template) throw new NotFoundException('CV template not found!');

    return template;
  }

  async saveTemplateByUserId(id: Types.ObjectId, userId: Types.ObjectId): Promise<CVTemplateDocument> {
    const template = await this.cvTemplateModel
      .findOneAndUpdate({ _id: id, deletedAt: { $exists: false } }, { $addToSet: { savedBy: userId } }, { new: true })
      .exec();

    if (!template) throw new NotFoundException('CV template not found!');

    return template;
  }
}

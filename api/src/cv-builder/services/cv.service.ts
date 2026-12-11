import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { randomBytes } from 'node:crypto';
import { THUMBNAIL_STORAGE, ThumbnailStorage } from '../../storage';
import { CVCollectionName, CVTemplateCollectionName } from '../../constants';

import { ThumbnailContentType, type PaginatedResponseDto } from '../dtos';
import { CreateCvInput, ThumbnailDownloadUrl, ThumbnailUploadUrl, UpdateCvInput } from '../interfaces';
import { CvDocument } from '../schemas/cv.schema';
import { CVTemplateDocument } from '../schemas/cv-template.schema';
import { escapeRegExp } from './cv-template.service';

const PRESIGNED_URL_EXPIRATION_SECONDS = 300;

type CvAssetKind = 'thumbnail' | 'photo';

const CV_ASSET_CONFIG: Record<
  CvAssetKind,
  {
    field: 'thumbnailKey' | 'photoKey';
    label: string;
    buildKey: (userId: Types.ObjectId, cvId: Types.ObjectId) => string;
  }
> = {
  thumbnail: {
    field: 'thumbnailKey',
    label: 'CV thumbnail',
    buildKey: (userId, cvId) =>
      `cv-thumbnails/${userId.toString()}/${cvId.toString()}/thumbnail`,
  },
  photo: {
    field: 'photoKey',
    label: 'CV profile photo',
    buildKey: (userId, cvId) =>
      `cv-photos/${userId.toString()}/${cvId.toString()}/photo`,
  },
};

function cloneSectionSubdocs<T>(items: T[] | undefined): Array<Record<string, unknown>> {
  if (!Array.isArray(items)) return [];
  return items.map((item) => {
    const raw =
      item && typeof item === 'object' && 'toObject' in item && typeof (item as { toObject?: () => unknown }).toObject === 'function'
        ? ((item as { toObject: () => Record<string, unknown> }).toObject())
        : { ...(item as Record<string, unknown>) };
    const { _id: _ignored, ...rest } = raw;
    return rest;
  });
}

function clonePlainObject<T>(value: T | undefined, fallback: Record<string, unknown>): Record<string, unknown> {
  if (!value || typeof value !== 'object') return { ...fallback };
  if ('toObject' in value && typeof (value as { toObject?: () => unknown }).toObject === 'function') {
    const raw = (value as { toObject: () => Record<string, unknown> }).toObject();
    const { _id: _ignored, ...rest } = raw;
    return rest;
  }
  const { _id: _ignored, ...rest } = value as Record<string, unknown>;
  return rest;
}

function cloneCvContents(source: CvDocument): Record<string, unknown> {
  const cloned: Record<string, unknown> = {
    description: source.description ?? '',
    personalDetails: clonePlainObject(source.personalDetails, {
      jobTitle: '',
      firstName: '',
      lastName: '',
      email: '',
      phoneNumber: '',
    }),
    professionalSummary: clonePlainObject(source.professionalSummary, {
      summary: '',
    }),
    education: cloneSectionSubdocs(source.education),
    workExperience: cloneSectionSubdocs(source.workExperience),
    socialLinks: cloneSectionSubdocs(source.socialLinks),
    skills: cloneSectionSubdocs(source.skills),
    projects: cloneSectionSubdocs(source.projects),
    customSections: cloneSectionSubdocs(source.customSections),
  };

  if (source.style && typeof source.style === 'object') {
    cloned.style = clonePlainObject(source.style, {});
  }

  return cloned;
}

@Injectable()
export class CvService {
  constructor(
    @InjectModel(CVCollectionName)
    private readonly cvModel: Model<CvDocument>,
    @InjectModel(CVTemplateCollectionName)
    private readonly cvTemplateModel: Model<CVTemplateDocument>,
    @Inject(THUMBNAIL_STORAGE) private readonly storage: ThumbnailStorage,
  ) {}

  private async resolveTemplateObjectId(
    templateId: string | Types.ObjectId,
  ): Promise<Types.ObjectId> {
    const templateIdStr =
      templateId instanceof Types.ObjectId ? templateId.toString() : templateId;

    if (!templateIdStr || !Types.ObjectId.isValid(templateIdStr)) {
      throw new BadRequestException('Invalid CV template ID');
    }

    const templateObjectId = new Types.ObjectId(templateIdStr);
    const exists = await this.cvTemplateModel
      .exists({ _id: templateObjectId, deletedAt: { $exists: false } })
      .exec();

    if (!exists) {
      throw new BadRequestException('CV template not found');
    }

    return templateObjectId;
  }

  async getCvById(cvId: Types.ObjectId, userId: Types.ObjectId): Promise<CvDocument> {
    const cv = await this.cvModel.findOne({ _id: cvId, userId, deletedAt: { $exists: false } }).exec();
    if (!cv) throw new NotFoundException('CV not found!');

    return cv;
  }

  async getAllUserCvs(
    userId: Types.ObjectId,
    page: number,
    pageSize: number,
    q?: string,
  ): Promise<PaginatedResponseDto<CvDocument>> {
    const skip = (page - 1) * pageSize;
    const filter: Record<string, unknown> = { userId, deletedAt: { $exists: false } };
    const trimmedQ = q?.trim();
    if (trimmedQ) {
      const regex = new RegExp(escapeRegExp(trimmedQ), 'i');
      filter.$or = [
        { title: regex },
        { description: regex },
        { 'personalDetails.jobTitle': regex },
      ];
    }
    const [items, total] = await Promise.all([
      this.cvModel
        .find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .exec(),
      this.cvModel.countDocuments(filter).exec(),
    ]);
    return { items, total, page, pageSize };
  }

  async createCv(cvData: CreateCvInput): Promise<CvDocument> {
    const templateObjectId = await this.resolveTemplateObjectId(cvData.templateId);
    const newCv = await this.cvModel.create({
      ...cvData,
      templateId: templateObjectId,
    });
    return newCv;
  }

  async updateCvById(cvId: Types.ObjectId, userId: Types.ObjectId, update: UpdateCvInput): Promise<CvDocument> {
    const normalizedUpdate: Record<string, unknown> = { ...update };
    if (update.templateId !== undefined) {
      normalizedUpdate.templateId = await this.resolveTemplateObjectId(
        update.templateId,
      );
    }

    const cv = await this.cvModel
      .findOneAndUpdate({ _id: cvId, userId, deletedAt: { $exists: false } }, normalizedUpdate, {
        new: true,
        runValidators: true,
      })
      .exec();
    if (!cv) throw new NotFoundException('Cannot update cv!');
    return cv;
  }

  private async createAssetUploadUrl(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
    kind: CvAssetKind,
    contentType: ThumbnailContentType,
  ): Promise<ThumbnailUploadUrl> {
    await this.getCvById(cvId, userId);
    const key = CV_ASSET_CONFIG[kind].buildKey(userId, cvId);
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

  private async confirmAssetUpload(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
    kind: CvAssetKind,
  ): Promise<CvDocument> {
    const cv = await this.getCvById(cvId, userId);
    const config = CV_ASSET_CONFIG[kind];
    const key = config.buildKey(userId, cvId);
    if (!(await this.storage.exists(key))) {
      throw new NotFoundException(`${config.label} upload not found!`);
    }

    if (cv[config.field] !== key) {
      cv[config.field] = key;
      await cv.save();
    }

    return cv;
  }

  private async getAssetDownloadUrl(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
    kind: CvAssetKind,
  ): Promise<ThumbnailDownloadUrl> {
    const cv = await this.getCvById(cvId, userId);
    const config = CV_ASSET_CONFIG[kind];
    const key = cv[config.field];
    if (!key || !(await this.storage.exists(key))) {
      throw new NotFoundException(`${config.label} not found!`);
    }

    const downloadUrl = await this.storage.downloadUrl(
      key,
      PRESIGNED_URL_EXPIRATION_SECONDS,
    );

    return {
      key,
      downloadUrl,
      expiresInSeconds: PRESIGNED_URL_EXPIRATION_SECONDS,
    };
  }

  private async deleteAsset(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
    kind: CvAssetKind,
  ): Promise<void> {
    const cv = await this.getCvById(cvId, userId);
    const config = CV_ASSET_CONFIG[kind];
    const key = cv[config.field];
    if (!key) throw new NotFoundException(`${config.label} not found!`);

    cv[config.field] = undefined;
    await cv.save();
    await this.storage.remove(key);
  }

  async createThumbnailUploadUrl(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
    contentType: ThumbnailContentType,
  ): Promise<ThumbnailUploadUrl> {
    return this.createAssetUploadUrl(cvId, userId, 'thumbnail', contentType);
  }

  async confirmThumbnailUpload(cvId: Types.ObjectId, userId: Types.ObjectId): Promise<CvDocument> {
    return this.confirmAssetUpload(cvId, userId, 'thumbnail');
  }

  async getThumbnailDownloadUrl(cvId: Types.ObjectId, userId: Types.ObjectId): Promise<ThumbnailDownloadUrl> {
    return this.getAssetDownloadUrl(cvId, userId, 'thumbnail');
  }

  async deleteThumbnail(cvId: Types.ObjectId, userId: Types.ObjectId): Promise<void> {
    return this.deleteAsset(cvId, userId, 'thumbnail');
  }

  async createPhotoUploadUrl(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
    contentType: ThumbnailContentType,
  ): Promise<ThumbnailUploadUrl> {
    return this.createAssetUploadUrl(cvId, userId, 'photo', contentType);
  }

  async confirmPhotoUpload(cvId: Types.ObjectId, userId: Types.ObjectId): Promise<CvDocument> {
    return this.confirmAssetUpload(cvId, userId, 'photo');
  }

  async getPhotoDownloadUrl(cvId: Types.ObjectId, userId: Types.ObjectId): Promise<ThumbnailDownloadUrl> {
    return this.getAssetDownloadUrl(cvId, userId, 'photo');
  }

  async deletePhoto(cvId: Types.ObjectId, userId: Types.ObjectId): Promise<void> {
    return this.deleteAsset(cvId, userId, 'photo');
  }

  async enableShareLink(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
    regenerate = false,
  ): Promise<{ shareToken: string; sharedAt: Date }> {
    const cv = await this.getCvById(cvId, userId);
    if (cv.shareToken && !regenerate) {
      if (!cv.sharedAt) {
        cv.sharedAt = new Date();
        await cv.save();
      }
      return { shareToken: cv.shareToken, sharedAt: cv.sharedAt };
    }

    const shareToken = randomBytes(24).toString('base64url');
    const sharedAt = new Date();
    cv.shareToken = shareToken;
    cv.sharedAt = sharedAt;
    await cv.save();

    return { shareToken, sharedAt };
  }

  async revokeShareLink(cvId: Types.ObjectId, userId: Types.ObjectId): Promise<void> {
    const result = await this.cvModel
      .findOneAndUpdate(
        { _id: cvId, userId, deletedAt: { $exists: false } },
        { $unset: { shareToken: 1, sharedAt: 1 } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!result) throw new NotFoundException('CV not found!');
  }

  async getSharedPreview(token: string): Promise<{
    title: string;
    description: string;
    thumbnailUrl?: string;
    sharedAt: Date;
  }> {
    const cleanToken = token?.trim();
    if (!cleanToken) {
      throw new NotFoundException('Shared CV not found or link has been revoked.');
    }

    const cv = await this.cvModel
      .findOne({ shareToken: cleanToken, deletedAt: { $exists: false } })
      .exec();
    if (!cv) {
      throw new NotFoundException('Shared CV not found or link has been revoked.');
    }

    let thumbnailUrl: string | undefined;
    if (cv.thumbnailKey && (await this.storage.exists(cv.thumbnailKey))) {
      thumbnailUrl = await this.storage.downloadUrl(
        cv.thumbnailKey,
        PRESIGNED_URL_EXPIRATION_SECONDS,
      );
    }

    return {
      title: cv.title?.trim() || 'Untitled',
      description: cv.description?.trim() || '',
      thumbnailUrl,
      sharedAt: cv.sharedAt ?? new Date(),
    };
  }

  private async createClonedCv(
    source: CvDocument,
    targetUserId: Types.ObjectId,
    titleOverride?: string,
  ): Promise<CvDocument> {
    const templateObjectId = await this.resolveTemplateObjectId(source.templateId);
    const clonedTitle =
      titleOverride?.trim() ||
      (source.title?.trim() ? `Copy of ${source.title.trim()}` : 'Copy of Untitled CV');

    return this.cvModel.create({
      userId: targetUserId,
      templateId: templateObjectId,
      title: clonedTitle,
      ...cloneCvContents(source),
    });
  }

  async duplicateCvById(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<CvDocument> {
    const source = await this.getCvById(cvId, userId);
    return this.createClonedCv(source, userId);
  }

  async cloneSharedCv(
    token: string,
    targetUserId: Types.ObjectId,
    titleOverride?: string,
  ): Promise<CvDocument> {
    const cleanToken = token?.trim();
    if (!cleanToken) {
      throw new NotFoundException('Shared CV not found or link has been revoked.');
    }

    const source = await this.cvModel
      .findOne({ shareToken: cleanToken, deletedAt: { $exists: false } })
      .exec();
    if (!source) {
      throw new NotFoundException('Shared CV not found or link has been revoked.');
    }

    return this.createClonedCv(source, targetUserId, titleOverride);
  }

  async deleteCvById(cvId: Types.ObjectId, userId: Types.ObjectId): Promise<void> {
    const result = await this.cvModel
      .findOneAndUpdate(
        { _id: cvId, userId, deletedAt: { $exists: false } },
        { $set: { deletedAt: new Date() }, $unset: { shareToken: 1, sharedAt: 1 } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!result) throw new NotFoundException('Cannot delete cv!');

    if (result.thumbnailKey) {
      await this.storage.remove(result.thumbnailKey);
    }
    if (result.photoKey) {
      await this.storage.remove(result.photoKey);
    }
  }
}

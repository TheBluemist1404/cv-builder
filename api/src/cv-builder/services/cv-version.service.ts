import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CVTemplateCollectionName, CVVersionCollectionName } from '../../constants';
import type { UpdateCvInput } from '../interfaces';
import { CVTemplateDocument } from '../schemas/cv-template.schema';
import { CvDocument } from '../schemas/cv.schema';
import {
  CvVersionDocument,
  type CvVersionSnapshot,
  type CvVersionSource,
} from '../schemas/cv-version.schema';
import { cloneCvContents, CvService } from './cv.service';

export const MAX_LIST_VERSIONS = 50;
export const MAX_AUTO_VERSIONS = 40;
export const AUTO_SNAPSHOT_INTERVAL_MS = 60 * 1000;

export function buildCvSnapshot(cv: CvDocument): CvVersionSnapshot {
  const contents = cloneCvContents(cv);
  return {
    templateId: cv.templateId ? cv.templateId.toString() : '',
    title: typeof cv.title === 'string' ? cv.title : '',
    description: typeof contents.description === 'string' ? contents.description : '',
    ...(contents.style ? { style: contents.style as Record<string, unknown> } : {}),
    personalDetails: contents.personalDetails as Record<string, unknown>,
    professionalSummary: contents.professionalSummary as Record<string, unknown>,
    education: contents.education as Array<Record<string, unknown>>,
    workExperience: contents.workExperience as Array<Record<string, unknown>>,
    socialLinks: contents.socialLinks as Array<Record<string, unknown>>,
    skills: contents.skills as Array<Record<string, unknown>>,
    projects: contents.projects as Array<Record<string, unknown>>,
    customSections: contents.customSections as Array<Record<string, unknown>>,
  };
}

function stableSortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stableSortValue);
  }
  if (value && typeof value === 'object') {
    if (value instanceof Date) return value.toISOString();
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const entry = (value as Record<string, unknown>)[key];
      if (entry !== undefined) {
        sorted[key] = stableSortValue(entry);
      }
    }
    return sorted;
  }
  return value;
}

function stableJson(value: unknown): string {
  return JSON.stringify(stableSortValue(value));
}

export function snapshotsEqual(a: CvVersionSnapshot, b: CvVersionSnapshot): boolean {
  return stableJson(a) === stableJson(b);
}

export function summarizeSnapshotChanges(
  prev: CvVersionSnapshot,
  next: CvVersionSnapshot,
): string {
  const checks: Array<[string, unknown, unknown]> = [
    [
      'Details',
      [prev.title, prev.description, prev.personalDetails],
      [next.title, next.description, next.personalDetails],
    ],
    ['Summary', prev.professionalSummary, next.professionalSummary],
    ['Work experience', prev.workExperience, next.workExperience],
    ['Education', prev.education, next.education],
    ['Links', prev.socialLinks, next.socialLinks],
    ['Skills', prev.skills, next.skills],
    ['Projects', prev.projects, next.projects],
    ['Custom sections', prev.customSections, next.customSections],
    [
      'Template & style',
      [prev.templateId, prev.style ?? {}],
      [next.templateId, next.style ?? {}],
    ],
  ];

  const changed: string[] = [];
  for (const [label, prevVal, nextVal] of checks) {
    if (stableJson(prevVal) !== stableJson(nextVal)) {
      changed.push(label);
    }
  }

  if (changed.length === 0) return 'Auto-save';
  if (changed.length <= 2) return `Updated ${changed.join(', ')}`;
  return `Updated ${changed[0]}, ${changed[1]} +${changed.length - 2} more`;
}

@Injectable()
export class CvVersionService {
  constructor(
    @InjectModel(CVVersionCollectionName)
    private readonly cvVersionModel: Model<CvVersionDocument>,
    @InjectModel(CVTemplateCollectionName)
    private readonly cvTemplateModel: Model<CVTemplateDocument>,
    private readonly cvService: CvService,
  ) {}

  private async pruneOldNonManualVersions(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<void> {
    const overflow = await this.cvVersionModel
      .find({ cvId, userId, source: { $ne: 'manual' } })
      .sort({ versionNumber: -1, createdAt: -1 })
      .skip(MAX_AUTO_VERSIONS)
      .select({ _id: 1 })
      .exec();

    if (overflow.length > 0) {
      await this.cvVersionModel
        .deleteMany({ _id: { $in: overflow.map((doc) => doc._id) } })
        .exec();
    }
  }

  private async createVersionForCv(
    cv: CvDocument,
    userId: Types.ObjectId,
    options?: { label?: string; source?: CvVersionSource },
  ): Promise<CvVersionDocument> {
    const cvId = cv._id;
    const latest = await this.cvVersionModel
      .findOne({ cvId, userId })
      .sort({ versionNumber: -1 })
      .exec();

    const nextVersionNumber = (latest?.versionNumber ?? 0) + 1;
    const source: CvVersionSource = options?.source ?? 'manual';
    const label = options?.label?.trim() ?? '';
    const snapshot = buildCvSnapshot(cv);

    const created = await this.cvVersionModel.create({
      cvId,
      userId,
      versionNumber: nextVersionNumber,
      label,
      source,
      snapshot,
    });

    if (source !== 'manual') {
      await this.pruneOldNonManualVersions(cvId, userId);
    }

    return created;
  }

  async listVersions(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<CvVersionDocument[]> {
    await this.cvService.getCvById(cvId, userId);
    return this.cvVersionModel
      .find({ cvId, userId })
      .sort({ versionNumber: -1, createdAt: -1 })
      .limit(MAX_LIST_VERSIONS)
      .exec();
  }

  async createVersion(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
    options?: { label?: string; source?: CvVersionSource },
  ): Promise<CvVersionDocument> {
    const cv = await this.cvService.getCvById(cvId, userId);
    return this.createVersionForCv(cv, userId, options);
  }

  async maybeCreateAutoSnapshot(
    cvId: Types.ObjectId,
    userId: Types.ObjectId,
    nowMs = Date.now(),
  ): Promise<CvVersionDocument | null> {
    const cv = await this.cvService.getCvById(cvId, userId);
    const latest = await this.cvVersionModel
      .findOne({ cvId, userId })
      .sort({ versionNumber: -1 })
      .exec();

    const currentSnapshot = buildCvSnapshot(cv);
    if (!latest) {
      return this.createVersionForCv(cv, userId, {
        source: 'auto',
        label: 'Original version',
      });
    }

    const latestCreatedAtMs = latest.createdAt ? new Date(latest.createdAt).getTime() : 0;
    const intervalElapsed = nowMs - latestCreatedAtMs >= AUTO_SNAPSHOT_INTERVAL_MS;
    if (intervalElapsed && !snapshotsEqual(latest.snapshot, currentSnapshot)) {
      return this.createVersionForCv(cv, userId, {
        source: 'auto',
        label: summarizeSnapshotChanges(latest.snapshot, currentSnapshot),
      });
    }

    return null;
  }

  async restoreVersion(
    cvId: Types.ObjectId,
    versionId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<CvDocument> {
    const cv = await this.cvService.getCvById(cvId, userId);
    const target = await this.cvVersionModel
      .findOne({ _id: versionId, cvId, userId })
      .exec();
    if (!target) {
      throw new NotFoundException('CV version not found!');
    }

    if (!snapshotsEqual(buildCvSnapshot(cv), target.snapshot)) {
      await this.createVersionForCv(cv, userId, {
        source: 'restore-backup',
        label: `Before restoring v${target.versionNumber}`,
      });
    }

    let resolvedTemplateId = cv.templateId.toString();
    const candidateTemplateId = target.snapshot.templateId;
    if (candidateTemplateId && Types.ObjectId.isValid(candidateTemplateId)) {
      const exists = await this.cvTemplateModel
        .exists({
          _id: new Types.ObjectId(candidateTemplateId),
          deletedAt: { $exists: false },
        })
        .exec();
      if (exists) {
        resolvedTemplateId = candidateTemplateId;
      }
    }

    const restoredPayload = {
      templateId: resolvedTemplateId,
      title: target.snapshot.title ?? '',
      description: target.snapshot.description ?? '',
      personalDetails: target.snapshot.personalDetails ?? {},
      professionalSummary: target.snapshot.professionalSummary ?? { summary: '' },
      education: target.snapshot.education ?? [],
      workExperience: target.snapshot.workExperience ?? [],
      socialLinks: target.snapshot.socialLinks ?? [],
      skills: target.snapshot.skills ?? [],
      projects: target.snapshot.projects ?? [],
      customSections: target.snapshot.customSections ?? [],
      style: target.snapshot.style ?? {},
    } as UpdateCvInput;

    return this.cvService.updateCvById(cvId, userId, restoredPayload);
  }

  async deleteVersion(
    cvId: Types.ObjectId,
    versionId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<void> {
    await this.cvService.getCvById(cvId, userId);
    const result = await this.cvVersionModel
      .deleteOne({ _id: versionId, cvId, userId })
      .exec();
    if (!result || result.deletedCount === 0) {
      throw new NotFoundException('CV version not found!');
    }
  }
}

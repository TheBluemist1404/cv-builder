import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { NotFoundException } = require('@nestjs/common');
const { plainToInstance } = require('class-transformer');
const { Types } = require('mongoose');

const { LocalThumbnailStorage } = require('../dist/local-storage.js');
const { CvService } = require('../dist/cv-builder/services/cv.service.js');
const {
  CVResponseDto,
  SharePreviewResponseDto,
} = require('../dist/cv-builder/dtos/cv.dto.js');
const {
  CvTemplateResponseDto,
} = require('../dist/cv-builder/dtos/cv-template.dto.js');
const { CVSchema } = require('../dist/cv-builder/schemas/cv.schema.js');
const {
  CVTemplateSchema,
} = require('../dist/cv-builder/schemas/cv-template.schema.js');
const { seedTemplates, SEED_TEMPLATES } = require('../dist/seed.js');

test('LocalThumbnailStorage supports exists, putObject, get, and remove', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'cv-thumb-test-'));
  const previousDir = process.env.THUMBNAIL_DIR;
  process.env.THUMBNAIL_DIR = tempDir;

  try {
    const storage = new LocalThumbnailStorage();
    const key = 'cv-template-thumbnails/6970e7f360ca813431fafbcb/thumbnail';
    const hash = createHash('sha256').update(key).digest('hex');

    assert.equal(await storage.exists(key), false);

    const payload = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    await storage.putObject(key, 'image/jpeg', payload);

    assert.equal(await storage.exists(key), true);

    const fetched = await storage.get(hash);
    assert.equal(fetched.contentType, 'image/jpeg');
    assert.deepEqual(fetched.bytes, payload);

    await storage.remove(key);
    assert.equal(await storage.exists(key), false);
  } finally {
    if (previousDir === undefined) {
      delete process.env.THUMBNAIL_DIR;
    } else {
      process.env.THUMBNAIL_DIR = previousDir;
    }
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('CvService thumbnail lifecycle avoids dangling thumbnailKey and validates storage existence', async () => {
  const cvId = new Types.ObjectId('6970e7f360ca813431fafb10');
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');

  let saveCalls = 0;
  const cvDoc = {
    _id: cvId,
    userId,
    thumbnailKey: undefined,
    save: async () => {
      saveCalls += 1;
      return cvDoc;
    },
  };

  let objectPresent = false;
  const storage = {
    uploadUrl: async (key) => `https://upload.local/${key}`,
    downloadUrl: async (key) => `https://download.local/${key}`,
    exists: async () => objectPresent,
    putObject: async () => {},
    remove: async () => {},
  };

  const cvModel = {
    findOne: () => ({
      exec: async () => cvDoc,
    }),
  };

  const service = new CvService(cvModel, {}, storage);

  // Requesting upload URL must NOT write thumbnailKey before bytes are uploaded
  const uploadResult = await service.createThumbnailUploadUrl(
    cvId,
    userId,
    'image/jpeg',
  );
  assert.ok(uploadResult.uploadUrl.includes(uploadResult.key));
  assert.equal(cvDoc.thumbnailKey, undefined);
  assert.equal(saveCalls, 0);

  // Confirming before bytes exist must throw NotFoundException
  await assert.rejects(
    service.confirmThumbnailUpload(cvId, userId),
    NotFoundException,
  );
  assert.equal(cvDoc.thumbnailKey, undefined);

  // Confirming after upload persists thumbnailKey and unlocks download URL
  objectPresent = true;
  const confirmed = await service.confirmThumbnailUpload(cvId, userId);
  assert.equal(confirmed.thumbnailKey, uploadResult.key);
  assert.equal(saveCalls, 1);

  const downloadResult = await service.getThumbnailDownloadUrl(cvId, userId);
  assert.equal(downloadResult.key, uploadResult.key);
  assert.ok(downloadResult.downloadUrl.includes(uploadResult.key));

  // Missing object in storage fails cleanly even if DB record holds key
  objectPresent = false;
  await assert.rejects(
    service.getThumbnailDownloadUrl(cvId, userId),
    NotFoundException,
  );
});

test('Response DTOs expose timestamps/thumbnailKey and omit unexposed savedBy', () => {
  const now = new Date('2026-12-09T10:00:00.000Z');
  const cvId = new Types.ObjectId('6970e7f360ca813431fafb10');
  const templateId = new Types.ObjectId('6970e7f360ca813431fafbcb');

  const cvDto = plainToInstance(
    CVResponseDto,
    {
      _id: cvId,
      templateId,
      title: 'Staff Engineer',
      description: '',
      thumbnailKey: 'cv-thumbnails/u/c/thumbnail',
      createdAt: now,
      updatedAt: now,
      personalDetails: {},
      professionalSummary: {},
      education: [],
      workExperience: [],
      socialLinks: [],
      skills: [],
      projects: [],
      customSections: [],
    },
    { excludeExtraneousValues: true },
  );

  assert.equal(cvDto.id, cvId.toString());
  assert.equal(cvDto.thumbnailKey, 'cv-thumbnails/u/c/thumbnail');
  assert.equal(cvDto.createdAt?.toISOString(), now.toISOString());
  assert.equal(cvDto.updatedAt?.toISOString(), now.toISOString());

  const tplDto = plainToInstance(
    CvTemplateResponseDto,
    {
      _id: templateId,
      name: 'Technical Precision',
      description: 'Tech template',
      template: '#text[Hi]',
      tags: ['ats'],
      thumbnailKey: `cv-template-thumbnails/${templateId.toString()}/thumbnail`,
      savedBy: [new Types.ObjectId('6970e7f360ca813431fafb01')],
      createdAt: now,
      updatedAt: now,
    },
    { excludeExtraneousValues: true },
  );

  assert.equal(
    tplDto.thumbnailKey,
    `cv-template-thumbnails/${templateId.toString()}/thumbnail`,
  );
  assert.equal(tplDto.createdAt?.toISOString(), now.toISOString());
  assert.equal(tplDto.updatedAt?.toISOString(), now.toISOString());
  assert.equal('savedBy' in tplDto, false);
});

test('MongoDB schemas define required compound and share indexes', () => {
  const cvIndexEntries = CVSchema.indexes();
  const cvIndexes = cvIndexEntries.map(([fields]) => fields);
  assert.ok(
    cvIndexes.some(
      (idx) =>
        idx.userId === 1 && idx.deletedAt === 1 && idx.updatedAt === -1,
    ),
  );
  assert.ok(
    cvIndexEntries.some(
      ([fields, options]) =>
        fields.shareToken === 1 &&
        options?.unique === true &&
        options?.sparse === true,
    ),
  );

  const tplIndexes = CVTemplateSchema.indexes().map(([fields]) => fields);
  assert.ok(
    tplIndexes.some(
      (idx) =>
        idx.savedBy === 1 && idx.deletedAt === 1 && idx.updatedAt === -1,
    ),
  );
  assert.ok(
    tplIndexes.some((idx) => idx.deletedAt === 1 && idx.updatedAt === -1),
  );
});

test('seedTemplates ingests all 5 thumbnails into storage and sets timestamps', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'cv-seed-test-'));
  const previousDir = process.env.THUMBNAIL_DIR;
  process.env.THUMBNAIL_DIR = tempDir;

  try {
    const storage = new LocalThumbnailStorage();
    const updates = [];
    const mockModel = {
      updateOne: async (filter, update, options) => {
        updates.push({ filter, update, options });
        return { acknowledged: true };
      },
    };

    const rootDir = path.resolve(import.meta.dirname, '../..');
    const count = await seedTemplates(mockModel, storage, rootDir);

    assert.equal(count, SEED_TEMPLATES.length);
    assert.equal(updates.length, SEED_TEMPLATES.length);

    for (let i = 0; i < SEED_TEMPLATES.length; i += 1) {
      const [, id] = SEED_TEMPLATES[i];
      const { update, options } = updates[i];
      const expectedKey = `cv-template-thumbnails/${id}/thumbnail`;

      assert.equal(options.upsert, true);
      assert.equal(options.timestamps, false);
      assert.equal(update.$set.thumbnailKey, expectedKey);
      assert.ok(update.$set.updatedAt instanceof Date);
      assert.ok(update.$setOnInsert.createdAt instanceof Date);
      assert.equal(await storage.exists(expectedKey), true);
    }
  } finally {
    if (previousDir === undefined) {
      delete process.env.THUMBNAIL_DIR;
    } else {
      process.env.THUMBNAIL_DIR = previousDir;
    }
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('CvService share lifecycle keeps preview private and clones cleanly', async () => {
  const ownerId = new Types.ObjectId('6970e7f360ca813431fafb01');
  const cvId = new Types.ObjectId('6970e7f360ca813431fafb20');
  const templateId = new Types.ObjectId('6970e7f360ca813431fafbcb');

  let storedDoc = {
    _id: cvId,
    userId: ownerId,
    templateId,
    title: 'Staff Engineer',
    description: 'Platform & distributed systems',
    thumbnailKey: 'cv-thumbnails/u/c/thumbnail',
    photoKey: 'cv-photos/u/c/photo',
    shareToken: undefined,
    sharedAt: undefined,
    personalDetails: {
      jobTitle: 'Staff Engineer',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      phoneNumber: '+1 555',
    },
    professionalSummary: { summary: 'Builds compilers.' },
    education: [{ _id: new Types.ObjectId(), school: 'Cambridge', degree: 'BSc', startDate: '', endDate: '', address: '', description: '' }],
    workExperience: [],
    socialLinks: [],
    skills: [],
    projects: [],
    customSections: [],
    save: async () => storedDoc,
  };

  let createdClone = null;
  const cvModel = {
    findOne: (filter) => ({
      exec: async () => {
        if (filter._id && storedDoc.deletedAt) return null;
        if (filter.shareToken !== undefined) {
          return !storedDoc.deletedAt && storedDoc.shareToken === filter.shareToken
            ? storedDoc
            : null;
        }
        return storedDoc;
      },
    }),
    findOneAndUpdate: (_filter, update) => ({
      exec: async () => {
        if (update.$unset?.shareToken) {
          storedDoc.shareToken = undefined;
          storedDoc.sharedAt = undefined;
        }
        return storedDoc;
      },
    }),
    create: async (doc) => {
      createdClone = { _id: new Types.ObjectId(), ...doc };
      return createdClone;
    },
  };

  const cvTemplateModel = {
    exists: (filter) => ({
      exec: async () => ({ _id: filter._id }),
    }),
  };

  const storage = {
    exists: async (key) => key === storedDoc.thumbnailKey,
    downloadUrl: async (key) => `https://download.local/${key}`,
  };

  const service = new CvService(cvModel, cvTemplateModel, storage);

  const enabled = await service.enableShareLink(cvId, ownerId, false);
  assert.ok(enabled.shareToken.length >= 16);
  const reused = await service.enableShareLink(cvId, ownerId, false);
  assert.equal(reused.shareToken, enabled.shareToken);

  const rotated = await service.enableShareLink(cvId, ownerId, true);
  assert.notEqual(rotated.shareToken, enabled.shareToken);

  const preview = await service.getSharedPreview(rotated.shareToken);
  const previewDto = plainToInstance(SharePreviewResponseDto, preview, {
    excludeExtraneousValues: true,
  });
  assert.equal(previewDto.title, 'Staff Engineer');
  assert.equal(previewDto.description, 'Platform & distributed systems');
  assert.equal(previewDto.thumbnailUrl, 'https://download.local/cv-thumbnails/u/c/thumbnail');
  assert.equal('templateId' in previewDto, false);
  assert.equal('personalDetails' in previewDto, false);
  assert.equal('photoKey' in previewDto, false);
  assert.equal('userId' in previewDto, false);

  const cloned = await service.cloneSharedCv(rotated.shareToken, ownerId);
  assert.equal(cloned.title, 'Copy of Staff Engineer');
  assert.equal(cloned.templateId.toString(), templateId.toString());
  assert.equal(cloned.education[0].school, 'Cambridge');
  assert.equal('_id' in cloned.education[0], false);
  assert.equal('shareToken' in cloned, false);
  assert.equal('thumbnailKey' in cloned, false);
  assert.equal('photoKey' in cloned, false);
  assert.equal('deletedAt' in cloned, false);

  await service.revokeShareLink(cvId, ownerId);
  await assert.rejects(
    service.getSharedPreview(rotated.shareToken),
    NotFoundException,
  );
});

test('CvService photo lifecycle stores under cv-photos and cleans up on CV deletion', async () => {
  const cvId = new Types.ObjectId('6970e7f360ca813431fafb30');
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');

  const removedKeys = [];
  let photoPresent = false;
  const cvDoc = {
    _id: cvId,
    userId,
    thumbnailKey: 'cv-thumbnails/u/c/thumbnail',
    photoKey: undefined,
    save: async () => cvDoc,
  };

  const storage = {
    uploadUrl: async (key) => `https://upload.local/${key}`,
    downloadUrl: async (key) => `https://download.local/${key}`,
    exists: async () => photoPresent,
    putObject: async () => {},
    remove: async (key) => {
      removedKeys.push(key);
    },
  };

  const cvModel = {
    findOne: () => ({ exec: async () => cvDoc }),
    findOneAndUpdate: () => ({
      exec: async () => cvDoc,
    }),
  };

  const service = new CvService(cvModel, {}, storage);

  const upload = await service.createPhotoUploadUrl(cvId, userId, 'image/jpeg');
  assert.equal(upload.key, `cv-photos/${userId.toString()}/${cvId.toString()}/photo`);
  assert.equal(cvDoc.photoKey, undefined);

  photoPresent = true;
  const confirmed = await service.confirmPhotoUpload(cvId, userId);
  assert.equal(confirmed.photoKey, upload.key);

  const download = await service.getPhotoDownloadUrl(cvId, userId);
  assert.equal(download.key, upload.key);

  await service.deleteCvById(cvId, userId);
  assert.deepEqual(removedKeys, ['cv-thumbnails/u/c/thumbnail', upload.key]);
});

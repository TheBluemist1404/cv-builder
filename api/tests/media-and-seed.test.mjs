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
  assert.equal(tplDto.supportsPhoto, false);
  assert.equal(tplDto.createdAt?.toISOString(), now.toISOString());
  assert.equal(tplDto.updatedAt?.toISOString(), now.toISOString());
  assert.equal('savedBy' in tplDto, false);

  const photoTplDto = plainToInstance(
    CvTemplateResponseDto,
    {
      _id: templateId,
      name: 'Modern Professional',
      description: 'Modern template',
      template: '#text[Hi]',
      tags: ['modern'],
      supportsPhoto: true,
    },
    { excludeExtraneousValues: true },
  );
  assert.equal(photoTplDto.supportsPhoto, true);
});

test('MongoDB schemas define required compound indexes', () => {
  const cvIndexEntries = CVSchema.indexes();
  const cvIndexes = cvIndexEntries.map(([fields]) => fields);
  assert.ok(
    cvIndexes.some(
      (idx) =>
        idx.userId === 1 && idx.deletedAt === 1 && idx.updatedAt === -1,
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
      const [slug, id] = SEED_TEMPLATES[i];
      const { update, options } = updates[i];
      const expectedKey = `cv-template-thumbnails/${id}/thumbnail`;
      const expectedSupportsPhoto =
        slug === 'modern-professional' || slug === 'creative-sidebar';

      assert.equal(options.upsert, true);
      assert.equal(options.timestamps, false);
      assert.equal(update.$set.thumbnailKey, expectedKey);
      assert.equal(update.$set.supportsPhoto, expectedSupportsPhoto);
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

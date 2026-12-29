import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { BadRequestException, NotFoundException, ValidationPipe } = require('@nestjs/common');
const { Types } = require('mongoose');

const { CreateCvVersionDto } = require('../dist/cv-builder/dtos/cv-version.dto.js');
const { CVVersionSchema } = require('../dist/cv-builder/schemas/cv-version.schema.js');
const { CvService } = require('../dist/cv-builder/services/cv.service.js');
const {
  AUTO_SNAPSHOT_INTERVAL_MS,
  CvVersionService,
  MAX_AUTO_VERSIONS,
  buildCvSnapshot,
  snapshotsEqual,
  summarizeSnapshotChanges,
} = require('../dist/cv-builder/services/cv-version.service.js');
const { CvController } = require('../dist/cv-builder/controllers/cv-controller.js');

const validationPipe = new ValidationPipe({
  whitelist: true,
  transform: true,
});

function matchesFilter(doc, filter) {
  for (const [key, val] of Object.entries(filter ?? {})) {
    if (val && typeof val === 'object' && '$ne' in val) {
      if (doc[key] === val.$ne) return false;
      continue;
    }
    if (val && typeof val === 'object' && '$in' in val) {
      if (!val.$in.some((item) => String(item) === String(doc[key]))) return false;
      continue;
    }
    if (String(doc[key]) !== String(val)) return false;
  }
  return true;
}

function makeVersionHarness({ initialCv, existingTemplateIds = [] } = {}) {
  let cvDoc = { ...initialCv };
  const versions = [];
  let clockMs = Date.UTC(2026, 11, 29, 10, 0, 0);

  const cvModel = {
    findOne: (filter) => ({
      exec: async () => {
        if (
          cvDoc &&
          !cvDoc.deletedAt &&
          String(filter._id) === String(cvDoc._id) &&
          String(filter.userId) === String(cvDoc.userId)
        ) {
          return cvDoc;
        }
        return null;
      },
    }),
    findOneAndUpdate: (filter, update) => ({
      exec: async () => {
        if (
          cvDoc &&
          !cvDoc.deletedAt &&
          String(filter._id) === String(cvDoc._id) &&
          String(filter.userId) === String(cvDoc.userId)
        ) {
          cvDoc = {
            ...cvDoc,
            ...update,
            updatedAt: new Date(clockMs),
          };
          return cvDoc;
        }
        return null;
      },
    }),
  };

  const cvTemplateModel = {
    exists: (filter) => ({
      exec: async () => {
        const idStr = String(filter._id);
        return existingTemplateIds.some((id) => String(id) === idStr)
          ? { _id: filter._id }
          : null;
      },
    }),
  };

  const makeQuery = (rows) => {
    let items = [...rows];
    const q = {
      sort: (sortSpec) => {
        items.sort((a, b) => {
          for (const [field, dir] of Object.entries(sortSpec)) {
            const av =
              a[field] instanceof Date ? a[field].getTime() : Number(a[field] ?? 0);
            const bv =
              b[field] instanceof Date ? b[field].getTime() : Number(b[field] ?? 0);
            if (av !== bv) return dir < 0 ? bv - av : av - bv;
          }
          return 0;
        });
        return q;
      },
      skip: (n) => {
        items = items.slice(n);
        return q;
      },
      limit: (n) => {
        items = items.slice(0, n);
        return q;
      },
      select: () => q,
      exec: async () => items,
    };
    return q;
  };

  const cvVersionModel = {
    find: (filter) => makeQuery(versions.filter((v) => matchesFilter(v, filter))),
    findOne: (filter) => {
      const matched = versions.filter((v) => matchesFilter(v, filter));
      const q = {
        sort: (sortSpec) => {
          matched.sort((a, b) => {
            for (const [field, dir] of Object.entries(sortSpec)) {
              const av = Number(a[field] ?? 0);
              const bv = Number(b[field] ?? 0);
              if (av !== bv) return dir < 0 ? bv - av : av - bv;
            }
            return 0;
          });
          return q;
        },
        exec: async () => matched[0] ?? null,
      };
      return q;
    },
    create: async (doc) => {
      const created = {
        _id: new Types.ObjectId(),
        ...doc,
        createdAt: new Date(clockMs),
        updatedAt: new Date(clockMs),
      };
      clockMs += 1000;
      versions.push(created);
      return created;
    },
    deleteOne: (filter) => ({
      exec: async () => {
        const idx = versions.findIndex((v) => matchesFilter(v, filter));
        if (idx === -1) return { deletedCount: 0 };
        versions.splice(idx, 1);
        return { deletedCount: 1 };
      },
    }),
    deleteMany: (filter) => ({
      exec: async () => {
        let deletedCount = 0;
        for (let i = versions.length - 1; i >= 0; i -= 1) {
          if (matchesFilter(versions[i], filter)) {
            versions.splice(i, 1);
            deletedCount += 1;
          }
        }
        return { deletedCount };
      },
    }),
  };

  const cvService = new CvService(cvModel, cvTemplateModel, {});
  const versionService = new CvVersionService(cvVersionModel, cvTemplateModel, cvService);

  return {
    cvService,
    versionService,
    versions,
    getCv: () => cvDoc,
    setCv: (next) => {
      cvDoc = next;
    },
    advanceClockMs: (ms) => {
      clockMs += ms;
    },
    getClockMs: () => clockMs,
  };
}

test('CreateCvVersionDto validates label length and allowed sources, and CVVersionSchema defines indexes', async () => {
  for (const source of ['manual', 'auto', 'ai-before-apply', 'restore-backup']) {
    const valid = await validationPipe.transform(
      { label: '  Checkpoint 1  ', source },
      { type: 'body', metatype: CreateCvVersionDto },
    );
    assert.equal(valid.source, source);
    assert.equal(valid.label, '  Checkpoint 1  ');
  }

  await assert.rejects(
    validationPipe.transform(
      { source: 'invalid-source' },
      { type: 'body', metatype: CreateCvVersionDto },
    ),
    BadRequestException,
  );

  await assert.rejects(
    validationPipe.transform(
      { label: 'x'.repeat(121) },
      { type: 'body', metatype: CreateCvVersionDto },
    ),
    BadRequestException,
  );

  const indexes = CVVersionSchema.indexes().map(([fields]) => fields);
  assert.ok(indexes.some((idx) => idx.cvId === 1 && idx.userId === 1 && idx.createdAt === -1));
  assert.ok(indexes.some((idx) => idx.cvId === 1 && idx.userId === 1 && idx.versionNumber === -1));
});

test('CvVersionService.createVersion increments versionNumber, strips _id, and prunes non-manual beyond 40 while preserving manual', async () => {
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
  const cvId = new Types.ObjectId('6970e7f360ca813431fafb10');
  const templateId = new Types.ObjectId('6970e7f360ca813431fafbcb');

  assert.equal(MAX_AUTO_VERSIONS, 40);
  assert.equal(AUTO_SNAPSHOT_INTERVAL_MS, 60_000);

  const { versionService, versions } = makeVersionHarness({
    existingTemplateIds: [templateId],
    initialCv: {
      _id: cvId,
      userId,
      templateId,
      title: 'Staff Engineer',
      description: 'Core resume',
      style: { _id: new Types.ObjectId(), accentColor: '#0B2878' },
      personalDetails: { _id: new Types.ObjectId(), firstName: 'Ada', lastName: 'Lovelace' },
      professionalSummary: { summary: 'Systems builder' },
      education: [{ _id: new Types.ObjectId(), school: 'Cambridge' }],
      workExperience: [{ _id: new Types.ObjectId(), jobTitle: 'Engineer' }],
      socialLinks: [],
      skills: [],
      projects: [],
      customSections: [],
    },
  });

  const manual1 = await versionService.createVersion(cvId, userId, {
    label: 'Initial baseline',
    source: 'manual',
  });
  assert.equal(manual1.versionNumber, 1);
  assert.equal(manual1.snapshot.education[0]._id, undefined);
  assert.equal(manual1.snapshot.workExperience[0]._id, undefined);
  assert.equal(manual1.snapshot.style._id, undefined);
  assert.equal(manual1.snapshot.style.accentColor, '#0B2878');

  // Create 42 non-manual versions + 1 more manual checkpoint
  for (let i = 0; i < 42; i += 1) {
    await versionService.createVersion(cvId, userId, {
      source: i % 2 === 0 ? 'auto' : 'ai-before-apply',
    });
  }
  const manual2 = await versionService.createVersion(cvId, userId, {
    label: 'Final review',
    source: 'manual',
  });

  assert.equal(manual2.versionNumber, 44);
  const manualCount = versions.filter((v) => v.source === 'manual').length;
  const nonManualCount = versions.filter((v) => v.source !== 'manual').length;
  assert.equal(manualCount, 2);
  assert.equal(nonManualCount, MAX_AUTO_VERSIONS);
  assert.ok(versions.some((v) => v.versionNumber === 1 && v.source === 'manual'));
  assert.ok(versions.some((v) => v.versionNumber === 44 && v.source === 'manual'));
});

test('summarizeSnapshotChanges produces concise auto-generated change labels', () => {
  const base = {
    templateId: '6970e7f360ca813431fafbcb',
    title: 'CV',
    description: '',
    personalDetails: { firstName: 'Ada' },
    professionalSummary: { summary: 'Intro' },
    education: [],
    workExperience: [],
    socialLinks: [],
    skills: [],
    projects: [],
    customSections: [],
  };

  assert.equal(summarizeSnapshotChanges(base, { ...base }), 'Auto-save');
  assert.equal(
    summarizeSnapshotChanges(base, { ...base, title: 'Updated CV' }),
    'Updated Details',
  );
  assert.equal(
    summarizeSnapshotChanges(base, {
      ...base,
      professionalSummary: { summary: 'New intro' },
      skills: [{ skill: 'Typst', description: '' }],
    }),
    'Updated Summary, Skills',
  );
  assert.equal(
    summarizeSnapshotChanges(base, {
      ...base,
      title: 'New CV',
      professionalSummary: { summary: 'New intro' },
      skills: [{ skill: 'Typst', description: '' }],
      style: { accentColor: '#0F766E' },
    }),
    'Updated Details, Summary +2 more',
  );
});

test('CvVersionService.maybeCreateAutoSnapshot debounces 1-minute window, skips unchanged snapshots, and assigns smart labels', async () => {
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
  const cvId = new Types.ObjectId('6970e7f360ca813431fafb10');
  const templateId = new Types.ObjectId('6970e7f360ca813431fafbcb');

  const harness = makeVersionHarness({
    existingTemplateIds: [templateId],
    initialCv: {
      _id: cvId,
      userId,
      templateId,
      title: 'v1',
      description: '',
      personalDetails: { firstName: 'Ada' },
      professionalSummary: { summary: 'Initial' },
      education: [],
      workExperience: [],
      socialLinks: [],
      skills: [],
      projects: [],
      customSections: [],
    },
  });

  const t0 = harness.getClockMs();
  const first = await harness.versionService.maybeCreateAutoSnapshot(cvId, userId, t0);
  assert.ok(first);
  assert.equal(first.source, 'auto');
  assert.equal(first.versionNumber, 1);
  assert.equal(first.label, 'Original version');

  // Within 1-minute window: skipped even if content changed
  harness.setCv({ ...harness.getCv(), title: 'v2' });
  const withinWindow = await harness.versionService.maybeCreateAutoSnapshot(
    cvId,
    userId,
    t0 + AUTO_SNAPSHOT_INTERVAL_MS - 1000,
  );
  assert.equal(withinWindow, null);

  // Revert back to original content, advance past 1 min: skipped because snapshot is equal
  harness.setCv({ ...harness.getCv(), title: 'v1' });
  assert.equal(
    snapshotsEqual(first.snapshot, buildCvSnapshot(harness.getCv())),
    true,
  );
  const unchangedAfterWindow = await harness.versionService.maybeCreateAutoSnapshot(
    cvId,
    userId,
    t0 + AUTO_SNAPSHOT_INTERVAL_MS + 5000,
  );
  assert.equal(unchangedAfterWindow, null);

  // Change content after 1 min: saves new auto snapshot with smart label
  harness.setCv({ ...harness.getCv(), title: 'v3 changed' });
  const savedAfterChange = await harness.versionService.maybeCreateAutoSnapshot(
    cvId,
    userId,
    t0 + AUTO_SNAPSHOT_INTERVAL_MS + 6000,
  );
  assert.ok(savedAfterChange);
  assert.equal(savedAfterChange.versionNumber, 2);
  assert.equal(savedAfterChange.label, 'Updated Details');
  assert.equal(savedAfterChange.snapshot.title, 'v3 changed');
});

test('CvVersionService.restoreVersion creates restore-backup, restores fields, falls back on deleted template, and deleteVersion removes entry', async () => {
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
  const cvId = new Types.ObjectId('6970e7f360ca813431fafb10');
  const deletedTemplateId = new Types.ObjectId('6970e7f360ca813431fafbc0');
  const currentTemplateId = new Types.ObjectId('6970e7f360ca813431fafbcb');

  const harness = makeVersionHarness({
    existingTemplateIds: [currentTemplateId],
    initialCv: {
      _id: cvId,
      userId,
      templateId: deletedTemplateId,
      title: 'Original Title',
      description: 'Original Desc',
      style: { accentColor: '#0F766E', fontFamily: 'Libertinus Serif', pageMargin: 'compact' },
      personalDetails: { firstName: 'Ada', lastName: 'Lovelace' },
      professionalSummary: { summary: 'Original summary' },
      education: [{ _id: new Types.ObjectId(), school: 'Oxford' }],
      workExperience: [],
      socialLinks: [],
      skills: [{ _id: new Types.ObjectId(), skill: 'Math', description: 'Analysis' }],
      projects: [],
      customSections: [],
    },
  });

  const controller = new CvController(harness.cvService, undefined, harness.versionService);

  const savedV1 = await controller.createVersion(
    cvId,
    { label: 'Before rewrite', source: 'manual' },
    { userId },
  );
  assert.equal(savedV1.versionNumber, 1);
  assert.equal(savedV1.label, 'Before rewrite');

  // Mutate CV (using currentTemplateId and cleared style)
  harness.setCv({
    ...harness.getCv(),
    templateId: currentTemplateId,
    title: 'New Title',
    description: 'New Desc',
    style: {},
    professionalSummary: { summary: 'Edited summary' },
    skills: [],
  });

  // Restoring v1 whose templateId (deletedTemplateId) no longer exists falls back to currentTemplateId
  const restored = await controller.restoreVersion(cvId, new Types.ObjectId(savedV1.id), {
    userId,
  });

  assert.equal(restored.title, 'Original Title');
  assert.equal(restored.description, 'Original Desc');
  assert.equal(restored.professionalSummary.summary, 'Original summary');
  assert.equal(restored.skills.length, 1);
  assert.equal(restored.style.accentColor, '#0F766E');
  assert.equal(String(restored.templateId), String(currentTemplateId));

  const listed = await controller.listVersions(cvId, { userId });
  assert.equal(listed.length, 2);
  assert.equal(listed[0].source, 'restore-backup');
  assert.equal(listed[0].label, 'Before restoring v1');

  // Delete backup version
  await controller.deleteVersion(cvId, new Types.ObjectId(listed[0].id), { userId });
  const listedAfterDelete = await controller.listVersions(cvId, { userId });
  assert.equal(listedAfterDelete.length, 1);

  await assert.rejects(
    controller.deleteVersion(cvId, new Types.ObjectId(), { userId }),
    NotFoundException,
  );
});

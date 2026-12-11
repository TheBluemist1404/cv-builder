import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { BadRequestException, ValidationPipe } = require('@nestjs/common');
const { Types } = require('mongoose');
const {
  CVCreateRequestDto,
  CVUpdateRequestDto,
} = require('../dist/cv-builder/dtos/cv.dto.js');
const { CvService } = require('../dist/cv-builder/services/cv.service.js');

const validationPipe = new ValidationPipe({
  whitelist: true,
  transform: true,
});

function makeService({ templateExists = true } = {}) {
  const calls = {
    templateExists: [],
    created: [],
    updated: [],
  };

  const cvModel = {
    create: async (doc) => {
      calls.created.push(doc);
      return doc;
    },
    findOneAndUpdate: (filter, update, options) => ({
      exec: async () => {
        calls.updated.push({ filter, update, options });
        return { _id: filter._id, ...update };
      },
    }),
  };

  const cvTemplateModel = {
    exists: (filter) => ({
      exec: async () => {
        calls.templateExists.push(filter);
        return templateExists ? { _id: filter._id } : null;
      },
    }),
  };

  const storage = {};
  const service = new CvService(cvModel, cvTemplateModel, storage);
  return { service, calls };
}

test('CVCreateRequestDto rejects missing or invalid templateId with BadRequestException (not 500 BSONError)', async () => {
  await assert.rejects(
    validationPipe.transform(
      {},
      { type: 'body', metatype: CVCreateRequestDto },
    ),
    BadRequestException,
  );

  await assert.rejects(
    validationPipe.transform(
      { templateId: 'not-a-valid-object-id' },
      { type: 'body', metatype: CVCreateRequestDto },
    ),
    BadRequestException,
  );
});

test('CVCreateRequestDto and CVUpdateRequestDto accept valid payloads and preserve nested sections & subdocument ids', async () => {
  const validTemplateId = '6970e7f360ca813431fafbcb';
  const created = await validationPipe.transform(
    {
      templateId: validTemplateId,
      title: 'Backend Engineer CV',
      personalDetails: { firstName: 'Ada', lastName: 'Lovelace' },
      education: [{ id: 'edu-1', school: 'Cambridge', endDate: null }],
      customSections: [{ sectionTitle: 'Awards', sectionContent: 'First' }],
    },
    { type: 'body', metatype: CVCreateRequestDto },
  );

  assert.equal(created.templateId, validTemplateId);
  assert.equal(created.education[0].id, 'edu-1');
  assert.equal(created.education[0].endDate, null);
  assert.equal(created.customSections[0].sectionTitle, 'Awards');

  const partialUpdate = await validationPipe.transform(
    { title: 'Renamed CV' },
    { type: 'body', metatype: CVUpdateRequestDto },
  );
  assert.equal(partialUpdate.title, 'Renamed CV');
  assert.equal(partialUpdate.templateId, undefined);
});

test('CvService.createCv rejects invalid or non-existent templateId and converts existing templateId to ObjectId', async () => {
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
  const templateId = '6970e7f360ca813431fafbcb';

  const { service: missingTemplateService } = makeService({
    templateExists: false,
  });

  await assert.rejects(
    missingTemplateService.createCv({
      userId,
      templateId: 'invalid-id',
    }),
    BadRequestException,
  );

  await assert.rejects(
    missingTemplateService.createCv({
      userId,
      templateId,
    }),
    BadRequestException,
  );

  const { service: validService, calls } = makeService({
    templateExists: true,
  });

  await validService.createCv({
    userId,
    templateId,
    title: 'Valid CV',
  });

  assert.equal(calls.templateExists.length, 1);
  assert.equal(calls.created.length, 1);
  assert.ok(calls.created[0].templateId instanceof Types.ObjectId);
  assert.equal(calls.created[0].templateId.toString(), templateId);
});

test('CvService.updateCvById validates templateId only when provided', async () => {
  const cvId = new Types.ObjectId('6970e7f360ca813431fafb02');
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
  const templateId = '6970e7f360ca813431fafbcb';

  const { service: validService, calls } = makeService({
    templateExists: true,
  });

  // Update without templateId skips template lookup
  await validService.updateCvById(cvId, userId, { title: 'Only Title' });
  assert.equal(calls.templateExists.length, 0);
  assert.equal(calls.updated.length, 1);

  // Update with missing template throws before updating CV
  const { service: missingTemplateService, calls: missingCalls } = makeService({
    templateExists: false,
  });
  await assert.rejects(
    missingTemplateService.updateCvById(cvId, userId, { templateId }),
    BadRequestException,
  );
  assert.equal(missingCalls.updated.length, 0);
});

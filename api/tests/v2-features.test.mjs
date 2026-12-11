import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { BadRequestException, NotFoundException, ValidationPipe } = require('@nestjs/common');
const { plainToInstance } = require('class-transformer');
const { Types } = require('mongoose');

const { ListQueryDto } = require('../dist/cv-builder/dtos/list-query.dto.js');
const {
  CVCreateRequestDto,
  CVResponseDto,
  CVUpdateRequestDto,
  CvStyleInputDto,
} = require('../dist/cv-builder/dtos/cv.dto.js');
const {
  CvTemplateService,
  escapeRegExp,
} = require('../dist/cv-builder/services/cv-template.service.js');
const {
  CvTemplateController,
} = require('../dist/cv-builder/controllers/cv-template.controller.js');
const { CvService } = require('../dist/cv-builder/services/cv.service.js');
const { CvController } = require('../dist/cv-builder/controllers/cv-controller.js');

const validationPipe = new ValidationPipe({
  whitelist: true,
  transform: true,
});

function makeTemplateModelMock({ items = [], total = 0, facetRows = [] } = {}) {
  const calls = {
    find: [],
    count: [],
    aggregate: [],
  };

  const model = {
    find: (filter) => {
      const entry = { filter };
      calls.find.push(entry);
      return {
        sort: (sortArg) => {
          entry.sortArg = sortArg;
          return {
            skip: (skipArg) => {
              entry.skipArg = skipArg;
              return {
                limit: (limitArg) => {
                  entry.limitArg = limitArg;
                  return {
                    exec: async () => items,
                  };
                },
              };
            },
          };
        },
      };
    },
    countDocuments: (filter) => ({
      exec: async () => {
        calls.count.push(filter);
        return total;
      },
    }),
    aggregate: (pipeline) => ({
      exec: async () => {
        calls.aggregate.push(pipeline);
        return facetRows;
      },
    }),
  };

  return { model, calls };
}

test('ListQueryDto trims q and tag and enforces max lengths', async () => {
  const valid = await validationPipe.transform(
    { page: '2', pageSize: '12', q: '  senior engineer  ', tag: '  modern  ' },
    { type: 'query', metatype: ListQueryDto },
  );

  assert.equal(valid.page, 2);
  assert.equal(valid.pageSize, 12);
  assert.equal(valid.q, 'senior engineer');
  assert.equal(valid.tag, 'modern');

  await assert.rejects(
    validationPipe.transform(
      { q: 'a'.repeat(101) },
      { type: 'query', metatype: ListQueryDto },
    ),
    BadRequestException,
  );

  await assert.rejects(
    validationPipe.transform(
      { tag: 't'.repeat(41) },
      { type: 'query', metatype: ListQueryDto },
    ),
    BadRequestException,
  );
});

test('CvStyleInputDto accepts allowlisted values and rejects arbitrary CSS/Typst strings', async () => {
  const validTemplateId = '6970e7f360ca813431fafbcb';

  const validCreate = await validationPipe.transform(
    {
      templateId: validTemplateId,
      style: {
        accentColor: '#0B2878',
        fontFamily: 'Libertinus Serif',
        pageMargin: 'compact',
      },
    },
    { type: 'body', metatype: CVCreateRequestDto },
  );
  assert.deepEqual(
    { ...validCreate.style },
    {
      accentColor: '#0B2878',
      fontFamily: 'Libertinus Serif',
      pageMargin: 'compact',
    },
  );

  const validEmptyReset = await validationPipe.transform(
    {
      style: {
        accentColor: '',
        fontFamily: '',
        pageMargin: '',
      },
    },
    { type: 'body', metatype: CVUpdateRequestDto },
  );
  assert.deepEqual(
    { ...validEmptyReset.style },
    {
      accentColor: '',
      fontFamily: '',
      pageMargin: '',
    },
  );

  const invalidPayloads = [
    { accentColor: '#ff00ff' },
    { accentColor: 'red; #text(fill: red)[pwnd]' },
    { fontFamily: 'Comic Sans MS; #import "evil"' },
    { pageMargin: '10pt; #set page(margin: 0pt)' },
  ];

  for (const style of invalidPayloads) {
    await assert.rejects(
      validationPipe.transform(style, { type: 'body', metatype: CvStyleInputDto }),
      BadRequestException,
    );
    await assert.rejects(
      validationPipe.transform(
        { templateId: validTemplateId, style },
        { type: 'body', metatype: CVCreateRequestDto },
      ),
      BadRequestException,
    );
  }
});

test('CvTemplateService.getAllTemplates filters by escaped q and tag and returns tagCounts', async () => {
  const docs = [{ _id: 'tpl-1', name: 'C++ Minimal', tags: ['modern', 'ats'] }];
  const { model, calls } = makeTemplateModelMock({
    items: docs,
    total: 1,
    facetRows: [
      {
        all: [{ count: 6 }],
        byTag: [
          { _id: 'modern', count: 3 },
          { _id: 'ats', count: 2 },
          { _id: 'creative', count: 1 },
        ],
      },
    ],
  });

  assert.equal(escapeRegExp('C++ (v2.0)?'), 'C\\+\\+ \\(v2\\.0\\)\\?');

  const service = new CvTemplateService(model, {});
  const result = await service.getAllTemplates(1, 10, {
    q: 'C++ (v2)',
    tag: 'modern',
  });

  assert.deepEqual(result, {
    items: docs,
    total: 1,
    page: 1,
    pageSize: 10,
    tagCounts: {
      all: 6,
      modern: 3,
      simple: 0,
      ats: 2,
      creative: 1,
    },
  });

  const findFilter = calls.find[0].filter;
  assert.deepEqual(findFilter.deletedAt, { $exists: false });
  assert.equal(findFilter.tags, 'modern');
  assert.equal(findFilter.$or.length, 3);
  assert.equal(findFilter.$or[0].name.source, 'C\\+\\+ \\(v2\\)');
  assert.equal(findFilter.$or[0].name.flags, 'i');

  const aggMatch = calls.aggregate[0][0].$match;
  assert.deepEqual(aggMatch.deletedAt, { $exists: false });
  assert.equal(aggMatch.tags, undefined);
  assert.equal(aggMatch.$or.length, 3);

  // 'all-templates' should not filter by tags
  await service.getAllTemplates(1, 10, { tag: 'all-templates' });
  assert.equal(calls.find[1].filter.tags, undefined);
  assert.equal(calls.find[1].filter.$or, undefined);

  // Controller forwards query.q, query.tag, and tagCounts
  const controller = new CvTemplateController(service);
  const controllerResult = await controller.getAllTemplates({
    page: 1,
    pageSize: 10,
    q: 'C++ (v2)',
    tag: 'modern',
  });
  assert.deepEqual(controllerResult.tagCounts, result.tagCounts);
  assert.equal(controllerResult.total, 1);
});

test('CvService.getAllUserCvs filters by escaped q across title, description, and jobTitle', async () => {
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
  const calls = [];
  const docs = [
    {
      _id: new Types.ObjectId(),
      templateId: new Types.ObjectId(),
      title: 'Node.js Lead',
      personalDetails: {},
    },
  ];

  const cvModel = {
    find: (filter) => {
      calls.push({ filter });
      return {
        sort: () => ({
          skip: () => ({
            limit: () => ({
              exec: async () => docs,
            }),
          }),
        }),
      };
    },
    countDocuments: (filter) => ({
      exec: async () => {
        calls.push({ countFilter: filter });
        return 1;
      },
    }),
  };

  const service = new CvService(cvModel, {}, {});
  const result = await service.getAllUserCvs(userId, 1, 10, 'Node.js [Senior]');

  assert.equal(result.total, 1);
  assert.equal(result.items, docs);
  assert.deepEqual(calls[0].filter.userId, userId);
  assert.deepEqual(calls[0].filter.deletedAt, { $exists: false });
  assert.equal(calls[0].filter.$or.length, 3);
  assert.deepEqual(Object.keys(calls[0].filter.$or[0]), ['title']);
  assert.deepEqual(Object.keys(calls[0].filter.$or[1]), ['description']);
  assert.deepEqual(Object.keys(calls[0].filter.$or[2]), ['personalDetails.jobTitle']);
  assert.equal(calls[0].filter.$or[0].title.source, 'Node\\.js \\[Senior\\]');
  assert.equal(calls[0].filter.$or[0].title.flags, 'i');

  // Whitespace-only q should not attach $or
  await service.getAllUserCvs(userId, 1, 10, '   ');
  assert.equal(calls[2].filter.$or, undefined);

  // Controller passes query.q
  const controller = new CvController(service);
  const controllerResult = await controller.getAllUserCvs(
    { userId },
    { page: 1, pageSize: 10, q: 'Node.js [Senior]' },
  );
  assert.equal(controllerResult.total, 1);
});

test('CvService.duplicateCvById clones style and sections while omitting share/media/deleted fields', async () => {
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
  const cvId = new Types.ObjectId('6970e7f360ca813431fafb02');
  const templateId = new Types.ObjectId('6970e7f360ca813431fafbcb');
  const createdDocs = [];

  const sourceCv = {
    _id: cvId,
    userId,
    templateId,
    title: '  Staff Backend CV  ',
    description: 'Platform engineering resume',
    shareToken: 'secret-share-token',
    sharedAt: new Date('2026-01-01T00:00:00Z'),
    thumbnailKey: 'cv-thumbnails/u/c/thumbnail',
    photoKey: 'cv-photos/u/c/photo',
    deletedAt: undefined,
    style: {
      _id: new Types.ObjectId(),
      accentColor: '#0F766E',
      fontFamily: 'New Computer Modern',
      pageMargin: 'spacious',
    },
    personalDetails: {
      toObject: () => ({
        _id: new Types.ObjectId(),
        jobTitle: 'Staff Engineer',
        firstName: 'Grace',
        lastName: 'Hopper',
        email: 'grace@example.com',
        phoneNumber: '123456',
      }),
    },
    professionalSummary: { summary: 'Compiler pioneer' },
    education: [
      {
        _id: new Types.ObjectId(),
        school: 'Yale',
        degree: 'PhD',
        startDate: '1930',
        endDate: '1934',
        address: 'New Haven',
        description: 'Mathematics',
      },
    ],
    workExperience: [{ _id: new Types.ObjectId(), jobTitle: 'Rear Admiral', employer: 'US Navy' }],
    socialLinks: [{ _id: new Types.ObjectId(), label: 'GitHub', link: 'https://github.com/grace' }],
    skills: [{ _id: new Types.ObjectId(), skill: 'COBOL', description: 'Creator' }],
    projects: [{ _id: new Types.ObjectId(), projectName: 'Mark I' }],
    customSections: [{ _id: new Types.ObjectId(), sectionTitle: 'Awards', sectionContent: 'Presidential Medal' }],
  };

  let currentSource = sourceCv;
  const cvModel = {
    findOne: (filter) => ({
      exec: async () => {
        if (
          currentSource &&
          String(filter._id) === String(cvId) &&
          String(filter.userId) === String(userId)
        ) {
          return currentSource;
        }
        return null;
      },
    }),
    create: async (doc) => {
      createdDocs.push(doc);
      return {
        _id: new Types.ObjectId('6970e7f360ca813431fafb99'),
        ...doc,
      };
    },
  };

  const cvTemplateModel = {
    exists: () => ({
      exec: async () => ({ _id: templateId }),
    }),
  };

  const service = new CvService(cvModel, cvTemplateModel, {});
  const duplicated = await service.duplicateCvById(cvId, userId);

  assert.equal(createdDocs.length, 1);
  const payload = createdDocs[0];
  assert.equal(payload.userId, userId);
  assert.equal(String(payload.templateId), String(templateId));
  assert.equal(payload.title, 'Copy of Staff Backend CV');
  assert.equal(payload.description, 'Platform engineering resume');
  assert.deepEqual(payload.style, {
    accentColor: '#0F766E',
    fontFamily: 'New Computer Modern',
    pageMargin: 'spacious',
  });
  assert.equal(payload.personalDetails._id, undefined);
  assert.equal(payload.personalDetails.firstName, 'Grace');
  assert.equal(payload.education[0]._id, undefined);
  assert.equal(payload.education[0].school, 'Yale');
  assert.equal(payload.workExperience[0]._id, undefined);
  assert.equal(payload.socialLinks[0]._id, undefined);
  assert.equal(payload.skills[0]._id, undefined);
  assert.equal(payload.projects[0]._id, undefined);
  assert.equal(payload.customSections[0]._id, undefined);
  assert.equal('shareToken' in payload, false);
  assert.equal('sharedAt' in payload, false);
  assert.equal('thumbnailKey' in payload, false);
  assert.equal('photoKey' in payload, false);
  assert.equal('deletedAt' in payload, false);

  const responseDto = plainToInstance(CVResponseDto, duplicated, {
    excludeExtraneousValues: true,
  });
  assert.deepEqual(
    { ...responseDto.style },
    {
      accentColor: '#0F766E',
      fontFamily: 'New Computer Modern',
      pageMargin: 'spacious',
    },
  );

  // Controller endpoint returns CVResponseDto
  const controller = new CvController(service);
  const controllerDuplicated = await controller.duplicateCvById(cvId, { userId });
  assert.equal(controllerDuplicated.title, 'Copy of Staff Backend CV');
  assert.deepEqual({ ...controllerDuplicated.style }, payload.style);

  // Empty title falls back to 'Copy of Untitled CV'
  currentSource = { ...sourceCv, title: '   ', style: undefined };
  await service.duplicateCvById(cvId, userId);
  assert.equal(createdDocs[2].title, 'Copy of Untitled CV');
  assert.equal('style' in createdDocs[2], false);

  // Missing CV throws NotFoundException
  currentSource = null;
  await assert.rejects(service.duplicateCvById(cvId, userId), NotFoundException);
});

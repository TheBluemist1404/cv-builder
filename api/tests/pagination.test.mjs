import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { Types } = require('mongoose');
const { CvService } = require('../dist/cv-builder/services/cv.service.js');
const {
  CvTemplateService,
} = require('../dist/cv-builder/services/cv-template.service.js');

function makePaginatedModel(items, total) {
  const calls = [];
  return {
    calls,
    model: {
      find: (filter) => {
        const entry = { filter };
        calls.push(entry);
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
          calls.push({ countFilter: filter });
          return total;
        },
      }),
    },
  };
}

test('CvService.getAllUserCvs returns { items, total, page, pageSize } envelope', async () => {
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
  const docs = [{ _id: '1', title: 'CV 11' }];
  const { model, calls } = makePaginatedModel(docs, 11);

  const service = new CvService(model, {}, {});
  const result = await service.getAllUserCvs(userId, 2, 10);

  assert.deepEqual(result, {
    items: docs,
    total: 11,
    page: 2,
    pageSize: 10,
  });
  assert.equal(calls[0].skipArg, 10);
  assert.equal(calls[0].limitArg, 10);
});

test('CvTemplateService list methods return paginated envelopes', async () => {
  const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
  const docs = [{ _id: 'tpl-1', name: 'Template 1' }];

  const allMock = makePaginatedModel(docs, 25);
  const allService = new CvTemplateService(allMock.model, {});
  const allResult = await allService.getAllTemplates(2, 20);
  assert.deepEqual(allResult, {
    items: docs,
    total: 25,
    page: 2,
    pageSize: 20,
  });
  assert.equal(allMock.calls[0].skipArg, 20);

  const savedMock = makePaginatedModel(docs, 13);
  const savedService = new CvTemplateService(savedMock.model, {});
  const savedResult = await savedService.getSavedTemplatesByUserId(
    userId,
    2,
    12,
  );
  assert.deepEqual(savedResult, {
    items: docs,
    total: 13,
    page: 2,
    pageSize: 12,
  });
  assert.equal(savedMock.calls[0].skipArg, 12);
});

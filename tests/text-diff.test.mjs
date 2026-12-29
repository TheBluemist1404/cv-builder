import assert from 'node:assert/strict';
import test from 'node:test';

import { computeLineDiff } from '../src/cv/editor/ai/text-diff.ts';

test('computeLineDiff handles empty inputs cleanly', () => {
  assert.deepEqual(computeLineDiff('', ''), []);
  assert.deepEqual(computeLineDiff('', 'a\nb'), [
    { type: 'added', text: 'a' },
    { type: 'added', text: 'b' },
  ]);
  assert.deepEqual(computeLineDiff('a\nb', ''), [
    { type: 'removed', text: 'a' },
    { type: 'removed', text: 'b' },
  ]);
});

test('computeLineDiff marks identical multiline text as unchanged and normalizes CRLF', () => {
  assert.deepEqual(computeLineDiff('line 1\r\nline 2', 'line 1\nline 2'), [
    { type: 'unchanged', text: 'line 1' },
    { type: 'unchanged', text: 'line 2' },
  ]);
});

test('computeLineDiff diffs modified bullet lines and added/removed lines accurately', () => {
  const before = [
    '- Built REST APIs',
    '- Managed database migrations',
    '- Wrote unit tests',
  ].join('\n');

  const after = [
    '- Built REST APIs',
    '- Led zero-downtime PostgreSQL migrations across 4 services',
    '- Wrote unit tests',
    '- Cut CI build time by 35%',
  ].join('\n');

  assert.deepEqual(computeLineDiff(before, after), [
    { type: 'unchanged', text: '- Built REST APIs' },
    { type: 'removed', text: '- Managed database migrations' },
    {
      type: 'added',
      text: '- Led zero-downtime PostgreSQL migrations across 4 services',
    },
    { type: 'unchanged', text: '- Wrote unit tests' },
    { type: 'added', text: '- Cut CI build time by 35%' },
  ]);
});

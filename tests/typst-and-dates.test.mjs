import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import Handlebars from 'handlebars';

import formatDate, {
  formatDateRange,
} from '../src/cv/editor/document/utils/format-date.ts';
import formatDateToInputDate from '../src/cv/editor/document/utils/format-input-date.ts';
import { escapeTypstText } from '../src/cv/editor/document/utils/typst-escape.ts';

test('escapeTypstText escapes Typst markup and comment sequences literally', () => {
  const input =
    'C# & F# $120k #1 @user [Honors] <CS> Node_js *bold* `code` ~4.0 C:\\dev https://example.com // note /* block */';
  const escaped = escapeTypstText(input);

  assert.ok(escaped.includes('C\\#'));
  assert.ok(escaped.includes('F\\#'));
  assert.ok(escaped.includes('\\$120k'));
  assert.ok(escaped.includes('\\#1'));
  assert.ok(escaped.includes('\\@user'));
  assert.ok(escaped.includes('\\[Honors\\]'));
  assert.ok(escaped.includes('\\<CS\\>'));
  assert.ok(escaped.includes('Node\\_js'));
  assert.ok(escaped.includes('\\*bold\\*'));
  assert.ok(escaped.includes('\\`code\\`'));
  assert.ok(escaped.includes('\\~4.0'));
  assert.ok(escaped.includes('C:\\\\dev'));
  assert.ok(escaped.includes('https:\\/\\/example.com'));
  assert.ok(escaped.includes('\\/\\/ note'));
  assert.ok(escaped.includes('\\/\\* block \\*\\/'));
});

test('escapeTypstText escapes line-start headings and optionally preserves bullets', () => {
  const input = '= Title\n+ Numbered\n- First item\n- Second C# item\n--Dash';

  const strictEscaped = escapeTypstText(input, { allowBullets: false });
  assert.deepEqual(strictEscaped.split('\n'), [
    '\\= Title',
    '\\+ Numbered',
    '\\- First item',
    '\\- Second C\\# item',
    '\\--Dash',
  ]);

  const bulletEscaped = escapeTypstText(input, { allowBullets: true });
  assert.deepEqual(bulletEscaped.split('\n'), [
    '\\= Title',
    '\\+ Numbered',
    '- First item',
    '- Second C\\# item',
    '\\--Dash',
  ]);
});

test('formatDate returns empty string for unset dates and formats YYYY-MM(-DD) in local time', () => {
  assert.equal(formatDate(null), '');
  assert.equal(formatDate(undefined), '');
  assert.equal(formatDate(''), '');
  assert.equal(formatDate('   '), '');
  assert.equal(formatDate('current'), 'Current');
  assert.equal(formatDate('Current'), 'Current');

  assert.equal(formatDate('2024-03-01'), 'March 2024');
  assert.equal(formatDate('2024-03'), 'March 2024');
  assert.equal(formatDate('August 2018'), 'August 2018');
  assert.equal(formatDate('2022'), '2022');
});

test('formatDateRange avoids "current - current" on empty dates', () => {
  assert.equal(formatDateRange(null, null), '');
  assert.equal(formatDateRange('', ''), '');
  assert.equal(formatDateRange('2024-01-15', null), 'January 2024 - Current');
  assert.equal(
    formatDateRange('2024-01-15', '2025-05-01'),
    'January 2024 - May 2025',
  );
  assert.equal(formatDateRange(null, '2025-05-01'), 'May 2025');
});

test('formatDateToInputDate returns empty string when unset and preserves calendar day', () => {
  assert.equal(formatDateToInputDate(null), '');
  assert.equal(formatDateToInputDate(undefined), '');
  assert.equal(formatDateToInputDate(''), '');
  assert.equal(formatDateToInputDate('current'), '');
  assert.equal(formatDateToInputDate('2024-03-01'), '2024-03-01');
  assert.equal(formatDateToInputDate('2024-03'), '2024-03-01');
  assert.equal(formatDateToInputDate('not-a-date'), '');
});

test('photo-friendly templates render /profile-photo.jpg only when hasPhoto is true', () => {
  const sampleCv = {
    personalDetails: {
      jobTitle: 'Engineer',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      phoneNumber: '+1 555 0100',
    },
    professionalSummary: { summary: 'Builds systems.' },
    education: [],
    workExperience: [],
    socialLinks: [],
    skills: [],
    projects: [],
    customSections: [],
  };

  for (const name of ['modern-professional.typ', 'creative-sidebar.typ']) {
    const compile = Handlebars.compile(
      fs.readFileSync(`templates/${name}`, 'utf8'),
      { strict: true, noEscape: true },
    );
    const withoutPhoto = compile({ ...sampleCv, hasPhoto: false });
    const withPhoto = compile({ ...sampleCv, hasPhoto: true });

    assert.equal(withoutPhoto.includes('/profile-photo.jpg'), false);
    assert.equal(withPhoto.includes('/profile-photo.jpg'), true);
  }

  const compileHarvard = Handlebars.compile(
    fs.readFileSync('templates/harvard-resume.typ', 'utf8'),
    { strict: true, noEscape: true },
  );
  const harvardWithPhoto = compileHarvard({ ...sampleCv, hasPhoto: true });
  assert.equal(harvardWithPhoto.includes('/profile-photo.jpg'), false);
});

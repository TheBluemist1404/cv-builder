import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import Handlebars from 'handlebars';

import formatDate, {
  formatDateRange,
} from '../src/cv/editor/document/utils/format-date.ts';
import formatDateToInputDate from '../src/cv/editor/document/utils/format-input-date.ts';
import {
  formatDisplayLink,
  formatSafeTypstHref,
} from '../src/cv/editor/document/utils/format-link.ts';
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

test('templates preserve default style when unset and apply safe style overrides when set', () => {
  const baseCv = {
    hasPhoto: false,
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

  const unsetStyle = {
    accentColor: '',
    fontFamily: '',
    marginX: '',
    marginY: '',
  };
  const customStyle = {
    accentColor: '#0B2878',
    fontFamily: 'Libertinus Serif',
    marginX: '0.48in',
    marginY: '0.45in',
  };

  const compileTechnical = Handlebars.compile(
    fs.readFileSync('templates/technical-precision.typ', 'utf8'),
    { strict: true, noEscape: true },
  );
  const techDefaultFromEmpty = compileTechnical({ ...baseCv, style: unsetStyle });
  const techDefaultFromOmitted = compileTechnical(baseCv);
  assert.equal(techDefaultFromEmpty, techDefaultFromOmitted);
  assert.ok(techDefaultFromEmpty.includes('margin: (x: 0.62in, y: 0.55in)'));
  assert.ok(techDefaultFromEmpty.includes('font: "New Computer Modern"'));
  assert.ok(techDefaultFromEmpty.includes('#let accent = rgb("#0f766e")'));

  const techCustom = compileTechnical({ ...baseCv, style: customStyle });
  assert.ok(techCustom.includes('margin: (x: 0.48in, y: 0.45in)'));
  assert.ok(techCustom.includes('font: "Libertinus Serif"'));
  assert.ok(techCustom.includes('#let accent = rgb("#0B2878")'));

  const compileHarvard = Handlebars.compile(
    fs.readFileSync('templates/harvard-resume.typ', 'utf8'),
    { strict: true, noEscape: true },
  );
  const harvardDefaultFromEmpty = compileHarvard({ ...baseCv, style: unsetStyle });
  const harvardDefaultFromOmitted = compileHarvard(baseCv);
  assert.equal(harvardDefaultFromEmpty, harvardDefaultFromOmitted);
  assert.ok(harvardDefaultFromEmpty.includes('margin: (x: 0.6in, y: 0.6in)'));
  assert.ok(harvardDefaultFromEmpty.includes('font: "New Computer Modern"'));
  assert.ok(harvardDefaultFromEmpty.includes('#let accent = black;'));
  assert.ok(harvardDefaultFromEmpty.includes('fill: accent'));
  assert.ok(
    harvardDefaultFromEmpty.includes('stroke: (bottom: 0.55pt + accent)'),
  );

  const harvardCustom = compileHarvard({ ...baseCv, style: customStyle });
  assert.ok(harvardCustom.includes('margin: (x: 0.48in, y: 0.45in)'));
  assert.ok(harvardCustom.includes('font: "Libertinus Serif"'));
  assert.ok(harvardCustom.includes('#let accent = rgb("#0B2878");'));
});

test('formatDisplayLink and formatSafeTypstHref format clean safe links', () => {
  assert.equal(
    formatDisplayLink('https://www.linkedin.com/in/hoàng-vũ-lê-271285348/'),
    'linkedin.com/in/hoàng-vũ-lê-271285348',
  );
  assert.equal(
    formatDisplayLink('http://github.com/TheBluemist1404///'),
    'github.com/TheBluemist1404',
  );
  assert.equal(
    formatDisplayLink('  thebluemist.me/  '),
    'thebluemist.me',
  );
  assert.equal(formatDisplayLink(''), '');

  assert.equal(
    formatSafeTypstHref('https://linkedin.com/in/hoàng-vũ-lê-271285348'),
    'https://linkedin.com/in/hoàng-vũ-lê-271285348',
  );
  assert.equal(
    formatSafeTypstHref('github.com/TheBluemist1404'),
    'https://github.com/TheBluemist1404',
  );
  assert.equal(formatSafeTypstHref('javascript:alert(1)'), '');
  assert.equal(formatSafeTypstHref('data:text/html,hi'), '');
  assert.equal(formatSafeTypstHref('https://example.com/has space'), '');
  assert.equal(
    formatSafeTypstHref('https://example.com/a"b\\c'),
    'https://example.com/a\\"b\\\\c',
  );
});

test('all 6 templates omit socialLinks label and render clean clickable links', () => {
  const templateNames = [
    'academic-research.typ',
    'creative-sidebar.typ',
    'executive-classic.typ',
    'harvard-resume.typ',
    'modern-professional.typ',
    'technical-precision.typ',
  ];

  const socialLinks = [
    {
      label: 'LinkedInProfileLabel',
      link: escapeTypstText(
        formatDisplayLink('https://linkedin.com/in/hoàng-vũ-lê-271285348'),
      ),
      href: formatSafeTypstHref('https://linkedin.com/in/hoàng-vũ-lê-271285348'),
    },
    {
      label: 'GitHubProfileLabel',
      link: escapeTypstText(
        formatDisplayLink('https://github.com/TheBluemist1404'),
      ),
      href: formatSafeTypstHref('https://github.com/TheBluemist1404'),
    },
  ];

  const data = {
    hasPhoto: false,
    style: { accentColor: '', fontFamily: '', marginX: '', marginY: '' },
    personalDetails: {
      jobTitle: 'Fullstack Developer',
      firstName: 'Vu',
      lastName: 'Le Hoang',
      email: escapeTypstText('hoang@example.com'),
      phoneNumber: escapeTypstText('(+84) 934862120'),
    },
    professionalSummary: { summary: '' },
    education: [],
    workExperience: [],
    socialLinks,
    skills: [],
    projects: [],
    customSections: [],
  };

  for (const name of templateNames) {
    const compile = Handlebars.compile(
      fs.readFileSync(`templates/${name}`, 'utf8'),
      { strict: true, noEscape: true },
    );
    const rendered = compile(data);

    assert.ok(
      !rendered.includes('LinkedInProfileLabel'),
      `${name} should not render socialLinks label`,
    );
    assert.ok(
      !rendered.includes('GitHubProfileLabel'),
      `${name} should not render socialLinks label`,
    );
    assert.ok(
      rendered.includes('#link("https://linkedin.com/in/hoàng-vũ-lê-271285348")'),
      `${name} should render clickable LinkedIn href`,
    );
    assert.ok(
      rendered.includes('#link("https://github.com/TheBluemist1404")'),
      `${name} should render clickable GitHub href`,
    );
    assert.ok(
      rendered.includes('linkedin.com/in/hoàng-vũ-lê-271285348'),
      `${name} should display clean LinkedIn path`,
    );
    assert.ok(
      rendered.includes('github.com/TheBluemist1404'),
      `${name} should display clean GitHub path`,
    );
  }
});

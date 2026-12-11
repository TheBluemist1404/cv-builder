import fs from 'node:fs';
import path from 'node:path';

import init, {
  TypstCompilerBuilder,
} from '@myriaddreamin/typst-ts-web-compiler';
import Handlebars from 'handlebars';

import formatDate from '../src/cv/editor/document/utils/format-date.ts';
import { richTextToTypst } from '../src/cv/editor/document/utils/rich-text.ts';
import { escapeTypstText } from '../src/cv/editor/document/utils/typst-escape.ts';

const templateDir = 'templates';
const mongoDir = path.join(templateDir, 'mongodb');

const normalizeNewlines = (text) => text.replace(/\r\n?/g, '\n');

function formatEndDate(startDate, endDate) {
  if (endDate && String(endDate).trim()) {
    return formatDate(endDate);
  }
  return formatDate(startDate) ? 'Current' : '';
}

const ALLOWED_ACCENT_COLORS = new Set([
  '#0B2878',
  '#3454D1',
  '#0F766E',
  '#6F1D2B',
  '#C2415D',
  '#9A6B22',
  '#334155',
]);

const ALLOWED_FONTS = new Set([
  'New Computer Modern',
  'Libertinus Serif',
  'DejaVu Sans Mono',
]);

const MARGIN_PRESETS = new Map([
  ['compact', { marginX: '0.48in', marginY: '0.45in' }],
  ['spacious', { marginX: '0.78in', marginY: '0.72in' }],
]);

function resolveSafeTypstStyle(style) {
  const normalizedAccent =
    typeof style?.accentColor === 'string'
      ? style.accentColor.trim().toUpperCase()
      : '';
  const accentColor = ALLOWED_ACCENT_COLORS.has(normalizedAccent)
    ? normalizedAccent
    : '';

  const normalizedFont =
    typeof style?.fontFamily === 'string' ? style.fontFamily.trim() : '';
  const fontFamily = ALLOWED_FONTS.has(normalizedFont) ? normalizedFont : '';

  const normalizedMargin =
    typeof style?.pageMargin === 'string' ? style.pageMargin.trim() : '';
  const margin = MARGIN_PRESETS.get(normalizedMargin) ?? {
    marginX: '',
    marginY: '',
  };

  return {
    accentColor,
    fontFamily,
    marginX: margin.marginX,
    marginY: margin.marginY,
  };
}

function transformFixtureToTypstSchema(cv) {
  return {
    hasPhoto: Boolean(cv.hasPhoto),
    style: resolveSafeTypstStyle(cv.style),
    personalDetails: {
      jobTitle: escapeTypstText(cv.personalDetails?.jobTitle),
      firstName: escapeTypstText(cv.personalDetails?.firstName),
      lastName: escapeTypstText(cv.personalDetails?.lastName),
      email: escapeTypstText(cv.personalDetails?.email),
      phoneNumber: escapeTypstText(cv.personalDetails?.phoneNumber),
    },
    professionalSummary: {
      summary: richTextToTypst(cv.professionalSummary?.summary, {
        allowBullets: true,
      }),
    },
    education: (cv.education || []).map((edu) => ({
      school: escapeTypstText(edu.school),
      degree: escapeTypstText(edu.degree),
      startDate: escapeTypstText(formatDate(edu.startDate)),
      endDate: escapeTypstText(formatEndDate(edu.startDate, edu.endDate)),
      address: escapeTypstText(edu.address),
      description: richTextToTypst(edu.description, { allowBullets: true }),
    })),
    workExperience: (cv.workExperience || []).map((exp) => ({
      jobTitle: escapeTypstText(exp.jobTitle),
      employer: escapeTypstText(exp.employer),
      startDate: escapeTypstText(formatDate(exp.startDate)),
      endDate: escapeTypstText(formatEndDate(exp.startDate, exp.endDate)),
      address: escapeTypstText(exp.address),
      description: richTextToTypst(exp.description, { allowBullets: true }),
    })),
    socialLinks: (cv.socialLinks || []).map((item) => ({
      label: escapeTypstText(item.label),
      link: escapeTypstText(item.link),
    })),
    skills: (cv.skills || []).map((item) => ({
      skill: escapeTypstText(item.skill),
      description: escapeTypstText(item.description),
    })),
    projects: (cv.projects || []).map((proj) => ({
      projectName: escapeTypstText(proj.projectName),
      builtAt: escapeTypstText(proj.builtAt),
      startDate: escapeTypstText(formatDate(proj.startDate)),
      endDate: escapeTypstText(formatEndDate(proj.startDate, proj.endDate)),
      description: richTextToTypst(proj.description, { allowBullets: true }),
    })),
    customSections: (cv.customSections || []).map((section) => ({
      sectionTitle: escapeTypstText(section.sectionTitle),
      sectionContent: richTextToTypst(section.sectionContent, {
        allowBullets: true,
      }),
    })),
  };
}

const fullData = {
  personalDetails: {
    jobTitle: 'Software Engineer',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    phoneNumber: '+1 555 0100',
  },
  professionalSummary: {
    summary: 'Builds reliable analytical systems.',
  },
  education: [
    {
      school: 'University',
      degree: 'BSc Mathematics',
      startDate: '2018-09-01',
      endDate: '2022-06-01',
      address: 'London',
      description: 'First-class honors.',
    },
  ],
  workExperience: [
    {
      jobTitle: 'Engineer',
      employer: 'Analytical Engines',
      startDate: '2022-07-01',
      endDate: null,
      address: 'London',
      description: '- Built systems.\n- Led delivery.',
    },
  ],
  socialLinks: [
    {
      label: 'Portfolio',
      link: 'https://example.com',
    },
  ],
  skills: [
    {
      skill: 'Languages',
      description: 'TypeScript, Rust',
    },
  ],
  projects: [
    {
      projectName: 'Engine',
      builtAt: 'Lab',
      startDate: '2023-01-15',
      endDate: '2024-05-01',
      description: 'Designed a computing engine.',
    },
  ],
  customSections: [],
};

const minimalData = {
  personalDetails: {
    jobTitle: '',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: '',
    phoneNumber: '',
  },
  professionalSummary: {
    summary: '',
  },
  education: [],
  workExperience: [],
  socialLinks: [],
  skills: [],
  projects: [],
  customSections: [],
};

const customSectionsData = {
  ...fullData,
  customSections: [
    {
      sectionTitle: 'Publications',
      sectionContent: '- Notes on the Analytical Engine (1843)',
    },
    {
      sectionTitle: 'Speaking',
      sectionContent: 'Keynote on symbolic computation & Typst rendering',
    },
  ],
};

const adversarialData = {
  personalDetails: {
    jobTitle: 'Principal C# & F# Architect ($120k+) #1',
    firstName: 'O_o [Honors]',
    lastName: '<CS> ~ *Star* `dev`',
    email: 'ada+test@example.com',
    phoneNumber: '+1-555-0100 \\ ext 42',
  },
  professionalSummary: {
    summary:
      '= Heading-like line\n+ Plus line\n- Bullet with C# / F# and https://example.com/a/b\n// not a comment & /* not a block comment */',
  },
  education: [
    {
      school: 'Univ #1 [Honors] <STEM>',
      degree: 'BSc_Math & $Stats$',
      startDate: '2020-01-01',
      endDate: null,
      address: 'C:\\campus\\building',
      description: '*Bold?* _Italic?_ `code` ~tilde~ // slash /* block */',
    },
  ],
  workExperience: [
    {
      jobTitle: 'Staff [Platform] Engineer #2',
      employer: 'ACME // Labs @HQ',
      startDate: '2021-03-01',
      endDate: '2024-11-15',
      address: 'Remote <EU/US>',
      description:
        '<!--rt-->- Built <b>C#/.NET 8 API</b> saving <i>$120k/yr</i>\n- Managed <u>C:\\dev\\pipeline</u> &amp; Node_js @scale\n-- Not a bullet heading',
    },
  ],
  socialLinks: [
    {
      label: 'GitHub @ada_dev [verified]',
      link: 'https://github.com/ada_dev/cv-builder?ref=c#1',
    },
  ],
  skills: [
    {
      skill: 'C# / F# / C++ <Systems>',
      description: 'Node_js, $bash, #typst, [WASM], *Perf*',
    },
  ],
  projects: [
    {
      projectName: 'Project <Alpha> #1 [v2]',
      builtAt: 'Lab @home // R&D',
      startDate: '',
      endDate: '',
      description: '= Section\n- Item with $var & *glob* /* comment */',
    },
  ],
  customSections: [
    {
      sectionTitle: 'Patents #1 [2025] <US>',
      sectionContent: '- Patent @123 for C# compiler // notes /* draft */',
    },
  ],
};

const partialContactData = {
  personalDetails: {
    jobTitle: 'Product Engineer',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    phoneNumber: '',
  },
  professionalSummary: {
    summary: 'Focused on resilient layouts and typography.',
  },
  education: [
    {
      school: '',
      degree: 'BSc Mathematics',
      startDate: '',
      endDate: '',
      address: 'London',
      description: '',
    },
  ],
  workExperience: [
    {
      jobTitle: 'Engineer',
      employer: '',
      startDate: '',
      endDate: '',
      address: '',
      description: '',
    },
  ],
  socialLinks: [
    {
      label: 'GitHub',
      link: 'https://github.com/ada',
    },
  ],
  skills: [
    {
      skill: 'Languages',
      description: 'TypeScript, Rust',
    },
    {
      skill: 'Typesetting',
      description: 'Typst, TeX',
    },
  ],
  projects: [
    {
      projectName: 'Analytical Engine',
      builtAt: '',
      startDate: '',
      endDate: '',
      description: '',
    },
  ],
  customSections: [],
};

const fixtures = [
  ['full', fullData],
  ['minimal', minimalData],
  ['customSections', customSectionsData],
  ['adversarial', adversarialData],
  ['partialContact', partialContactData],
  ['withPhoto', { ...fullData, hasPhoto: true }],
  [
    'customStyle',
    {
      ...fullData,
      style: {
        accentColor: '#0B2878',
        fontFamily: 'Libertinus Serif',
        pageMargin: 'compact',
      },
    },
  ],
];

await init();
const builder = new TypstCompilerBuilder();
builder.set_dummy_access_model();
const compiler = await builder.build();
const samplePhotoBytes = new Uint8Array(
  fs.readFileSync(path.join(templateDir, 'thumbnails', 'modern-professional.jpg')),
);
let failed = false;

const templateFiles = fs
  .readdirSync(templateDir)
  .filter((fileName) => fileName.endsWith('.typ'))
  .sort();

const jsonlPath = path.join(mongoDir, 'all-templates.jsonl');
const jsonlRecords = fs
  .readFileSync(jsonlPath, 'utf8')
  .trimEnd()
  .split('\n')
  .map((line) => JSON.parse(line));

for (const name of templateFiles) {
  const source = fs.readFileSync(path.join(templateDir, name), 'utf8');
  const compiledTemplate = Handlebars.compile(source, {
    strict: true,
    noEscape: true,
  });

  // Check exact LF-normalized parity against templates/mongodb/<name>.json and all-templates.jsonl
  const stem = name.replace(/\.typ$/, '');
  const jsonPath = path.join(mongoDir, `${stem}.json`);
  const normalizedSource = normalizeNewlines(source);
  if (!fs.existsSync(jsonPath)) {
    failed = true;
    console.error(`${name}: missing MongoDB payload ${jsonPath}`);
  } else {
    const jsonPayload = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    if (
      jsonPayload.template.includes('\r') ||
      jsonPayload.template !== normalizedSource
    ) {
      failed = true;
      console.error(`${name}: template content drifted or contains CR in ${jsonPath}`);
    }
    const jsonlMatch = jsonlRecords.find(
      (record) => record.name === jsonPayload.name,
    );
    if (
      !jsonlMatch ||
      jsonlMatch.template.includes('\r') ||
      jsonlMatch.template !== normalizedSource
    ) {
      failed = true;
      console.error(
        `${name}: template content drifted or contains CR in ${jsonlPath} for "${jsonPayload.name}"`,
      );
    }
  }

  for (const [variant, cvData] of fixtures) {
    const transformed = transformFixtureToTypstSchema(cvData);
    const rendered = compiledTemplate(transformed);

    if (variant === 'partialContact') {
      if (
        rendered.includes('__') ||
        /\[\s*-\s*\]/.test(rendered) ||
        /\[\s{0,2}(?:\/|\|)\s{1,2}ada\\@example\.com/.test(rendered) ||
        /CONTACT\]\s+#v\([^)]+\);\s+\\/.test(rendered)
      ) {
        failed = true;
        console.error(`${name} (${variant}): detected dangling separator, empty emphasis, or lone date dash`);
      }
    }

    const mainPath = `/${variant}-${name}`;
    compiler.reset_shadow();
    if (cvData.hasPhoto) {
      compiler.map_shadow('/profile-photo.jpg', samplePhotoBytes);
    }
    compiler.add_source(mainPath, rendered);
    const result = compiler.compile(mainPath, null, 'pdf', 3);
    const errors = (result.diagnostics ?? []).filter(
      (diagnostic) => diagnostic.severity === 'error',
    );

    if (errors.length > 0) {
      failed = true;
      console.error(`${name} (${variant}): failed`);
      console.error(JSON.stringify(errors, null, 2));
    } else {
      console.log(`${name} (${variant}): ok`);
    }
  }
}

if (failed) {
  process.exitCode = 1;
} else {
  console.log(
    `Validated ${templateFiles.length} templates x ${fixtures.length} fixtures (${templateFiles.length * fixtures.length} compilations) + MongoDB JSON/JSONL parity.`,
  );
}

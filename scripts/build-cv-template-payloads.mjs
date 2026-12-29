import fs from 'node:fs';
import path from 'node:path';

const templateDir = 'templates';
const outputDir = path.join(templateDir, 'mongodb');

const templates = [
  {
    fileName: 'technical-precision.typ',
    name: 'Technical Precision',
    category: 'Tech / ATS-friendly',
    tags: ['ats', 'simple'],
    supportsPhoto: false,
    description:
      'A clean, compact CV for software engineering, data, DevOps, cybersecurity, and other technical roles.',
  },
  {
    fileName: 'modern-professional.typ',
    name: 'Modern Professional',
    category: 'Modern / General professional',
    tags: ['modern'],
    supportsPhoto: true,
    description:
      'A polished color-accented CV for product, operations, marketing, consulting, and cross-functional roles.',
  },
  {
    fileName: 'creative-sidebar.typ',
    name: 'Creative Sidebar',
    category: 'Designer / Creative',
    tags: ['creative'],
    supportsPhoto: true,
    description:
      'An expressive sidebar CV for UI/UX, graphic design, brand, content, and creative portfolio roles.',
  },
  {
    fileName: 'executive-classic.typ',
    name: 'Executive Classic',
    category: 'Executive / Corporate',
    tags: ['simple'],
    supportsPhoto: false,
    description:
      'A refined, traditional CV for leadership, finance, legal, sales leadership, and senior management.',
  },
  {
    fileName: 'academic-research.typ',
    name: 'Academic Research',
    category: 'Academic / Research',
    tags: ['ats', 'simple'],
    supportsPhoto: false,
    description:
      'A conservative academic CV for research, teaching, science, graduate applications, and technical academia.',
  },
  {
    fileName: 'harvard-resume.typ',
    name: 'Harvard Resume',
    category: 'Classic / ATS-friendly',
    tags: ['ats', 'simple'],
    supportsPhoto: false,
    description:
      'A classic Harvard-style single-column CV with centered contact header, ruled section dividers, and clear chronological hierarchy built for ATS readability.',
  },
];

fs.mkdirSync(outputDir, { recursive: true });

const payloads = templates.map((metadata) => {
  const template = fs
    .readFileSync(path.join(templateDir, metadata.fileName), 'utf8')
    .replace(/\r\n?/g, '\n');
  return {
    name: metadata.name,
    description: `[Category: ${metadata.category}] ${metadata.description}`,
    tags: metadata.tags,
    supportsPhoto: metadata.supportsPhoto,
    template,
  };
});

for (const payload of payloads) {
  const outputName = `${payload.name.toLowerCase().replaceAll(' ', '-')}.json`;
  const outputPath = path.join(outputDir, outputName);
  fs.writeFileSync(outputPath, `${JSON.stringify(payload)}\n`, 'utf8');

  const storedLine = fs.readFileSync(outputPath, 'utf8').trimEnd();
  const restoredPayload = JSON.parse(storedLine);
  if (
    storedLine.includes('\n') ||
    restoredPayload.template !== payload.template
  ) {
    throw new Error(`${outputName} did not pass the single-line round-trip`);
  }
}

const jsonlPath = path.join(outputDir, 'all-templates.jsonl');
fs.writeFileSync(
  jsonlPath,
  `${payloads.map((payload) => JSON.stringify(payload)).join('\n')}\n`,
  'utf8',
);

const jsonlDocuments = fs
  .readFileSync(jsonlPath, 'utf8')
  .trimEnd()
  .split('\n')
  .map((line) => JSON.parse(line));
const landingPageTags = new Set(['modern', 'simple', 'ats', 'creative']);
if (
  jsonlDocuments.length !== payloads.length ||
  jsonlDocuments.some(
    (document, index) =>
      document.template !== payloads[index].template ||
      document.supportsPhoto !== payloads[index].supportsPhoto ||
      typeof document.supportsPhoto !== 'boolean' ||
      !Array.isArray(document.tags) ||
      document.tags.length === 0 ||
      document.tags.some((tag) => !landingPageTags.has(tag)),
  )
) {
  throw new Error('all-templates.jsonl did not pass the round-trip check');
}

console.log(`Generated ${payloads.length} MongoDB-ready template payloads.`);

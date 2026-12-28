import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const JSZip = require('jszip');
const {
  BadRequestException,
  PayloadTooLargeException,
  UnprocessableEntityException,
} = require('@nestjs/common');
const { Types } = require('mongoose');

const {
  CvImportService,
  DEFAULT_IMPORT_TEMPLATE_ID,
  DocumentTextExtractor,
  HeuristicCvParser,
  MAX_IMPORT_FILE_BYTES,
  OllamaCvRefiner,
  cleanPdfExtractedText,
} = require('../dist/cv-builder/import/index.js');
const { CvService } = require('../dist/cv-builder/services/cv.service.js');
const { CvController } = require('../dist/cv-builder/controllers/cv-controller.js');

function makeFile({ originalname, mimetype = 'application/octet-stream', buffer, size }) {
  const buf = typeof buffer === 'string' ? Buffer.from(buffer, 'utf8') : buffer;
  return {
    fieldname: 'file',
    originalname,
    encoding: '7bit',
    mimetype,
    buffer: buf,
    size: size ?? buf.length,
  };
}

async function buildMinimalDocxBuffer(paragraphs) {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  const body = paragraphs
    .map((line) => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`)
    .join('');
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${body}</w:body>
</w:document>`,
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

async function buildMinimalOdtBuffer(paragraphs) {
  const zip = new JSZip();
  const body = paragraphs.map((line) => `<text:p>${line}</text:p>`).join('');
  zip.file(
    'content.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">
  <office:body><office:text>${body}</office:text></office:body>
</office:document-content>`,
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

function buildBlankPdfBuffer() {
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n',
    '4 0 obj\n<< /Length 0 >>\nstream\nendstream\nendobj\n',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

test('DocumentTextExtractor extracts .txt, .md, .tex, .html, .rtf, .docx, and .odt cleanly', async () => {
  const extractor = new DocumentTextExtractor();

  const txtRes = await extractor.extract(
    makeFile({
      originalname: 'resume.txt',
      mimetype: 'text/plain',
      buffer: '\uFEFFJane Doe\r\nSenior Engineer\r\njane@example.com',
    }),
  );
  assert.equal(txtRes.sourceFormat, 'txt');
  assert.equal(txtRes.textExtractor, 'utf8');
  assert.ok(txtRes.text.includes('Jane Doe\nSenior Engineer'));

  const mdRes = await extractor.extract(
    makeFile({
      originalname: 'resume.md',
      mimetype: 'text/markdown',
      buffer: '# **Jane Doe**\n[GitHub](https://github.com/janedoe)\n* Built distributed APIs',
    }),
  );
  assert.equal(mdRes.sourceFormat, 'markdown');
  assert.ok(mdRes.text.includes('Jane Doe'));
  assert.ok(mdRes.text.includes('GitHub: https://github.com/janedoe'));
  assert.ok(mdRes.text.includes('- Built distributed APIs'));

  const texRes = await extractor.extract(
    makeFile({
      originalname: 'resume.tex',
      mimetype: 'application/x-tex',
      buffer: `\\documentclass{article}
\\usepackage{hyperref}
% private comment
\\begin{document}
\\textbf{Jane Doe} \\\\
\\href{https://linkedin.com/in/janedoe}{LinkedIn}
\\section*{Work Experience}
\\textbf{Staff Engineer} | Acme Corp \\\\
\\begin{itemize}
  \\item Scaled ingestion by 4x
\\end{itemize}
\\end{document}`,
    }),
  );
  assert.equal(texRes.sourceFormat, 'latex');
  assert.ok(!texRes.text.includes('documentclass'));
  assert.ok(!texRes.text.includes('private comment'));
  assert.ok(texRes.text.includes('LinkedIn: https://linkedin.com/in/janedoe'));
  assert.ok(texRes.text.includes('Work Experience'));
  assert.ok(texRes.text.includes('- Scaled ingestion by 4x'));

  const htmlRes = await extractor.extract(
    makeFile({
      originalname: 'resume.html',
      mimetype: 'text/html',
      buffer:
        '<html><head><style>body{color:red}</style></head><body><h1>Jane Doe</h1><p>Email: jane@example.com &amp; GitHub</p><ul><li>Shipped v2</li></ul><script>alert(1)</script></body></html>',
    }),
  );
  assert.equal(htmlRes.sourceFormat, 'html');
  assert.ok(!htmlRes.text.includes('alert(1)'));
  assert.ok(htmlRes.text.includes('Email: jane@example.com & GitHub'));
  assert.ok(htmlRes.text.includes('- Shipped v2'));

  const rtfRes = await extractor.extract(
    makeFile({
      originalname: 'resume.rtf',
      mimetype: 'application/rtf',
      buffer:
        '{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\pard Jane Doe\\par R\\\'e9sum\\\'e9 Summary\\par \\bullet Built compiler}',
    }),
  );
  assert.equal(rtfRes.sourceFormat, 'rtf');
  assert.ok(rtfRes.text.includes('Jane Doe'));
  assert.ok(rtfRes.text.includes('Résumé Summary'));

  const docxBuffer = await buildMinimalDocxBuffer([
    'Jane Doe',
    'Experience',
    'Staff Engineer | Acme Corp | Jan 2022 - Present',
  ]);
  const docxRes = await extractor.extract(
    makeFile({
      originalname: 'resume.docx',
      mimetype:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: docxBuffer,
    }),
  );
  assert.equal(docxRes.sourceFormat, 'docx');
  assert.equal(docxRes.textExtractor, 'mammoth');
  assert.ok(docxRes.text.includes('Staff Engineer | Acme Corp'));

  const odtBuffer = await buildMinimalOdtBuffer([
    'Jane Doe',
    'Education',
    'MIT | B.S. Computer Science | 2016 - 2020',
  ]);
  const odtRes = await extractor.extract(
    makeFile({
      originalname: 'resume.odt',
      mimetype: 'application/vnd.oasis.opendocument.text',
      buffer: odtBuffer,
    }),
  );
  assert.equal(odtRes.sourceFormat, 'odt');
  assert.equal(odtRes.textExtractor, 'jszip-odt');
  assert.ok(odtRes.text.includes('MIT | B.S. Computer Science'));
});

test('DocumentTextExtractor validates empty, oversized, unsupported, mismatched MIME, and scanned PDFs', async () => {
  const extractor = new DocumentTextExtractor();

  await assert.rejects(
    extractor.extract(makeFile({ originalname: 'empty.txt', buffer: Buffer.alloc(0) })),
    BadRequestException,
  );

  await assert.rejects(
    extractor.extract(
      makeFile({
        originalname: 'huge.txt',
        mimetype: 'text/plain',
        buffer: Buffer.from('a'),
        size: MAX_IMPORT_FILE_BYTES + 1,
      }),
    ),
    PayloadTooLargeException,
  );

  await assert.rejects(
    extractor.extract(
      makeFile({
        originalname: 'malware.exe',
        mimetype: 'application/x-msdownload',
        buffer: Buffer.from('MZ'),
      }),
    ),
    BadRequestException,
  );

  await assert.rejects(
    extractor.extract(
      makeFile({
        originalname: 'fake.pdf',
        mimetype: 'video/mp4',
        buffer: Buffer.from('%PDF-1.4'),
      }),
    ),
    BadRequestException,
  );

  await assert.rejects(
    extractor.extract(
      makeFile({
        originalname: 'scanned.pdf',
        mimetype: 'application/pdf',
        buffer: buildBlankPdfBuffer(),
      }),
    ),
    UnprocessableEntityException,
  );
});

test('HeuristicCvParser extracts structured sections, normalized dates, bullets, and custom sections', () => {
  const parser = new HeuristicCvParser();
  const sampleCv = `Jane Doe
Senior Backend Engineer
jane.doe@example.com | +1 (415) 555-0199
https://linkedin.com/in/janedoe | https://github.com/janedoe

Professional Summary
Distributed systems engineer with 8 years of experience building low-latency APIs.

Work Experience
Senior Backend Engineer | Acme Cloud | San Francisco, CA | Jan 2022 - Present
• Reduced p99 latency by 45% across core ingestion services
* Mentored 6 engineers on TypeScript and MongoDB

Software Engineer | Beta Labs | Austin, TX | 03/2019 - Dec 2021
- Built event-driven billing pipeline handling $50M ARR

Education
Stanford University | M.S. Computer Science | Sep 2017 - Jun 2019
- Focus on distributed consensus

Projects
Typst Resume Engine | Open Source | 2024 - Current
- Browser-side WebAssembly compiler wrapper

Skills
Languages: TypeScript, Go, Python
Infrastructure: MongoDB, Kubernetes, Docker

Certifications
AWS Solutions Architect Professional
CKA Certified Kubernetes Administrator`;

  const result = parser.extract({ text: sampleCv, filename: 'jane_doe_cv.pdf' });

  assert.equal(result.parserEngine, 'heuristic');
  assert.equal(result.draft.title, 'Jane Doe — Imported CV');
  assert.deepEqual(result.draft.personalDetails, {
    jobTitle: 'Senior Backend Engineer',
    firstName: 'Jane',
    lastName: 'Doe',
    email: 'jane.doe@example.com',
    phoneNumber: '+1 (415) 555-0199',
  });
  assert.equal(result.draft.socialLinks.length, 2);
  assert.equal(result.draft.socialLinks[0].label, 'LinkedIn');
  assert.equal(result.draft.socialLinks[1].label, 'GitHub');
  assert.ok(result.draft.professionalSummary.summary.includes('Distributed systems engineer'));

  assert.equal(result.draft.workExperience.length, 2);
  assert.equal(result.draft.workExperience[0].jobTitle, 'Senior Backend Engineer');
  assert.equal(result.draft.workExperience[0].employer, 'Acme Cloud');
  assert.equal(result.draft.workExperience[0].address, 'San Francisco, CA');
  assert.equal(result.draft.workExperience[0].startDate, '2022-01');
  assert.equal(result.draft.workExperience[0].endDate, '');
  assert.ok(result.draft.workExperience[0].description.includes('- Reduced p99 latency'));
  assert.ok(result.draft.workExperience[0].description.includes('- Mentored 6 engineers'));
  assert.equal(result.draft.workExperience[1].startDate, '2019-03');
  assert.equal(result.draft.workExperience[1].endDate, '2021-12');

  assert.equal(result.draft.education.length, 1);
  assert.equal(result.draft.education[0].school, 'Stanford University');
  assert.equal(result.draft.education[0].degree, 'M.S. Computer Science');
  assert.equal(result.draft.education[0].startDate, '2017-09');
  assert.equal(result.draft.education[0].endDate, '2019-06');

  assert.equal(result.draft.projects.length, 1);
  assert.equal(result.draft.projects[0].projectName, 'Typst Resume Engine');
  assert.equal(result.draft.projects[0].builtAt, 'Open Source');
  assert.equal(result.draft.projects[0].startDate, '2024');
  assert.equal(result.draft.projects[0].endDate, '');

  assert.equal(result.draft.skills.length, 2);
  assert.equal(result.draft.skills[0].skill, 'Languages');
  assert.equal(result.draft.skills[0].description, 'TypeScript, Go, Python');

  assert.equal(result.draft.customSections.length, 1);
  assert.equal(result.draft.customSections[0].sectionTitle, 'Certifications');
  assert.ok(result.draft.customSections[0].sectionContent.includes('AWS Solutions Architect'));
});

test('OllamaCvRefiner handles refinement, invalid JSON, timeouts, missing model, and heuristic bypass', async () => {
  const sampleText = 'Alice Smith\nProduct Designer\nalice@example.com\n\nSkills\nFigma, Typst';

  // 1. Valid Ollama refinement
  const chatBodies = [];
  const okRefiner = new OllamaCvRefiner(new HeuristicCvParser(), {
    mode: 'auto',
    ollamaUrl: 'http://127.0.0.1:11434',
    model: 'qwen3:4b',
    fetchImpl: async (url, init) => {
      if (String(url).endsWith('/api/tags')) {
        return new Response(JSON.stringify({ models: [{ name: 'qwen3:4b' }] }), { status: 200 });
      }
      chatBodies.push(JSON.parse(init.body));
      return new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              title: 'Alice Smith — Product Designer',
              personalDetails: {
                firstName: 'Alice',
                lastName: 'Smith',
                jobTitle: 'Principal Product Designer',
                email: 'alice@example.com',
              },
              workExperience: [
                {
                  jobTitle: 'Principal Designer',
                  employer: 'DesignCo',
                  startDate: 'Jan 2021',
                  endDate: 'Present',
                  description: ['- Led design system', '• Shipped v2 tokens'],
                },
                'malformed-entry-should-be-dropped',
              ],
              education: [
                {
                  school: 'RISD',
                  degree: 'BFA Graphic Design',
                  description: ['- Graduated with honors'],
                },
              ],
              skills: [
                {
                  skill: 'Tools',
                  description: ['Figma', 'Framer', 'CSS'],
                },
              ],
              projects: [
                {
                  projectName: 'Token Kit',
                  description: ['- Open-source design token compiler'],
                },
              ],
              customSections: [
                {
                  sectionTitle: 'Awards',
                  sectionContent: ['Red Dot 2024', 'iF Design 2023'],
                },
              ],
            }),
          },
        }),
        { status: 200 },
      );
    },
  });

  const okRes = await okRefiner.extract({ text: sampleText, filename: 'alice.txt' });
  assert.equal(okRes.parserEngine, 'ollama');
  assert.equal(okRes.model, 'qwen3:4b');
  assert.equal(chatBodies[0].think, false);
  assert.equal(chatBodies[0].format, 'json');
  assert.equal(chatBodies[0].stream, false);
  assert.equal(chatBodies[0].options.temperature, 0);
  assert.equal(okRes.draft.personalDetails.jobTitle, 'Principal Product Designer');
  assert.equal(okRes.draft.workExperience.length, 1);
  assert.equal(okRes.draft.workExperience[0].startDate, '2021-01');
  assert.equal(okRes.draft.workExperience[0].endDate, '');
  assert.equal(
    okRes.draft.workExperience[0].description,
    '- Led design system\n- Shipped v2 tokens',
  );
  assert.equal(okRes.draft.education[0].description, '- Graduated with honors');
  assert.equal(okRes.draft.skills[0].description, 'Figma, Framer, CSS');
  assert.equal(okRes.draft.projects[0].description, '- Open-source design token compiler');
  assert.equal(okRes.draft.customSections[0].sectionContent, 'Red Dot 2024\niF Design 2023');

  // 2. Malformed JSON fallback
  const badJsonRefiner = new OllamaCvRefiner(new HeuristicCvParser(), {
    mode: 'auto',
    fetchImpl: async (url) => {
      if (String(url).endsWith('/api/tags')) {
        return new Response(JSON.stringify({ models: [{ name: 'qwen3:4b' }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ message: { content: '{not-valid-json' } }), {
        status: 200,
      });
    },
  });
  const badJsonRes = await badJsonRefiner.extract({ text: sampleText });
  assert.equal(badJsonRes.parserEngine, 'heuristic');
  assert.ok(badJsonRes.warnings.some((w) => /heuristic/i.test(w)));

  // 3. Timeout / AbortError fallback
  const timeoutRefiner = new OllamaCvRefiner(new HeuristicCvParser(), {
    mode: 'auto',
    fetchImpl: async () => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    },
  });
  const timeoutRes = await timeoutRefiner.extract({ text: sampleText });
  assert.equal(timeoutRes.parserEngine, 'heuristic');
  assert.ok(timeoutRes.warnings.some((w) => w.includes('timed out')));

  // 4. Heuristic mode bypasses fetch entirely
  let fetchCalled = false;
  const previousMode = process.env.CV_IMPORT_EXTRACTOR;
  process.env.CV_IMPORT_EXTRACTOR = 'heuristic';
  try {
    const bypassRefiner = new OllamaCvRefiner(new HeuristicCvParser(), {
      fetchImpl: async () => {
        fetchCalled = true;
        throw new Error('should not call fetch');
      },
    });
    const bypassRes = await bypassRefiner.extract({ text: sampleText });
    assert.equal(bypassRes.parserEngine, 'heuristic');
    assert.equal(fetchCalled, false);
  } finally {
    if (previousMode === undefined) delete process.env.CV_IMPORT_EXTRACTOR;
    else process.env.CV_IMPORT_EXTRACTOR = previousMode;
  }
});

test('CvImportService and CvController.importCv create CV and return { cv, importMeta }', async () => {
  const previousMode = process.env.CV_IMPORT_EXTRACTOR;
  process.env.CV_IMPORT_EXTRACTOR = 'heuristic';

  try {
    const userId = new Types.ObjectId('6970e7f360ca813431fafb01');
    const createdDocs = [];

    const cvModel = {
      create: async (doc) => {
        createdDocs.push(doc);
        return {
          _id: new Types.ObjectId('6970e7f360ca813431fafb88'),
          ...doc,
        };
      },
    };
    const cvTemplateModel = {
      exists: (filter) => ({
        exec: async () => ({ _id: filter._id }),
      }),
    };

    const cvService = new CvService(cvModel, cvTemplateModel, {});
    const importService = new CvImportService(cvService, cvTemplateModel);
    const controller = new CvController(cvService, importService);

    const file = makeFile({
      originalname: 'candidate.md',
      mimetype: 'text/markdown',
      buffer:
        '# Ada Lovelace\nMathematician\nada@example.com\n\n## Skills\nAnalytical Engine, Algorithms',
    });

    const response = await controller.importCv(file, undefined, { userId });

    assert.equal(createdDocs.length, 1);
    assert.equal(String(createdDocs[0].templateId), DEFAULT_IMPORT_TEMPLATE_ID);
    assert.equal(response.cv.title, 'Ada Lovelace — Imported CV');
    assert.equal(response.cv.personalDetails.firstName, 'Ada');
    assert.equal(response.cv.skills.length, 2);
    assert.deepEqual(response.importMeta, {
      sourceFormat: 'markdown',
      textExtractor: 'markdown-stripper',
      parserEngine: 'heuristic',
      warnings: [],
    });
  } finally {
    if (previousMode === undefined) delete process.env.CV_IMPORT_EXTRACTOR;
    else process.env.CV_IMPORT_EXTRACTOR = previousMode;
  }
});

test('cleanPdfExtractedText, HeuristicCvParser, and OllamaCvRefiner handle real PDF quirks', async () => {
  const messyPdf = [
    'Vu Le Hoang',
    'Fullstack Developer',
    '(+84) 934862120 | hoang@example.com | linkedin.com/in/vu-le-hoang | github.com/TheBluemist1404',
    'Work Experience',
    'Fessior Community - GDGOC HCMUT | Ho Chi Minh City University of Technology',
    'Fullstack DeveloperMay 2025 - current',
    '•',
    'Developed full-stack products with dual guest/authenticated persistence and due-date organi-',
    'zation across teams.',
    '•Collaborated with developers to translate requirements into',
    'clean implementations.',
    'Skills',
    'Languages: Python, TypeScript',
    'Projects',
    'Fessior CV Builder | Fessior CommunityFrom October 2025 - current',
    '•Engineered a client-side rendering pipeline.',
    '•Technology:',
    '‣',
    'Frontend: React, TypeScript',
    'Academic Awards',
    '•',
    'Top 40 at National Mathematical Olympiad 2024.',
    'Languages',
    'English: IELTS 8.0',
  ].join('\n');

  const cleaned = cleanPdfExtractedText(messyPdf);
  assert.ok(cleaned.includes('organization across teams.'));
  assert.ok(cleaned.includes('Fullstack Developer | May 2025 - current'));
  assert.ok(cleaned.includes('Fessior Community | From October 2025 - current'));
  assert.ok(cleaned.includes('- Developed full-stack products with dual guest/authenticated persistence and due-date organization across teams.'));
  assert.ok(cleaned.includes('- Collaborated with developers to translate requirements into clean implementations.'));
  assert.ok(cleaned.includes('  - Frontend: React, TypeScript'));

  const heuristic = new HeuristicCvParser().extract({ text: cleaned, filename: 'vu.pdf' });
  assert.equal(heuristic.draft.personalDetails.phoneNumber, '(+84) 934862120');
  assert.equal(heuristic.draft.professionalSummary.summary, '');
  assert.equal(heuristic.draft.workExperience.length, 1);
  assert.equal(heuristic.draft.workExperience[0].startDate, '2025-05');
  assert.equal(heuristic.draft.workExperience[0].endDate, '');
  assert.equal(heuristic.draft.projects.length, 1);
  assert.equal(heuristic.draft.projects[0].projectName, 'Fessior CV Builder');
  assert.equal(heuristic.draft.projects[0].builtAt, 'Fessior Community');
  assert.equal(heuristic.draft.projects[0].startDate, '2025-10');
  assert.equal(heuristic.draft.projects[0].endDate, '');
  assert.ok(heuristic.draft.customSections.some((s) => s.sectionTitle === 'Academic Awards'));
  assert.ok(heuristic.draft.customSections.some((s) => s.sectionTitle === 'Languages'));

  const refiner = new OllamaCvRefiner(new HeuristicCvParser(), {
    mode: 'auto',
    fetchImpl: async (url) => {
      if (String(url).endsWith('/api/tags')) {
        return new Response(JSON.stringify({ models: [{ name: 'qwen3:4b' }] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              title: 'Fullstack Developer',
              description: 'Vu Le Hoang',
              personalDetails: {
                firstName: 'Vu',
                lastName: 'Le Hoang',
                jobTitle: 'Fullstack Developer',
                email: 'hoang@example.com',
                phoneNumber: '(+84) 934862120',
              },
              professionalSummary: { summary: 'Hallucinated summary that was not in the PDF' },
              socialLinks: [
                { label: 'LinkedIn', link: 'linkedin.com/in/vu-le-hoang' },
                { label: 'GitHub', link: 'https://github.com/TheBluemist1404' },
              ],
            }),
          },
        }),
        { status: 200 },
      );
    },
  });

  const refined = await refiner.extract({ text: cleaned, filename: 'vu.pdf' });
  assert.equal(refined.draft.title, 'Vu Le Hoang — Fullstack Developer');
  assert.equal(refined.draft.description, '');
  assert.equal(refined.draft.professionalSummary.summary, '');
  assert.equal(refined.draft.socialLinks[0].link, 'https://linkedin.com/in/vu-le-hoang');
  assert.equal(refined.draft.socialLinks[1].link, 'https://github.com/TheBluemist1404');
});

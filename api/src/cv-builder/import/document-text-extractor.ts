import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { mkdir } from 'node:fs/promises';
import * as path from 'node:path';
import JSZip from 'jszip';
import * as mammoth from 'mammoth';
import { createWorker } from 'tesseract.js';
import pdfParse = require('pdf-parse');

import type { Stage1ExtractionResult } from './cv-import.types';

export const MAX_IMPORT_FILE_BYTES = 15 * 1024 * 1024;

export const SUPPORTED_IMPORT_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.tex',
  '.latex',
  '.md',
  '.markdown',
  '.txt',
  '.rtf',
  '.odt',
  '.html',
  '.htm',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
] as const;

type SupportedExtension = (typeof SUPPORTED_IMPORT_EXTENSIONS)[number];

const EXTENSION_MIME_ALLOWLIST: Record<SupportedExtension, ReadonlySet<string>> = {
  '.pdf': new Set(['application/pdf', 'application/x-pdf']),
  '.doc': new Set(['application/msword', 'application/vnd.ms-word']),
  '.docx': new Set([
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/x-zip-compressed',
  ]),
  '.odt': new Set([
    'application/vnd.oasis.opendocument.text',
    'application/zip',
    'application/x-zip-compressed',
  ]),
  '.rtf': new Set(['application/rtf', 'text/rtf', 'text/richtext', 'text/plain']),
  '.tex': new Set(['application/x-tex', 'text/x-tex', 'application/x-latex', 'text/x-latex', 'text/plain']),
  '.latex': new Set(['application/x-tex', 'text/x-tex', 'application/x-latex', 'text/x-latex', 'text/plain']),
  '.md': new Set(['text/markdown', 'text/x-markdown', 'text/plain']),
  '.markdown': new Set(['text/markdown', 'text/x-markdown', 'text/plain']),
  '.txt': new Set(['text/plain']),
  '.html': new Set(['text/html', 'application/xhtml+xml', 'text/plain']),
  '.htm': new Set(['text/html', 'application/xhtml+xml', 'text/plain']),
  '.png': new Set(['image/png']),
  '.jpg': new Set(['image/jpeg', 'image/pjpeg']),
  '.jpeg': new Set(['image/jpeg', 'image/pjpeg']),
  '.webp': new Set(['image/webp']),
};

const MIME_TO_EXTENSION: Record<string, SupportedExtension> = {
  'application/pdf': '.pdf',
  'application/x-pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.oasis.opendocument.text': '.odt',
  'application/rtf': '.rtf',
  'text/rtf': '.rtf',
  'application/x-tex': '.tex',
  'text/x-tex': '.tex',
  'application/x-latex': '.latex',
  'text/markdown': '.md',
  'text/plain': '.txt',
  'text/html': '.html',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

const HTML_NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '-',
  mdash: '-',
  bull: '-',
  middot: '-',
  copy: '(c)',
};

function decodeEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (_match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    }
    return HTML_NAMED_ENTITIES[entity.toLowerCase()] ?? ' ';
  });
}

function normalizeTextOutput(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanMarkdown(raw: string): string {
  const withoutFences = raw.replace(/^```[^\n]*\n?|\n?```$/gm, '');
  const transformed = withoutFences
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, url: string) => {
      const cleanLabel = label.trim();
      const cleanUrl = url.trim();
      if (!cleanUrl || cleanLabel === cleanUrl) return cleanLabel;
      return `${cleanLabel}: ${cleanUrl}`;
    })
    .replace(/^#{1,6}\s+(.+)$/gm, '\n$1\n')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .replace(/^\s*[*+]\s+/gm, '- ')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,;:!?]|$)/g, '$1$2');

  return normalizeTextOutput(transformed);
}

const PDF_SECTION_HEADING_STOP_REGEX =
  /^(?:work\s+experience|professional\s+experience|experience|employment(?:\s+history)?|education|academic\s+background|skills|technical\s+skills|core\s+competencies|projects|selected\s+projects|personal\s+projects|academic\s+awards|awards(?:\s*(?:&|and)\s*honors)?|honors|certifications|certificates|publications|languages|summary|professional\s+summary|profile|objective|references|volunteering|interests|links|social\s+links|extracurricular\s+activities|scholarships)\s*:?$/i;

const PDF_MONTH_PATTERN =
  '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)';

const PDF_DATE_RANGE_STOP_REGEX = new RegExp(
  `(?:\\bFrom\\s+)?${PDF_MONTH_PATTERN}\\.?\\s+\\d{4}\\s*(?:to|[-–—~])\\s*(?:Present|Current|Now|Ongoing|${PDF_MONTH_PATTERN}\\.?\\s+\\d{4}|\\d{4})`,
  'i',
);

const PDF_GLUED_FROM_DATE_REGEX = new RegExp(
  `([^\\s|•‣])(From\\s+${PDF_MONTH_PATTERN}\\.?\\s+\\d{4})`,
  'gi',
);

const PDF_GLUED_DATE_REGEX = new RegExp(
  `([a-zA-Z0-9])(${PDF_MONTH_PATTERN}\\.?\\s+\\d{4}\\b)`,
  'g',
);

export function cleanPdfExtractedText(raw: string): string {
  let text = raw.replace(/\r\n?/g, '\n');

  // Rejoin hyphenated word breaks across line wraps (e.g. "organi-\nzation" -> "organization")
  text = text.replace(/([a-zA-Z]{2,})-\n([a-z]{2,})/g, '$1$2');

  // Separate glued "From Month YYYY" and "Month YYYY" labels from preceding text
  text = text.replace(PDF_GLUED_FROM_DATE_REGEX, '$1 | $2');
  text = text.replace(PDF_GLUED_DATE_REGEX, (match, prev: string, datePart: string, offset: number, full: string) => {
    const before = full.slice(Math.max(0, offset - 5), offset + 1);
    if (/\bFrom\s$/i.test(before) || /\s[-–—~]\s$/.test(before)) {
      return match;
    }
    return `${prev} | ${datePart}`;
  });

  // Merge standalone bullet marker lines with the following line
  text = text.replace(/^[ \t]*([•◦▪‣])[ \t]*\n[ \t]*/gm, '$1 ');

  // Ensure a space after leading bullet markers
  text = text.replace(/^([•◦▪‣])(?=\S)/gm, '$1 ');

  // Normalize bullet symbols to markdown bullets
  text = text.replace(/^[ \t]*[•◦▪][ \t]+/gm, '- ');
  text = text.replace(/^[ \t]*‣[ \t]+/gm, '  - ');

  // Join wrapped continuation lines inside bullet items while preserving headings/dates/entries
  const lines = text.split('\n');
  const joined: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      joined.push('');
      continue;
    }

    const isBullet = /^\s*-\s+/.test(rawLine);
    const prev = joined.length > 0 ? joined[joined.length - 1] : '';
    const prevTrimmed = prev.trim();
    const prevIsBullet = /^\s*-\s+/.test(prev);

    const prevEndsWithColon = /:\s*$/.test(prevTrimmed);
    const prevEndsTerminal = /[.!?]\s*$/.test(prevTrimmed);
    const startsLikeHeading = PDF_SECTION_HEADING_STOP_REGEX.test(trimmed);
    const startsLikeDateEntry = PDF_DATE_RANGE_STOP_REGEX.test(trimmed);
    const startsLikeSkillCategory = /^[A-Za-z][A-Za-z0-9 &/+.#-]{1,25}:\s+/.test(trimmed);
    const startsLikePipeHeader = /^[^|]{2,60}\s+\|\s+[^|]{2,60}/.test(trimmed);
    const isShortTitleAfterSentence =
      prevEndsTerminal &&
      trimmed.length <= 45 &&
      !/^[a-z]/.test(trimmed) &&
      !/[.!?]$/.test(trimmed);

    const shouldJoin =
      prevIsBullet &&
      !isBullet &&
      !prevEndsWithColon &&
      !startsLikeHeading &&
      !startsLikeDateEntry &&
      !startsLikeSkillCategory &&
      !startsLikePipeHeader &&
      !isShortTitleAfterSentence &&
      (!prevEndsTerminal || /^[a-z]/.test(trimmed) || /^[A-Z][a-z]+\.$/.test(trimmed) || /\b(?:and|or|to|of|in|on|with|for|the|at|by|across|under)$/i.test(prevTrimmed));

    if (shouldJoin) {
      const separator = prevTrimmed.endsWith('/') ? '' : ' ';
      joined[joined.length - 1] = `${prev}${separator}${trimmed}`;
    } else {
      joined.push(rawLine);
    }
  }

  return normalizeTextOutput(joined.join('\n'));
}

function readBracedGroup(source: string, startIdx: number): { content: string; endIdx: number } | null {
  if (source[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '\\') {
      i += 1;
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return { content: source.slice(startIdx + 1, i), endIdx: i + 1 };
      }
    }
  }
  return null;
}

function stripLatex(raw: string): string {
  let text = raw.replace(/\r\n?/g, '\n');

  // Remove unescaped LaTeX comments
  text = text.replace(/(^|[^\\])%[^\n]*/g, '$1');

  const beginDoc = text.indexOf('\\begin{document}');
  if (beginDoc !== -1) {
    text = text.slice(beginDoc + '\\begin{document}'.length);
  }
  const endDoc = text.indexOf('\\end{document}');
  if (endDoc !== -1) {
    text = text.slice(0, endDoc);
  }

  // Replace \href{url}{label} and \url{url}
  text = text.replace(/\\href\s*/g, '\\__HREF__');
  let cursor = 0;
  let rebuilt = '';
  while (cursor < text.length) {
    const idx = text.indexOf('\\__HREF__', cursor);
    if (idx === -1) {
      rebuilt += text.slice(cursor);
      break;
    }
    rebuilt += text.slice(cursor, idx);
    const first = readBracedGroup(text, idx + '\\__HREF__'.length);
    if (first) {
      let nextPos = first.endIdx;
      while (text[nextPos] === ' ' || text[nextPos] === '\t') nextPos += 1;
      const second = readBracedGroup(text, nextPos);
      if (second) {
        const url = first.content.trim();
        const label = second.content.trim();
        rebuilt += label && label !== url ? `${label}: ${url}` : url;
        cursor = second.endIdx;
        continue;
      }
    }
    cursor = idx + '\\__HREF__'.length;
  }
  text = rebuilt;

  text = text
    .replace(/\\url\{([^}]*)\}/g, '$1')
    .replace(/\\(?:cv)?(?:sub)*section\*?\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g, '\n\n$1\n')
    .replace(/\\(?:textbf|textit|emph|underline|textsc|textsf|texttt|large|Large|LARGE|huge|Huge|small|normalsize)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\(?:textbf|textit|emph|underline|textsc|textsf|texttt)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\item(?:\[[^\]]*\])?\s*/g, '\n- ')
    .replace(/\\\\(?:\[[^\]]*\])?/g, '\n')
    .replace(/\\(?:newline|par)\b/g, '\n')
    .replace(/\\(?:vspace|hspace|setlength|addtolength|renewcommand|newcommand|pagestyle|thispagestyle|geometry|usepackage|documentclass)\*?\{[^}]*\}(?:\{[^}]*\})?/g, ' ')
    .replace(/\\(?:begin|end)\{[^}]*\}(?:\[[^\]]*\])?(?:\{[^}]*\})?/g, '\n')
    .replace(/\\([&%$#_{}])/g, '$1')
    .replace(/\\textbar\b/g, '|')
    .replace(/\\textbullet\b/g, '-')
    .replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/~/g, ' ')
    .replace(/--+/g, '-');

  return normalizeTextOutput(text);
}

function stripHtml(raw: string): string {
  const cleaned = raw
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|head|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, inner: string) => {
      const label = inner.replace(/<[^>]+>/g, '').trim();
      const url = href.trim();
      if (/^(?:https?:|mailto:)/i.test(url)) {
        const cleanUrl = url.replace(/^mailto:/i, '');
        return label && label !== cleanUrl ? `${label}: ${cleanUrl}` : cleanUrl;
      }
      return label;
    })
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|section|article|header|footer|h[1-6]|li|tr|ul|ol)>/gi, '\n')
    .replace(/<t[dh]\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');

  return normalizeTextOutput(decodeEntities(cleaned));
}

function stripRtf(raw: string): string {
  let text = raw
    .replace(/\{\\\*\\[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, ' ')
    .replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|pict|object)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, ' ')
    .replace(/\\([{}])/g, '$1')
    .replace(/\\\\/g, '\\')
    .replace(/\\(?:par|line|row)\b/g, '\n')
    .replace(/\\(?:tab|cell)\b/g, ' ')
    .replace(/\\emdash\b/g, '-')
    .replace(/\\endash\b/g, '-')
    .replace(/\\bullet\b/g, '-')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_m, hex: string) =>
      Buffer.from(hex, 'hex').toString('latin1'),
    )
    .replace(/\\u(-?\d+)\??/g, (_m, numStr: string) => {
      const code = Number.parseInt(numStr, 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '');

  return normalizeTextOutput(text);
}

function extractOdtXmlText(xml: string): string {
  const prepared = xml
    .replace(/<text:line-break\s*\/>/gi, '\n')
    .replace(/<text:tab\s*\/>/gi, ' ')
    .replace(/<text:s(?:\s+text:c="(\d+)")?\s*\/>/gi, (_m, count?: string) =>
      ' '.repeat(Math.min(8, Number(count || 1))),
    )
    .replace(/<\/(?:text:p|text:h|text:list-item|table:table-row)>/gi, '\n')
    .replace(/<text:list-item\b[^>]*>/gi, '\n- ')
    .replace(/<[^>]+>/g, '');

  return normalizeTextOutput(decodeEntities(prepared));
}

function extractLegacyDocText(buffer: Buffer): string {
  const asciiMatches = buffer.toString('latin1').match(/[\x20-\x7e\r\n\t]{4,}/g) ?? [];
  const utf16Matches = buffer.toString('utf16le').match(/[\x20-\x7e\r\n\t]{4,}/g) ?? [];

  const candidate = utf16Matches.join('\n').length > asciiMatches.join('\n').length
    ? utf16Matches.join('\n')
    : asciiMatches.join('\n');

  const filteredLines = candidate
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length >= 2 &&
        !/^(?:Microsoft|Word\.Document|Root Entry|SummaryInformation|DocumentSummaryInformation|Times New Roman|Calibri|Arial)/i.test(
          line,
        ),
    );

  return normalizeTextOutput(filteredLines.join('\n'));
}

@Injectable()
export class DocumentTextExtractor {
  private resolveExtension(file: Express.Multer.File): SupportedExtension {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').split(';')[0].trim().toLowerCase();

    if (rawExt) {
      if (!(SUPPORTED_IMPORT_EXTENSIONS as readonly string[]).includes(rawExt)) {
        throw new BadRequestException(
          `Unsupported file extension "${rawExt}". Supported formats: ${SUPPORTED_IMPORT_EXTENSIONS.join(', ')}.`,
        );
      }
      const ext = rawExt as SupportedExtension;
      if (mime && mime !== 'application/octet-stream') {
        const allowedMimes = EXTENSION_MIME_ALLOWLIST[ext];
        if (!allowedMimes.has(mime)) {
          throw new BadRequestException(
            `MIME type "${mime}" does not match file extension "${ext}".`,
          );
        }
      }
      return ext;
    }

    const inferred = MIME_TO_EXTENSION[mime];
    if (!inferred) {
      throw new BadRequestException(
        `Unsupported file type "${mime || 'unknown'}". Supported formats: ${SUPPORTED_IMPORT_EXTENSIONS.join(', ')}.`,
      );
    }
    return inferred;
  }

  async extract(file: Express.Multer.File): Promise<Stage1ExtractionResult> {
    if (!file || !file.buffer || file.buffer.length === 0 || file.size === 0) {
      throw new BadRequestException('Uploaded file is empty.');
    }

    if (file.buffer.length > MAX_IMPORT_FILE_BYTES || file.size > MAX_IMPORT_FILE_BYTES) {
      throw new PayloadTooLargeException('Uploaded file exceeds the 15 MB limit.');
    }

    const ext = this.resolveExtension(file);
    const warnings: string[] = [];

    switch (ext) {
      case '.txt': {
        const text = normalizeTextOutput(file.buffer.toString('utf8'));
        return { text, sourceFormat: 'txt', textExtractor: 'utf8', warnings };
      }

      case '.md':
      case '.markdown': {
        const text = cleanMarkdown(file.buffer.toString('utf8'));
        return { text, sourceFormat: 'markdown', textExtractor: 'markdown-stripper', warnings };
      }

      case '.tex':
      case '.latex': {
        const text = stripLatex(file.buffer.toString('utf8'));
        return { text, sourceFormat: 'latex', textExtractor: 'latex-stripper', warnings };
      }

      case '.html':
      case '.htm': {
        const text = stripHtml(file.buffer.toString('utf8'));
        return { text, sourceFormat: 'html', textExtractor: 'html-stripper', warnings };
      }

      case '.rtf': {
        const text = stripRtf(file.buffer.toString('utf8'));
        return { text, sourceFormat: 'rtf', textExtractor: 'rtf-stripper', warnings };
      }

      case '.docx': {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        const text = normalizeTextOutput(result.value ?? '');
        if (result.messages?.some((m) => m.type === 'error')) {
          warnings.push('Some DOCX formatting blocks could not be read cleanly.');
        }
        return { text, sourceFormat: 'docx', textExtractor: 'mammoth', warnings };
      }

      case '.odt': {
        const zip = await JSZip.loadAsync(file.buffer);
        const contentEntry = zip.file('content.xml');
        if (!contentEntry) {
          throw new BadRequestException('Invalid ODT document: missing content.xml.');
        }
        const xml = await contentEntry.async('string');
        const text = extractOdtXmlText(xml);
        return { text, sourceFormat: 'odt', textExtractor: 'jszip-odt', warnings };
      }

      case '.doc': {
        const text = extractLegacyDocText(file.buffer);
        warnings.push('Legacy binary .doc extraction is best-effort; verify imported sections.');
        if (text.replace(/\s+/g, '').length < 40) {
          throw new UnprocessableEntityException(
            'Could not extract sufficient readable text from this legacy .doc file. Please save it as .docx or .pdf and re-upload.',
          );
        }
        return { text, sourceFormat: 'doc', textExtractor: 'legacy-doc-strings', warnings };
      }

      case '.pdf': {
        let parsed: { text?: string };
        try {
          parsed = await pdfParse(file.buffer);
        } catch (error) {
          if (error instanceof UnprocessableEntityException) {
            throw error;
          }
          throw new UnprocessableEntityException(
            'Could not read this PDF file. Please upload a valid text-based PDF, DOCX, or PNG/JPG image.',
          );
        }
        const text = cleanPdfExtractedText(parsed.text ?? '');
        if (text.replace(/\s+/g, '').length < 40) {
          throw new UnprocessableEntityException(
            'This PDF appears to be scanned or image-only (too little selectable text found). Please upload a text-based PDF/DOCX or a PNG/JPG image of the page.',
          );
        }
        return { text, sourceFormat: 'pdf', textExtractor: 'pdf-parse', warnings };
      }

      case '.png':
      case '.jpg':
      case '.jpeg':
      case '.webp': {
        const cachePath = path.resolve(process.cwd(), '.local', 'ocr-cache');
        await mkdir(cachePath, { recursive: true });
        const worker = await createWorker('eng', 1, { cachePath });
        let text = '';
        try {
          const result = await worker.recognize(file.buffer);
          text = normalizeTextOutput(result.data?.text ?? '');
        } finally {
          await worker.terminate();
        }
        if (text.replace(/\s+/g, '').length < 15) {
          throw new UnprocessableEntityException(
            'OCR could not extract sufficient readable text from this image.',
          );
        }
        warnings.push('Text was extracted via local OCR; please review dates and spelling.');
        return {
          text,
          sourceFormat: ext.slice(1),
          textExtractor: 'tesseract-ocr',
          warnings,
        };
      }
    }
  }
}

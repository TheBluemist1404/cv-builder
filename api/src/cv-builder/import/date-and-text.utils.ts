const MONTH_MAP: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

const PRESENT_TOKENS = new Set([
  'present',
  'current',
  'now',
  'ongoing',
  'today',
  'to date',
  'till date',
]);

/**
 * Normalizes a CV date token to YYYY-MM, YYYY-MM-DD, YYYY, or '' (for Present/Current),
 * matching the editor's format-date.ts conventions.
 */
export function normalizeCvDate(raw: string | null | undefined): string {
  if (!raw) return '';
  const cleaned = raw
    .trim()
    .replace(/^(?:since|from)\s+/i, '')
    .replace(/[.,]+$/, '')
    .trim();
  if (!cleaned) return '';

  if (PRESENT_TOKENS.has(cleaned.toLowerCase())) {
    return '';
  }

  const ymd = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(cleaned);
  if (ymd) {
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${ymd[1]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const ym = /^(\d{4})[-/.](\d{1,2})$/.exec(cleaned);
  if (ym) {
    const month = Number(ym[2]);
    if (month >= 1 && month <= 12) {
      return `${ym[1]}-${String(month).padStart(2, '0')}`;
    }
  }

  const my = /^(\d{1,2})[-/.](\d{4})$/.exec(cleaned);
  if (my) {
    const month = Number(my[1]);
    if (month >= 1 && month <= 12) {
      return `${my[2]}-${String(month).padStart(2, '0')}`;
    }
  }

  const monthYear = /^([a-zA-Z]+)\.?\s*,?\s*(\d{4})$/.exec(cleaned);
  if (monthYear) {
    const monthCode = MONTH_MAP[monthYear[1].toLowerCase()];
    if (monthCode) {
      return `${monthYear[2]}-${monthCode}`;
    }
  }

  const yearMonth = /^(\d{4})\s+([a-zA-Z]+)\.?$/.exec(cleaned);
  if (yearMonth) {
    const monthCode = MONTH_MAP[yearMonth[2].toLowerCase()];
    if (monthCode) {
      return `${yearMonth[1]}-${monthCode}`;
    }
  }

  const yearOnly = /^(\d{4})$/.exec(cleaned);
  if (yearOnly) {
    return yearOnly[1];
  }

  return cleaned;
}

/**
 * Normalizes bulleted description lines into `- ...` lines compatible with rich-text.ts.
 */
export function normalizeDescriptionBullets(lines: string[]): string {
  const normalized: string[] = [];
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const bulletMatch = /^(?:[-*•◦▪‣–—]+|\d+[.)])\s+(.+)$/.exec(trimmed);
    if (bulletMatch) {
      normalized.push(`- ${bulletMatch[1].trim()}`);
    } else if (normalized.length > 0 && normalized[normalized.length - 1].startsWith('- ') && trimmed.length < 100 && !/^[A-Z][a-z]+:/.test(trimmed)) {
      normalized.push(trimmed);
    } else {
      normalized.push(trimmed);
    }
  }
  return normalized.join('\n').trim();
}

export function cleanStemTitle(filename?: string): string {
  if (!filename) return 'Imported CV';
  const base = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!base) return 'Imported CV';
  return `${base} — Imported CV`;
}

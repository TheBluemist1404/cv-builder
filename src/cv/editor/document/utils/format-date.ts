function parseLocalDate(date: string): Date | null {
  const trimmed = date.trim();
  const ymdMatch = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(trimmed);

  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const monthIndex = Number(ymdMatch[2]) - 1;
    const day = ymdMatch[3] ? Number(ymdMatch[3]) : 1;
    const localDate = new Date(year, monthIndex, day);

    if (
      localDate.getFullYear() === year &&
      localDate.getMonth() === monthIndex &&
      localDate.getDate() === day
    ) {
      return localDate;
    }

    return null;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats a stored CV date string for display without UTC midnight timezone shift.
 * Returns empty string for null/blank dates and 'Current' for explicit 'current'.
 */
export default function formatDate(date: string | null | undefined): string {
  if (!date) return '';

  const trimmed = date.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === 'current') return 'Current';
  if (/^\d{4}$/.test(trimmed)) return trimmed;

  const parsed = parseLocalDate(trimmed);
  if (!parsed) {
    return trimmed; // fallback for "August 2018", "2022", etc.
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}

/**
 * Formats a start/end date pair for CV headers and templates.
 * Shows 'Current' for an open-ended end date only when startDate is non-empty.
 */
export function formatDateRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
): string {
  const start = formatDate(startDate);
  const end = endDate?.trim()
    ? formatDate(endDate)
    : start
      ? 'Current'
      : '';

  if (start && end) return `${start} - ${end}`;
  return start || end;
}

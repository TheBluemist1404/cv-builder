/**
 * Converts a stored CV date string into an HTML date input value (YYYY-MM-DD),
 * returning '' for unset or 'current' dates and avoiding UTC day shift.
 */
export default function formatDateToInputDate(
  dateStr: string | null | undefined,
): string {
  if (!dateStr) return '';

  const trimmed = dateStr.trim();
  if (!trimmed || trimmed.toLowerCase() === 'current') return '';

  const ymdMatch = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(trimmed);
  let date: Date;

  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const monthIndex = Number(ymdMatch[2]) - 1;
    const day = ymdMatch[3] ? Number(ymdMatch[3]) : 1;
    date = new Date(year, monthIndex, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== monthIndex ||
      date.getDate() !== day
    ) {
      return '';
    }
  } else {
    date = new Date(trimmed);
    if (Number.isNaN(date.getTime())) return '';
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

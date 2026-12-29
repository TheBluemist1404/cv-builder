/**
 * Formats a social/profile link for compact display on a CV by removing
 * leading protocol (`http://` / `https://`), optional `www.`, and trailing slashes.
 */
export function formatDisplayLink(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/^https?:\/\/(?:www\.)?/i, '')
    .replace(/\/+$/, '');
}

/**
 * Returns a validated, Typst-string-escaped href for `#link("...")`,
 * or `''` if the input is empty or uses a disallowed scheme.
 */
export function formatSafeTypstHref(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed || /[\s\u0000-\u001f\u007f]/.test(trimmed)) {
    return '';
  }

  let href = '';
  if (/^https?:\/\//i.test(trimmed)) {
    href = trimmed;
  } else if (/^[a-z0-9.-]+\.[a-z]{2,}(?:[/?#].*)?$/i.test(trimmed)) {
    href = `https://${trimmed}`;
  } else {
    return '';
  }

  return href.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

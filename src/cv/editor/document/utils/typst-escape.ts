export interface EscapeTypstOptions {
  /** Preserve leading Markdown-style `- ` bullets when rendering multi-line rich content. */
  allowBullets?: boolean;
}

/**
 * Escapes user-supplied plain text for safe interpolation into Typst content blocks.
 * Preserves literal characters such as `#`, `$`, `@`, `_`, `*`, `[`, `]`, `<`, `>`, `\`, `//`, `/*`.
 */
export function escapeTypstText(
  value: string | null | undefined,
  options: EscapeTypstOptions = {},
): string {
  if (!value) return '';

  const { allowBullets = false } = options;

  const escaped = value
    .replace(/\r\n?/g, '\n')
    .replace(/\\/g, '\\\\')
    .replace(/([#$@<>\[\]*_`~\/])/g, '\\$1');

  return escaped
    .split('\n')
    .map((line) => {
      if (allowBullets && /^\s*-\s+/.test(line)) {
        return line;
      }
      return line.replace(/^(\s*)([=+-])/, '$1\\$2');
    })
    .join('\n');
}

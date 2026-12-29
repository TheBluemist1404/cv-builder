export type RichTextLeaf = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};

export type RichTextParagraph = {
  type: 'paragraph';
  children: RichTextLeaf[];
};

export const RICH_TEXT_PREFIX = '<!--rt-->';

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
};

const HTML_UNESCAPE_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
};

function escapeHtmlText(text: string): string {
  return text.replace(/[&<>]/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

function unescapeHtmlText(text: string): string {
  return text.replace(/&(?:amp|lt|gt);/g, (entity) => HTML_UNESCAPE_MAP[entity]);
}

function hasAnyFormatting(nodes: RichTextParagraph[]): boolean {
  return nodes.some((paragraph) =>
    paragraph.children.some(
      (leaf) =>
        Boolean(leaf.text) &&
        Boolean(leaf.bold || leaf.italic || leaf.underline),
    ),
  );
}

function sameMarks(a: RichTextLeaf, b: RichTextLeaf): boolean {
  return (
    Boolean(a.bold) === Boolean(b.bold) &&
    Boolean(a.italic) === Boolean(b.italic) &&
    Boolean(a.underline) === Boolean(b.underline)
  );
}

function normalizeLeaf(leaf: RichTextLeaf): RichTextLeaf {
  const normalized: RichTextLeaf = { text: leaf.text ?? '' };
  if (leaf.bold) normalized.bold = true;
  if (leaf.italic) normalized.italic = true;
  if (leaf.underline) normalized.underline = true;
  return normalized;
}

/**
 * Serializes Slate paragraphs cleanly.
 * Unformatted content remains plain text unless it begins with the rich-text sentinel.
 */
export function serializeRichText(nodes: RichTextParagraph[]): string {
  const safeNodes =
    nodes.length > 0
      ? nodes
      : [{ type: 'paragraph' as const, children: [{ text: '' }] }];

  const plainText = safeNodes
    .map((paragraph) => paragraph.children.map((leaf) => leaf.text).join(''))
    .join('\n');

  if (!hasAnyFormatting(safeNodes) && !plainText.startsWith(RICH_TEXT_PREFIX)) {
    return plainText;
  }

  const encodedParagraphs = safeNodes.map((paragraph) =>
    paragraph.children
      .map((leaf) => {
        if (!leaf.text) return '';
        let out = escapeHtmlText(leaf.text);
        if (leaf.underline) out = `<u>${out}</u>`;
        if (leaf.italic) out = `<i>${out}</i>`;
        if (leaf.bold) out = `<b>${out}</b>`;
        return out;
      })
      .join(''),
  );

  return `${RICH_TEXT_PREFIX}${encodedParagraphs.join('\n')}`;
}

/**
 * Deserializes either legacy plain text or `<!--rt-->` encoded rich text into Slate paragraphs.
 */
export function deserializeRichText(
  raw: string | null | undefined,
): RichTextParagraph[] {
  if (!raw) {
    return [{ type: 'paragraph', children: [{ text: '' }] }];
  }

  if (!raw.startsWith(RICH_TEXT_PREFIX)) {
    return raw.split(/\r?\n/).map((line) => ({
      type: 'paragraph',
      children: [{ text: line }],
    }));
  }

  const body = raw.slice(RICH_TEXT_PREFIX.length);
  const tagPattern = /<(\/?)(b|i|u)>/gi;

  return body.split(/\r?\n/).map((line) => {
    const marks = { bold: 0, italic: 0, underline: 0 };
    const leaves: RichTextLeaf[] = [];
    let lastIndex = 0;

    const pushSegment = (segment: string) => {
      if (!segment) return;
      const decoded = unescapeHtmlText(segment);
      if (!decoded) return;
      const nextLeaf = normalizeLeaf({
        text: decoded,
        bold: marks.bold > 0,
        italic: marks.italic > 0,
        underline: marks.underline > 0,
      });

      const prev = leaves[leaves.length - 1];
      if (prev && sameMarks(prev, nextLeaf)) {
        prev.text += nextLeaf.text;
      } else {
        leaves.push(nextLeaf);
      }
    };

    for (const match of line.matchAll(tagPattern)) {
      const matchIndex = match.index ?? 0;
      if (matchIndex > lastIndex) {
        pushSegment(line.slice(lastIndex, matchIndex));
      }

      const isClosing = match[1] === '/';
      const tag = match[2].toLowerCase();
      const delta = isClosing ? -1 : 1;

      if (tag === 'b') marks.bold = Math.max(0, marks.bold + delta);
      else if (tag === 'i') marks.italic = Math.max(0, marks.italic + delta);
      else if (tag === 'u')
        marks.underline = Math.max(0, marks.underline + delta);

      lastIndex = matchIndex + match[0].length;
    }

    if (lastIndex < line.length) {
      pushSegment(line.slice(lastIndex));
    }

    return {
      type: 'paragraph',
      children: leaves.length > 0 ? leaves : [{ text: '' }],
    };
  });
}

function escapeTypstInline(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\\/g, '\\\\')
    .replace(/([#$@<>\[\]*_`~\/])/g, '\\$1');
}

function wrapTypstMarks(escapedText: string, leaf: RichTextLeaf): string {
  if (!escapedText) return '';
  let out = escapedText;
  if (leaf.underline) out = `#underline[${out}]`;
  if (leaf.italic) out = `#emph[${out}]`;
  if (leaf.bold) out = `#strong[${out}]`;
  return out;
}

function sliceLeavesFromOffset(
  leaves: RichTextLeaf[],
  startOffset: number,
): RichTextLeaf[] {
  let cursor = 0;
  const sliced: RichTextLeaf[] = [];

  for (const leaf of leaves) {
    const end = cursor + leaf.text.length;
    if (end > startOffset) {
      const from = Math.max(0, startOffset - cursor);
      const text = leaf.text.slice(from);
      if (text) {
        sliced.push({ ...leaf, text });
      }
    }
    cursor = end;
  }

  return sliced;
}

/**
 * Converts stored plain/rich text into Typst content with `#strong`, `#emph`, `#underline`
 * and safely escaped Typst control characters.
 */
export function richTextToTypst(
  raw: string | null | undefined,
  options: { allowBullets?: boolean } = {},
): string {
  if (!raw) return '';

  const { allowBullets = false } = options;
  const paragraphs = deserializeRichText(raw);

  return paragraphs
    .map((paragraph) => {
      const fullLine = paragraph.children.map((leaf) => leaf.text).join('');
      if (!fullLine) return '';

      if (allowBullets) {
        const bulletMatch = /^(\s*-\s+)(.*)$/.exec(fullLine);
        if (bulletMatch) {
          const restLeaves = sliceLeavesFromOffset(
            paragraph.children,
            bulletMatch[1].length,
          );
          const renderedRest = restLeaves
            .map((leaf) =>
              wrapTypstMarks(escapeTypstInline(leaf.text), leaf),
            )
            .join('');
          return `${bulletMatch[1]}${renderedRest}`;
        }
      }

      const lineLeadMatch = /^(\s*)([=+-])/.exec(fullLine);
      if (!lineLeadMatch) {
        return paragraph.children
          .map((leaf) => wrapTypstMarks(escapeTypstInline(leaf.text), leaf))
          .join('');
      }

      const leadEscOffset = lineLeadMatch[1].length;
      let cursor = 0;
      return paragraph.children
        .map((leaf) => {
          const leafStart = cursor;
          const leafEnd = cursor + leaf.text.length;
          cursor = leafEnd;

          if (leadEscOffset >= leafStart && leadEscOffset < leafEnd) {
            const localIdx = leadEscOffset - leafStart;
            const before = escapeTypstInline(leaf.text.slice(0, localIdx));
            const leadChar = `\\${leaf.text[localIdx]}`;
            const after = escapeTypstInline(leaf.text.slice(localIdx + 1));
            return wrapTypstMarks(`${before}${leadChar}${after}`, leaf);
          }

          return wrapTypstMarks(escapeTypstInline(leaf.text), leaf);
        })
        .join('');
    })
    .join('\n');
}

/**
 * Extracts newline-preserved plain text from legacy or `<!--rt-->`-encoded rich text.
 */
export function richTextToPlainLines(raw: string | null | undefined): string {
  if (!raw) return '';
  return deserializeRichText(raw)
    .map((paragraph) => paragraph.children.map((leaf) => leaf.text).join(''))
    .join('\n');
}

/**
 * Extracts normalized plain text from legacy or `<!--rt-->`-encoded rich text for summaries and card headers.
 */
export function stripRichText(raw: string | null | undefined): string {
  if (!raw) return '';
  return deserializeRichText(raw)
    .map((paragraph) => paragraph.children.map((leaf) => leaf.text).join(''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  deserializeRichText,
  RICH_TEXT_PREFIX,
  richTextToPlainLines,
  richTextToTypst,
  serializeRichText,
  stripRichText,
} from '../src/cv/editor/document/utils/rich-text.ts';

test('serializeRichText keeps unformatted text plain and deserializes cleanly', () => {
  const nodes = [
    { type: 'paragraph', children: [{ text: 'Line 1 <CS> & C#' }] },
    { type: 'paragraph', children: [{ text: '- Bullet item' }] },
  ];

  const serialized = serializeRichText(nodes);
  assert.equal(serialized, 'Line 1 <CS> & C#\n- Bullet item');
  assert.equal(serialized.startsWith(RICH_TEXT_PREFIX), false);

  assert.deepEqual(deserializeRichText(serialized), nodes);
});

test('serializeRichText and deserializeRichText round-trip Bold, Italic, Underline, and literal HTML chars', () => {
  const nodes = [
    {
      type: 'paragraph',
      children: [
        { text: 'Lead ' },
        { text: 'C# & <TS>', bold: true },
        { text: ' ' },
        { text: 'Core', bold: true, italic: true, underline: true },
      ],
    },
    {
      type: 'paragraph',
      children: [{ text: 'Underlined note', underline: true }],
    },
  ];

  const serialized = serializeRichText(nodes);
  assert.ok(serialized.startsWith(RICH_TEXT_PREFIX));
  assert.deepEqual(deserializeRichText(serialized), nodes);
});

test('richTextToTypst emits Typst formatting with escaped specials and preserved bullets', () => {
  const raw = serializeRichText([
    {
      type: 'paragraph',
      children: [
        { text: '- ', bold: true },
        { text: 'Built C#/$120k API', bold: true },
        { text: ' // ' },
        { text: 'Node_js', italic: true, underline: true },
      ],
    },
    {
      type: 'paragraph',
      children: [{ text: '= Heading @1', bold: true }],
    },
  ]);

  const typst = richTextToTypst(raw, { allowBullets: true });
  assert.deepEqual(typst.split('\n'), [
    '- #strong[Built C\\#\\/\\$120k API] \\/\\/ #emph[#underline[Node\\_js]]',
    '#strong[\\= Heading \\@1]',
  ]);
});

test('stripRichText returns normalized plain text for plain and rich inputs', () => {
  const rich = serializeRichText([
    {
      type: 'paragraph',
      children: [
        { text: 'Frontend', bold: true },
        { text: ' & Systems' },
      ],
    },
    {
      type: 'paragraph',
      children: [{ text: '   TypeScript  ' }],
    },
  ]);

  assert.equal(stripRichText(rich), 'Frontend & Systems TypeScript');
  assert.equal(stripRichText('Plain   text'), 'Plain text');
  assert.equal(stripRichText(''), '');
  assert.equal(stripRichText(null), '');
});

test('richTextToPlainLines preserves newlines and bullet structure while stripping rich marks', () => {
  const richBullets = serializeRichText([
    {
      type: 'paragraph',
      children: [
        { text: '- Built ' },
        { text: 'distributed API', bold: true },
        { text: ' in ' },
        { text: 'Go', italic: true },
      ],
    },
    {
      type: 'paragraph',
      children: [
        { text: '- Reduced latency by ' },
        { text: '42%', underline: true },
      ],
    },
  ]);

  assert.equal(
    richTextToPlainLines(richBullets),
    '- Built distributed API in Go\n- Reduced latency by 42%',
  );
  assert.equal(richTextToPlainLines('Line one\nLine two'), 'Line one\nLine two');
  assert.equal(richTextToPlainLines(''), '');
  assert.equal(richTextToPlainLines(null), '');
});

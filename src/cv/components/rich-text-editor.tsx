import { useCallback, useEffect, useMemo, useRef } from 'react';
import { createEditor, Descendant, Editor } from 'slate';
import { withHistory } from 'slate-history';
import {
  Editable,
  type RenderLeafProps,
  type RenderPlaceholderProps,
  Slate,
  useSlate,
  withReact,
} from 'slate-react';

import {
  deserializeRichText,
  RichTextParagraph,
  serializeRichText,
} from '../editor/document/utils/rich-text';

type FormatMark = 'bold' | 'italic' | 'underline';

const CustomEditor = {
  isFormatMarkActive(editor: Editor, format: FormatMark) {
    const marks = Editor.marks(editor) as Partial<Record<FormatMark, boolean>> | null;
    return marks ? marks[format] === true : false;
  },

  toggleFormatMark(editor: Editor, format: FormatMark) {
    const isActive = CustomEditor.isFormatMarkActive(editor, format);
    if (isActive) {
      Editor.removeMark(editor, format);
    } else {
      Editor.addMark(editor, format, true);
    }
  },
};

function Leaf({ attributes, children, leaf }: RenderLeafProps) {
  const styledLeaf = leaf as {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
  };
  let content = children;
  if (styledLeaf.bold) {
    content = <strong>{content}</strong>;
  }
  if (styledLeaf.italic) {
    content = <em>{content}</em>;
  }
  if (styledLeaf.underline) {
    content = <u>{content}</u>;
  }
  return <span {...attributes}>{content}</span>;
}

const FORMAT_LABELS: Record<FormatMark, string> = {
  bold: 'Bold',
  italic: 'Italic',
  underline: 'Underline',
};

function FormatButton({ format }: { format: FormatMark }) {
  const editor = useSlate();
  const isActive = CustomEditor.isFormatMarkActive(editor, format);

  const glyph =
    format === 'bold' ? (
      <span className="font-bold">B</span>
    ) : format === 'italic' ? (
      <span className="font-serif italic">I</span>
    ) : (
      <span className="underline">U</span>
    );

  return (
    <button
      type="button"
      aria-label={FORMAT_LABELS[format]}
      aria-pressed={isActive}
      onMouseDown={(event) => {
        event.preventDefault();
        CustomEditor.toggleFormatMark(editor, format);
      }}
      className={`inline-flex h-[30px] w-[32px] items-center justify-center rounded-[5px] text-sm transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
        isActive
          ? 'bg-primary-white text-primary'
          : 'text-tertiary hover:bg-ground hover:text-primary'
      }`}
    >
      {glyph}
    </button>
  );
}

interface RichTextEditorProps {
  initialValue: string;
  updateFn: (content: string) => void;
  placeholder?: string;
}

export default function RichTextEditor({
  initialValue,
  updateFn,
  placeholder = 'Write details…',
}: RichTextEditorProps) {
  const editor = useMemo(() => withHistory(withReact(createEditor())), []);
  const lastSerializedRef = useRef<string>(initialValue ?? '');

  const parsedInitialValue = useMemo<Descendant[]>(
    () => deserializeRichText(initialValue),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    const incoming = initialValue ?? '';
    if (incoming === lastSerializedRef.current) return;

    lastSerializedRef.current = incoming;
    editor.children = deserializeRichText(incoming);
    editor.selection = null;
    editor.onChange();
  }, [editor, initialValue]);

  const renderLeaf = useCallback(
    (props: RenderLeafProps) => <Leaf {...props} />,
    [],
  );

  const renderPlaceholder = useCallback(
    ({ attributes, children }: RenderPlaceholderProps) => (
      <span
        {...attributes}
        style={{ ...attributes.style, opacity: 1 }}
        className="pointer-events-none select-none text-placeholder"
      >
        {children}
      </span>
    ),
    [],
  );

  const handleChange = useCallback(
    (value: Descendant[]) => {
      const hasAstChange = editor.operations.some(
        (operation) => operation.type !== 'set_selection',
      );
      if (!hasAstChange) return;

      const serialized = serializeRichText(value as RichTextParagraph[]);
      if (serialized === lastSerializedRef.current) return;

      lastSerializedRef.current = serialized;
      updateFn(serialized);
    },
    [editor.operations, updateFn],
  );

  return (
    <div className="overflow-hidden rounded-md border border-line-strong bg-white transition-colors duration-150 ease-out focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary-lighter/45">
      <Slate
        editor={editor}
        initialValue={parsedInitialValue}
        onChange={handleChange}
      >
        <div
          role="toolbar"
          aria-label="Text formatting"
          className="flex gap-0.5 border-b border-line p-1"
        >
          <FormatButton format="bold" />
          <FormatButton format="italic" />
          <FormatButton format="underline" />
        </div>
        <Editable
          renderLeaf={renderLeaf}
          renderPlaceholder={renderPlaceholder}
          placeholder={placeholder}
          onKeyDown={(event) => {
            if (!event.ctrlKey && !event.metaKey) return;
            const key = event.key.toLowerCase();
            if (key === 'b') {
              event.preventDefault();
              CustomEditor.toggleFormatMark(editor, 'bold');
            } else if (key === 'i') {
              event.preventDefault();
              CustomEditor.toggleFormatMark(editor, 'italic');
            } else if (key === 'u') {
              event.preventDefault();
              CustomEditor.toggleFormatMark(editor, 'underline');
            }
          }}
          className="min-h-[76px] px-3 py-2.5 text-[15px] leading-relaxed text-default-text focus:outline-none"
        />
      </Slate>
    </div>
  );
}

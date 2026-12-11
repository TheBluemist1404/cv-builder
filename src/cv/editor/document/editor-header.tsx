import { Link } from '@tanstack/react-router';
import { ChevronLeft, Download, FileText, Share } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import Button from '../../components/button';
import EditCvDetailsDialog from '../../components/edit-cv-details-dialog';
import ShareDialog from '../../components/share-dialog';
import { useCvEditorStore } from '../cv-editor-store';

interface EditorHeaderProps {
  pdfUrl: string;
  onRetrySave?: () => void;
}

export function sanitizeCvTitle(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ');
}

export default function EditorHeader({
  pdfUrl,
  onRetrySave,
}: EditorHeaderProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const detailsTriggerRef = useRef<HTMLButtonElement>(null);
  const shareTriggerRef = useRef<HTMLButtonElement>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const title = useCvEditorStore((state) => state.cv?.title);
  const description = useCvEditorStore((state) => state.cv?.description);
  const shareToken = useCvEditorStore((state) => state.cv?.shareToken);
  const isHydrated = useCvEditorStore((state) => state.isHydrated);
  const saveStatus = useCvEditorStore((state) => state.saveStatus);
  const saveError = useCvEditorStore((state) => state.saveError);
  const lastSavedAt = useCvEditorStore((state) => state.lastSavedAt);
  const updateCvField = useCvEditorStore((state) => state.updateCvField);

  useEffect(() => {
    const normalized = sanitizeCvTitle(title ?? '');
    if (
      contentRef.current &&
      document.activeElement !== contentRef.current &&
      contentRef.current.textContent !== normalized
    ) {
      contentRef.current.textContent = normalized;
    }
  }, [title]);

  const handleInput = () => {
    if (!contentRef.current || !isHydrated) return;
    const raw = contentRef.current.textContent ?? '';
    const cleaned = sanitizeCvTitle(raw);
    if (raw !== cleaned) {
      contentRef.current.textContent = cleaned;
    }
    updateCvField('title', cleaned);
  };

  const handleBlur = () => {
    if (!contentRef.current || !isHydrated) return;
    const trimmed = sanitizeCvTitle(contentRef.current.textContent ?? '').trim();
    if (contentRef.current.textContent !== trimmed) {
      contentRef.current.textContent = trimmed;
    }
    if ((title ?? '') !== trimmed) {
      updateCvField('title', trimmed);
    }
  };

  const downloadFilename = `${sanitizeCvTitle(title ?? '').trim() || 'cv'}.pdf`;

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-white px-5">
      <Link
        to="/my-cvs"
        aria-label="Back to My CVs"
        className="inline-flex size-9 shrink-0 items-center justify-center gap-1 rounded-md text-sm font-medium text-tertiary transition-colors duration-150 ease-out hover:bg-primary-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:w-auto lg:px-2"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        <span className="hidden lg:inline">My CVs</span>
      </Link>

      <span
        className="hidden shrink-0 select-none text-sm text-tertiary lg:inline"
        aria-hidden="true"
      >
        /
      </span>

      <div className="flex min-w-0 flex-1 items-center gap-1 lg:max-w-[460px]">
        <div
          ref={contentRef}
          contentEditable={isHydrated}
          suppressContentEditableWarning
          role="textbox"
          aria-label="CV title"
          aria-multiline="false"
          data-placeholder="Untitled"
          onInput={handleInput}
          onBlur={handleBlur}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          onPaste={(event) => {
            event.preventDefault();
            const pasted = sanitizeCvTitle(
              event.clipboardData.getData('text/plain'),
            );
            const selection = window.getSelection();
            if (!selection || selection.rangeCount === 0) return;
            const range = selection.getRangeAt(0);
            range.deleteContents();
            range.insertNode(document.createTextNode(pasted));
            range.collapse(false);
            handleInput();
          }}
          className="h-[38px] min-w-0 flex-1 overflow-hidden whitespace-nowrap text-ellipsis rounded-md border border-transparent px-2 text-lg font-semibold leading-[36px] text-primary transition-colors duration-150 ease-out hover:border-line focus:border-primary focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45"
        />
        <button
          ref={detailsTriggerRef}
          type="button"
          disabled={!isHydrated}
          aria-label="Edit CV description"
          title={
            description?.trim()
              ? `Description: ${description.trim()}`
              : 'Add a CV description'
          }
          onClick={() => setDetailsOpen(true)}
          className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-md text-tertiary transition-colors duration-150 ease-out hover:bg-primary-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <FileText className="size-4" aria-hidden="true" />
          {description?.trim() && (
            <span
              className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary"
              aria-hidden="true"
            />
          )}
        </button>
      </div>

      <EditCvDetailsDialog
        open={detailsOpen}
        initialTitle={title ?? ''}
        initialDescription={description ?? ''}
        returnFocusTo={detailsTriggerRef}
        onClose={() => setDetailsOpen(false)}
        onSave={(values) => {
          updateCvField('title', values.title);
          updateCvField('description', values.description);
          setDetailsOpen(false);
        }}
      />

      {saveStatus === 'error' ? (
        <div
          role="alert"
          title={saveError ?? 'Unable to save changes'}
          className="inline-flex h-7 flex-none items-center gap-1.5 rounded-md border border-red/35 bg-red/10 px-2.5 font-mono text-xs text-default-text"
        >
          <span className="size-2 shrink-0 rounded-full bg-red" aria-hidden="true" />
          <span>Save failed</span>
          {onRetrySave && (
            <button
              type="button"
              onClick={onRetrySave}
              className="ml-1 font-sans text-xs font-semibold text-primary underline underline-offset-2 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Retry
            </button>
          )}
        </div>
      ) : (
        <div
          role="status"
          aria-live="polite"
          className="inline-flex h-7 min-w-[118px] flex-none items-center justify-center gap-1.5 rounded-md border border-line bg-white px-2.5 font-mono text-xs text-tertiary"
        >
          {saveStatus === 'saving' ? (
            <>
              <span
                className="size-2 shrink-0 animate-pulse rounded-full bg-primary-light"
                aria-hidden="true"
              />
              <span>Saving...</span>
            </>
          ) : saveStatus === 'dirty' ? (
            <>
              <span
                className="size-2 shrink-0 rounded-full bg-primary-light"
                aria-hidden="true"
              />
              <span>Unsaved changes</span>
            </>
          ) : saveStatus === 'saved' && lastSavedAt ? (
            <>
              <span
                className="size-2 shrink-0 rounded-full bg-green"
                aria-hidden="true"
              />
              <span>Saved · {lastSavedAt}</span>
            </>
          ) : (
            <>
              <span
                className="size-2 shrink-0 rounded-full bg-line-strong"
                aria-hidden="true"
              />
              <span>Up to date</span>
            </>
          )}
        </div>
      )}

      <div className="ml-auto flex flex-none items-center gap-2">
        <button
          ref={shareTriggerRef}
          type="button"
          disabled={!isHydrated}
          aria-label="Share CV"
          title={shareToken ? 'Manage active share link' : 'Share CV'}
          onClick={() => setShareOpen(true)}
          className="relative inline-flex size-9 items-center justify-center gap-1.5 rounded-md border border-transparent text-sm font-medium text-primary transition-colors duration-150 ease-out hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 lg:w-auto lg:px-3"
        >
          <Share className="size-4" aria-hidden="true" />
          <span className="hidden lg:inline">Share</span>
          {shareToken && (
            <span
              className="size-2 rounded-full bg-green"
              aria-label="Share link active"
            />
          )}
        </button>

        <ShareDialog
          open={shareOpen}
          returnFocusTo={shareTriggerRef}
          onClose={() => setShareOpen(false)}
        />

        <Button
          variant="primary"
          size="sm"
          href={pdfUrl || undefined}
          download={downloadFilename}
          isDisabled={!pdfUrl}
          ariaLabel="Export PDF"
        >
          <Download className="size-4" aria-hidden="true" />
          <span>Export PDF</span>
        </Button>
      </div>
    </header>
  );
}

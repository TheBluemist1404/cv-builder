import previewImage from '/images/cv-builder/landing-page/preview.png';

import { Link } from '@tanstack/react-router';
import {
  CopyPlus,
  EllipsisVertical,
  FileDown,
  Loader2,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';

import { ConfirmDialog } from '@/ui';
import { useGetCvThumbnail } from '@/hooks/cv-builder';

import EditCvDetailsDialog from './edit-cv-details-dialog';

interface MyCVProps {
  id: string;
  thumbnailKey?: string;
  title?: string;
  description?: string;
  updatedAt?: string;
  handleDownloadCv: () => Promise<void> | void;
  handleDuplicateCv: () => Promise<void> | void;
  handleDeleteCv: () => Promise<void> | void;
  handleUpdateDetails: (values: {
    title: string;
    description: string;
  }) => Promise<void>;
}

interface MoreProps {
  rawTitle: string;
  cvTitle: string;
  description: string;
  handleDownloadCv: () => Promise<void> | void;
  handleDuplicateCv: () => Promise<void> | void;
  handleDeleteCv: () => Promise<void> | void;
  handleUpdateDetails: (values: {
    title: string;
    description: string;
  }) => Promise<void>;
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Edited recently';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return 'Edited recently';

  const diffMs = Math.max(0, Date.now() - parsed);
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Edited just now';
  if (diffMin < 60) return `Edited ${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return `Edited ${diffHr}h ago`;
  }

  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) {
    return `Edited ${diffDay}d ago`;
  }

  return `Edited ${new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })}`;
}

function More({
  rawTitle,
  cvTitle,
  description,
  handleDownloadCv,
  handleDuplicateCv,
  handleDeleteCv,
  handleUpdateDetails,
}: MoreProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  async function handleDownloadClick(event: ReactMouseEvent) {
    event.stopPropagation();
    setIsDownloading(true);
    try {
      await handleDownloadCv();
      setIsOpen(false);
    } finally {
      setIsDownloading(false);
    }
  }

  async function handleDuplicateClick(event: ReactMouseEvent) {
    event.stopPropagation();
    setIsDuplicating(true);
    try {
      await handleDuplicateCv();
      setIsOpen(false);
    } catch {
      // Caller handles error toast
    } finally {
      setIsDuplicating(false);
    }
  }

  function handleOpenEditDetails(event: ReactMouseEvent) {
    event.stopPropagation();
    setIsOpen(false);
    setEditOpen(true);
  }

  async function handleSaveDetails(values: {
    title: string;
    description: string;
  }) {
    setIsSavingDetails(true);
    try {
      await handleUpdateDetails(values);
      setEditOpen(false);
    } finally {
      setIsSavingDetails(false);
    }
  }

  function handleDeleteCvWithConfirmDialog(event: ReactMouseEvent) {
    event.stopPropagation();
    setIsOpen(false);
    setConfirmOpen(true);
  }

  async function handleConfirmDelete() {
    setIsDeleting(true);
    try {
      await handleDeleteCv();
      setConfirmOpen(false);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div ref={menuRef} className="relative z-10 shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label="CV options"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={(event) => {
          event.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className="inline-flex size-9 items-center justify-center rounded-md text-tertiary transition-colors duration-150 ease-out hover:bg-primary-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <EllipsisVertical className="size-4" aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-1 min-w-[184px] rounded-[10px] border border-line bg-white p-1.5 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleOpenEditDetails}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-default-text transition-colors duration-150 ease-out hover:bg-primary-white"
          >
            <Pencil className="size-4 text-primary-light" aria-hidden="true" />
            <span>Edit details</span>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={isDuplicating}
            onClick={handleDuplicateClick}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-default-text transition-colors duration-150 ease-out hover:bg-primary-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDuplicating ? (
              <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
            ) : (
              <CopyPlus className="size-4 text-primary-light" aria-hidden="true" />
            )}
            <span>{isDuplicating ? 'Duplicating…' : 'Duplicate'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={isDownloading}
            onClick={handleDownloadClick}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-default-text transition-colors duration-150 ease-out hover:bg-primary-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDownloading ? (
              <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
            ) : (
              <FileDown className="size-4 text-primary-light" aria-hidden="true" />
            )}
            <span>{isDownloading ? 'Exporting…' : 'Export PDF'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handleDeleteCvWithConfirmDialog}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-default-text transition-colors duration-150 ease-out hover:bg-red/10 hover:text-red"
          >
            <Trash2 className="size-4 text-red" aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>
      )}

      <EditCvDetailsDialog
        open={editOpen}
        initialTitle={rawTitle}
        initialDescription={description}
        isPending={isSavingDetails}
        returnFocusTo={triggerRef}
        onClose={() => setEditOpen(false)}
        onSave={handleSaveDetails}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Delete CV?"
        description={`Permanently delete "${cvTitle}". This can't be undone.`}
        confirmLabel="Delete CV"
        danger
        isPending={isDeleting}
        returnFocusTo={triggerRef}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export default function MyCV({
  id,
  thumbnailKey,
  title,
  description,
  updatedAt,
  handleDownloadCv,
  handleDuplicateCv,
  handleDeleteCv,
  handleUpdateDetails,
}: MyCVProps) {
  const { data: thumbnailUrl } = useGetCvThumbnail(id, thumbnailKey);
  const displayTitle = title?.trim() || 'Untitled';
  const cleanDescription = description?.trim() || '';

  return (
    <article className="relative flex flex-col gap-2.5 rounded-lg border border-line bg-white p-2.5 transition-colors duration-150 ease-out focus-within:border-primary focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 hover:border-primary">
      <div className="aspect-[210/297] max-h-[260px] w-full overflow-hidden rounded-[3px] bg-white ring-1 ring-paper-ring">
        {!thumbnailKey ? (
          <div className="flex h-full w-full flex-col justify-between bg-ground p-4">
            <div className="space-y-2 pt-2">
              <div className="h-2 w-1/2 rounded-full bg-line" />
              <div className="h-1.5 w-full rounded-full bg-line" />
              <div className="h-1.5 w-5/6 rounded-full bg-line" />
              <div className="h-1.5 w-2/3 rounded-full bg-line" />
            </div>
            <span className="self-center font-mono text-xs text-tertiary">
              Empty CV
            </span>
          </div>
        ) : (
          <img
            src={thumbnailUrl || previewImage}
            alt={`${displayTitle} preview`}
            onError={(event) => {
              if (event.currentTarget.src !== previewImage) {
                event.currentTarget.src = previewImage;
              }
            }}
            className="h-full w-full object-cover object-top"
          />
        )}
      </div>

      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="truncate text-base font-semibold text-primary">
            <Link
              to="/editor/$cv-id"
              params={{ 'cv-id': id }}
              className="focus-visible:outline-none after:absolute after:inset-0"
            >
              {displayTitle}
            </Link>
          </h3>

          <p className="truncate font-mono text-xs text-tertiary">
            {formatRelativeTime(updatedAt)}
          </p>

          <p
            className={`min-w-0 truncate text-[13px] text-tertiary ${
              cleanDescription ? '' : 'italic'
            }`}
          >
            {cleanDescription || 'No description'}
          </p>
        </div>

        <More
          rawTitle={title ?? ''}
          cvTitle={displayTitle}
          description={description ?? ''}
          handleDownloadCv={handleDownloadCv}
          handleDuplicateCv={handleDuplicateCv}
          handleDeleteCv={handleDeleteCv}
          handleUpdateDetails={handleUpdateDetails}
        />
      </div>
    </article>
  );
}

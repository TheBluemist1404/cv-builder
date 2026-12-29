import { History, Loader2, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type RefObject,
} from 'react';
import { toast } from 'react-toastify';

import {
  useCreateCvVersion,
  useDeleteCvVersion,
  useGetCvVersions,
  useRestoreCvVersion,
} from '@/hooks/cv-builder';
import type { CvVersionSource, CvVersionType } from '@/types/cv-builder';
import { ConfirmDialog, ModalDialog, Spinner } from '@/ui';

import { useCvEditorStore } from '../cv-editor-store';
import { buildVersionDiffSections } from './version-diff';

export interface VersionHistoryDialogProps {
  open: boolean;
  cvId: string;
  returnFocusTo?: RefObject<HTMLElement | null>;
  onFlushSave?: () => Promise<void> | void;
  onClose: () => void;
}

const SOURCE_META: Record<
  CvVersionSource,
  { label: string; badgeClass: string }
> = {
  manual: {
    label: 'Checkpoint',
    badgeClass: 'border-primary/25 bg-primary-white text-primary',
  },
  'ai-before-apply': {
    label: 'Before AI edit',
    badgeClass: 'border-line bg-ground text-primary',
  },
  'restore-backup': {
    label: 'Before restore',
    badgeClass: 'border-line bg-ground text-tertiary',
  },
  auto: {
    label: 'Auto-save',
    badgeClass: 'border-line bg-white text-tertiary',
  },
};

function formatShortTimestamp(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(parsed));
}

function formatFullTimestamp(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(parsed));
}

export default function VersionHistoryDialog({
  open,
  cvId,
  returnFocusTo,
  onFlushSave,
  onClose,
}: VersionHistoryDialogProps) {
  const cv = useCvEditorStore((state) => state.cv);
  const isDirty = useCvEditorStore((state) => state.isDirty);
  const replaceCv = useCvEditorStore((state) => state.replaceCv);

  const [label, setLabel] = useState('');
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    null,
  );
  const [restoreTarget, setRestoreTarget] = useState<CvVersionType | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<CvVersionType | null>(null);

  const {
    data: versions = [],
    isPending,
    isError,
    refetch,
  } = useGetCvVersions(cvId, open);
  const createVersionMutation = useCreateCvVersion();
  const restoreVersionMutation = useRestoreCvVersion();
  const deleteVersionMutation = useDeleteCvVersion();

  useEffect(() => {
    if (!open) {
      setRestoreTarget(null);
      setDeleteTarget(null);
      return;
    }
    setLabel('');
  }, [open]);

  useEffect(() => {
    if (versions.length === 0) {
      setSelectedVersionId(null);
      return;
    }
    if (!selectedVersionId || !versions.some((v) => v.id === selectedVersionId)) {
      setSelectedVersionId(versions[0].id);
    }
  }, [selectedVersionId, versions]);

  const selectedVersion = useMemo(
    () =>
      versions.find((v) => v.id === selectedVersionId) ?? versions[0] ?? null,
    [selectedVersionId, versions],
  );

  const diffSections = useMemo(() => {
    if (!selectedVersion || !cv) return [];
    return buildVersionDiffSections(selectedVersion.snapshot, cv);
  }, [cv, selectedVersion]);

  const isActionPending =
    createVersionMutation.isPending ||
    restoreVersionMutation.isPending ||
    deleteVersionMutation.isPending;

  async function handleSaveCheckpoint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cvId || isActionPending) return;

    try {
      if (isDirty && onFlushSave) {
        await onFlushSave();
      }
      const created = await createVersionMutation.mutateAsync({
        cvId,
        label: label.trim() || undefined,
        source: 'manual',
      });
      setLabel('');
      setSelectedVersionId(created.id);
      toast.success('Saved version checkpoint');
    } catch {
      toast.error('Failed to save version checkpoint. Please try again.');
    }
  }

  async function handleConfirmRestore() {
    if (!cvId || !restoreTarget) return;
    try {
      const restoredCv = await restoreVersionMutation.mutateAsync({
        cvId,
        versionId: restoreTarget.id,
      });
      replaceCv(cvId, restoredCv);
      const restoredNumber = restoreTarget.versionNumber;
      setRestoreTarget(null);
      onClose();
      toast.success(`Restored v${restoredNumber} (current CV backed up)`);
    } catch {
      toast.error('Failed to restore version. Please try again.');
    }
  }

  async function handleConfirmDelete() {
    if (!cvId || !deleteTarget) return;
    try {
      await deleteVersionMutation.mutateAsync({
        cvId,
        versionId: deleteTarget.id,
      });
      setDeleteTarget(null);
      toast.success('Version deleted');
    } catch {
      toast.error('Failed to delete version. Please try again.');
    }
  }

  return (
    <>
      <ModalDialog
        open={open}
        onClose={onClose}
        title="Version history"
        description="Save checkpoints and restore earlier versions of this CV."
        size="2xl"
        disableClose={isActionPending}
        returnFocusTo={returnFocusTo}
      >
        <div className="space-y-4">
          {/* Top save bar */}
          <form
            onSubmit={(event) => void handleSaveCheckpoint(event)}
            className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-ground p-2.5"
          >
            <input
              type="text"
              maxLength={120}
              value={label}
              disabled={isActionPending}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Checkpoint label (optional), e.g. Before tailoring"
              aria-label="Checkpoint label"
              className="h-9 min-w-[200px] flex-1 rounded-md border border-line-strong bg-white px-3 text-sm text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45 disabled:bg-ground"
            />
            <button
              type="submit"
              disabled={!cvId || isActionPending}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-btn-disabled disabled:text-tertiary"
            >
              {createVersionMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              <span>Save version</span>
            </button>
          </form>

          {/* 2-column body */}
          {isPending ? (
            <div className="flex min-h-[260px] items-center justify-center rounded-lg border border-line bg-white">
              <Spinner size="lg" />
            </div>
          ) : isError ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center rounded-lg border border-line bg-white px-6 py-10 text-center">
              <p className="text-sm font-semibold text-primary">
                Unable to load version history
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="mt-3 inline-flex h-8 items-center rounded-md border border-line bg-white px-3 text-xs font-medium text-primary hover:border-primary"
              >
                Retry
              </button>
            </div>
          ) : versions.length === 0 ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center rounded-lg border border-dashed border-primary-lighter bg-ground px-6 py-10 text-center">
              <History
                className="size-6 text-primary-light"
                aria-hidden="true"
              />
              <p className="mt-2.5 max-w-md text-sm text-tertiary">
                No versions saved yet. Save a checkpoint or edit your CV to start recording history.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[268px_minmax(0,1fr)]">
              {/* Left column: Version list */}
              <div
                role="listbox"
                aria-label="Saved versions"
                className="max-h-[380px] space-y-1.5 overflow-y-auto pr-1"
              >
                {versions.map((version) => {
                  const isSelected = selectedVersion?.id === version.id;
                  const meta = SOURCE_META[version.source] ?? SOURCE_META.auto;
                  const displayLabel = version.label?.trim() || meta.label;

                  return (
                    <div
                      key={version.id}
                      className={`flex items-start gap-1 rounded-md border p-2 transition-colors duration-150 ease-out ${
                        isSelected
                          ? 'border-primary bg-primary-white ring-1 ring-primary'
                          : 'border-line bg-white hover:border-primary-light'
                      }`}
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => setSelectedVersionId(version.id)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-primary">
                            v{version.versionNumber}
                          </span>
                          <span
                            className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs font-medium text-default-text">
                          {displayLabel}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-tertiary">
                          {formatShortTimestamp(version.createdAt)}
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={isActionPending}
                        aria-label={`Delete v${version.versionNumber}`}
                        title={`Delete v${version.versionNumber}`}
                        onClick={() => setDeleteTarget(version)}
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded text-tertiary transition-colors duration-150 ease-out hover:bg-red/10 hover:text-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-45"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Right column: Diff & restore preview */}
              <div className="max-h-[380px] overflow-y-auto rounded-lg border border-line bg-white pr-1">
                {selectedVersion && (
                  <>
                    <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4 py-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-primary">
                            v{selectedVersion.versionNumber}
                          </span>
                          <span className="truncate text-sm font-semibold text-default-text">
                            {selectedVersion.label?.trim() ||
                              SOURCE_META[selectedVersion.source]?.label ||
                              'Version'}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-tertiary">
                          {formatFullTimestamp(selectedVersion.createdAt)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={
                          diffSections.length === 0 || isActionPending
                        }
                        onClick={() => setRestoreTarget(selectedVersion)}
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-btn-disabled disabled:text-tertiary"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        <span>Restore this version</span>
                      </button>
                    </div>

                    <div className="p-4">
                      {diffSections.length === 0 ? (
                        <div className="rounded-md border border-line bg-ground px-4 py-6 text-center text-sm text-tertiary">
                          This version matches your current CV.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <p className="font-mono text-xs text-tertiary">
                            Changes if you restore this version
                          </p>
                          {diffSections.map((section) => (
                            <div
                              key={section.id}
                              className="overflow-hidden rounded-md border border-line bg-white"
                            >
                              <div className="border-b border-line bg-ground px-3 py-1.5 text-xs font-semibold text-primary">
                                {section.title}
                              </div>
                              <div className="divide-y divide-line/40 font-mono text-xs leading-relaxed">
                                {section.diffLines.map((line, index) => {
                                  const rowClass =
                                    line.type === 'removed'
                                      ? 'bg-red/10 text-red'
                                      : line.type === 'added'
                                        ? 'bg-green/10 text-green'
                                        : 'text-default-text';
                                  const gutter =
                                    line.type === 'removed'
                                      ? '-'
                                      : line.type === 'added'
                                        ? '+'
                                        : ' ';

                                  return (
                                    <div
                                      key={`${section.id}-${index}-${line.type}`}
                                      className={`flex items-start gap-2 px-3 py-1 ${rowClass}`}
                                    >
                                      <span
                                        aria-hidden="true"
                                        className="w-3 shrink-0 select-none text-center font-semibold"
                                      >
                                        {gutter}
                                      </span>
                                      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                                        {line.text || '\u00A0'}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        title={
          restoreTarget
            ? `Restore v${restoreTarget.versionNumber}?`
            : 'Restore version?'
        }
        description={
          restoreTarget
            ? `Your current CV will be backed up automatically before restoring v${restoreTarget.versionNumber}.`
            : ''
        }
        confirmLabel="Restore version"
        isPending={restoreVersionMutation.isPending}
        onCancel={() => setRestoreTarget(null)}
        onConfirm={() => void handleConfirmRestore()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget
            ? `Delete v${deleteTarget.versionNumber}?`
            : 'Delete version?'
        }
        description={
          deleteTarget
            ? `Permanently delete v${deleteTarget.versionNumber}. This can't be undone.`
            : ''
        }
        confirmLabel="Delete version"
        danger
        isPending={deleteVersionMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </>
  );
}

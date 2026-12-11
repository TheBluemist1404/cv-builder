import { Check, Copy, ExternalLink, Link2, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { toast } from 'react-toastify';

import { useEnableCvShare, useRevokeCvShare } from '@/hooks/cv-builder';
import { ConfirmDialog, ModalDialog } from '@/ui';

import { useCvEditorStore } from '../editor/cv-editor-store';

interface ShareDialogProps {
  open: boolean;
  returnFocusTo?: RefObject<HTMLElement | null>;
  onClose: () => void;
}

export default function ShareDialog({
  open,
  returnFocusTo,
  onClose,
}: ShareDialogProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const createShareButtonRef = useRef<HTMLButtonElement>(null);
  const copyButtonRef = useRef<HTMLButtonElement>(null);
  const regenerateButtonRef = useRef<HTMLButtonElement>(null);
  const revokeButtonRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    'regenerate' | 'revoke' | null
  >(null);

  const cvId = useCvEditorStore((state) => state.cvId) ?? '';
  const shareToken = useCvEditorStore((state) => state.cv?.shareToken);
  const sharedAt = useCvEditorStore((state) => state.cv?.sharedAt);
  const syncCvServerFields = useCvEditorStore(
    (state) => state.syncCvServerFields,
  );

  const enableShareMutation = useEnableCvShare();
  const revokeShareMutation = useRevokeCvShare();

  const isBusy =
    enableShareMutation.isPending || revokeShareMutation.isPending;

  const shareUrl =
    shareToken && typeof window !== 'undefined'
      ? `${window.location.origin}/share/${encodeURIComponent(shareToken)}`
      : '';

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      setConfirmAction(null);
    }
  }, [open]);

  async function handleEnable(regenerate = false) {
    if (!cvId || isBusy) return;
    try {
      const result = await enableShareMutation.mutateAsync({
        cvId,
        regenerate,
      });
      syncCvServerFields({
        shareToken: result.shareToken,
        sharedAt: result.sharedAt,
      });
      setConfirmAction(null);
      requestAnimationFrame(() => {
        copyButtonRef.current?.focus();
      });
      toast.success(
        regenerate ? 'New share link generated' : 'Share link created',
      );
    } catch {
      toast.error('Failed to update share link. Please try again.');
    }
  }

  async function handleRevoke() {
    if (!cvId || isBusy) return;
    try {
      await revokeShareMutation.mutateAsync(cvId);
      syncCvServerFields({
        shareToken: undefined,
        sharedAt: undefined,
      });
      setConfirmAction(null);
      requestAnimationFrame(() => {
        createShareButtonRef.current?.focus();
      });
      toast.success('Share link revoked');
    } catch {
      toast.error('Failed to revoke share link. Please try again.');
    }
  }

  async function handleCopy() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      inputRef.current?.select();
      toast.info('Select and copy the link from the box.');
    }
  }

  const formattedDate =
    sharedAt && !Number.isNaN(Date.parse(sharedAt))
      ? new Date(sharedAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : null;

  return (
    <>
      <ModalDialog
        open={open}
        onClose={onClose}
        title="Share CV"
        description="Anyone with this link can preview your CV title, description, and thumbnail, and clone an editable copy into their own workspace. Your layout source and personal photo are never shared."
        size="md"
        disableClose={isBusy}
        initialFocusRef={shareToken ? copyButtonRef : createShareButtonRef}
        returnFocusTo={returnFocusTo}
      >
      {!shareToken ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-line bg-ground p-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-white text-primary">
              <Link2 className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 text-sm text-tertiary">
              <p className="font-medium text-default-text">
                Share link is off
              </p>
              <p className="mt-0.5 text-xs leading-relaxed">
                Create a link to let someone preview the card and clone their own copy, or test cloning yourself.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Close
            </button>
            <button
              ref={createShareButtonRef}
              type="button"
              disabled={isBusy || !cvId}
              onClick={() => void handleEnable(false)}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {enableShareMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Link2 className="size-4" aria-hidden="true" />
              )}
              <span>Create share link</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={inputId}
                className="text-[13px] font-semibold text-tertiary"
              >
                Share link
              </label>
              {formattedDate && (
                <span className="font-mono text-xs text-tertiary">
                  Active since {formattedDate}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                id={inputId}
                type="text"
                readOnly
                title={shareUrl}
                value={shareUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="h-10 min-w-0 flex-1 rounded-md border border-line-strong bg-ground px-3 font-mono text-xs text-default-text focus:border-primary focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45"
              />
              <button
                ref={copyButtonRef}
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                {copied ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  <Copy className="size-4" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied' : 'Copy link'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-xs font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span>Open preview</span>
              </a>

              <button
                ref={regenerateButtonRef}
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmAction('regenerate')}
                title="Invalidate the current link and create a new one"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-xs font-medium text-tertiary transition-colors duration-150 ease-out hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>New link</span>
              </button>
            </div>

            <button
              ref={revokeButtonRef}
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmAction('revoke')}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-xs font-medium text-red transition-colors duration-150 ease-out hover:border-red hover:bg-red/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {revokeShareMutation.isPending ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="size-3.5" aria-hidden="true" />
              )}
              <span>Revoke link</span>
            </button>
          </div>
        </div>
      )}
    </ModalDialog>

    <ConfirmDialog
      open={confirmAction !== null}
      title={
        confirmAction === 'regenerate'
          ? 'Generate a new share link?'
          : 'Revoke share link?'
      }
      description={
        confirmAction === 'regenerate'
          ? 'The current share link will stop working right away. Anyone opening the old link will no longer be able to view or clone this CV.'
          : 'Anyone with the current link will no longer be able to preview or clone this CV.'
      }
      confirmLabel={
        confirmAction === 'regenerate' ? 'Generate new link' : 'Revoke link'
      }
      danger={confirmAction === 'revoke'}
      isPending={isBusy}
      returnFocusTo={
        confirmAction === 'regenerate'
          ? regenerateButtonRef
          : revokeButtonRef
      }
      onCancel={() => setConfirmAction(null)}
      onConfirm={() => {
        if (confirmAction === 'regenerate') {
          void handleEnable(true);
        } else if (confirmAction === 'revoke') {
          void handleRevoke();
        }
      }}
    />
    </>
  );
}

import {
  AlertCircle,
  Check,
  FilePlus2,
  FileText,
  FileUp,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from 'react';
import { toast } from 'react-toastify';

import {
  DEFAULT_TEMPLATE_ID,
  useGetAllTemplates,
  useGetCvTemplateThumbnail,
} from '@/hooks/cv-builder';
import type { TemplateType } from '@/types/cv-builder';
import { ModalDialog } from '@/ui';

import {
  CV_IMPORT_ACCEPT,
  formatFileSize,
  getImportFormatBadge,
  validateImportDocumentFile,
} from './create-cv-import-utils';

type CreateCvMode = 'scratch' | 'import';

interface TemplateChoice {
  id: string;
  name: string;
  tags?: string[];
  thumbnailKey?: string;
}

const FALLBACK_DEFAULT_TEMPLATE: TemplateChoice = {
  id: DEFAULT_TEMPLATE_ID,
  name: 'Technical Precision',
  tags: ['ats', 'simple'],
};

function formatTagLabel(tag: string): string {
  const normalized = tag.trim().toLowerCase();
  if (normalized === 'ats') return 'ATS';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function TemplateMiniPreview({
  templateId,
  thumbnailKey,
  name,
}: {
  templateId: string;
  thumbnailKey?: string;
  name: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const { data: thumbnailUrl } = useGetCvTemplateThumbnail(
    templateId,
    thumbnailKey,
  );

  useEffect(() => {
    setImageFailed(false);
  }, [thumbnailUrl]);

  return (
    <div className="aspect-[210/297] w-9 shrink-0 overflow-hidden rounded-[3px] bg-white ring-1 ring-paper-ring">
      {thumbnailUrl && !imageFailed ? (
        <img
          src={thumbnailUrl}
          alt={`${name} thumbnail`}
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-full w-full flex-col gap-1 bg-ground p-1.5"
        >
          <div className="h-1 w-2/3 rounded-full bg-line-strong" />
          <div className="h-0.5 w-full rounded-full bg-line" />
          <div className="h-0.5 w-5/6 rounded-full bg-line" />
          <div className="mt-0.5 h-0.5 w-3/4 rounded-full bg-line" />
          <div className="h-0.5 w-full rounded-full bg-line" />
        </div>
      )}
    </div>
  );
}

export interface CreateCvDialogProps {
  open: boolean;
  isPending?: boolean;
  onClose: () => void;
  onCreateBlank: (templateId: string) => Promise<void> | void;
  onCreateFromImport?: (payload: {
    templateId: string;
    file: File;
  }) => Promise<void> | void;
}

export default function CreateCvDialog({
  open,
  isPending = false,
  onClose,
  onCreateBlank,
  onCreateFromImport,
}: CreateCvDialogProps) {
  const templateLabelId = useId();
  const modeLabelId = useId();
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedTemplateId, setSelectedTemplateId] =
    useState(DEFAULT_TEMPLATE_ID);
  const [mode, setMode] = useState<CreateCvMode>('scratch');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const { data: templatesResponse, isPending: isTemplatesPending } =
    useGetAllTemplates(1, 50);

  const templateChoices = useMemo<TemplateChoice[]>(() => {
    const items: TemplateType[] = templatesResponse?.items ?? [];
    if (items.length === 0) {
      return [FALLBACK_DEFAULT_TEMPLATE];
    }

    const mapped: TemplateChoice[] = items.map((item) => ({
      id: item.id,
      name: item.name,
      tags: item.tags,
      thumbnailKey: item.thumbnailKey,
    }));

    return [...mapped].sort((a, b) => {
      if (a.id === DEFAULT_TEMPLATE_ID) return -1;
      if (b.id === DEFAULT_TEMPLATE_ID) return 1;
      return 0;
    });
  }, [templatesResponse?.items]);

  useEffect(() => {
    if (!open) return;
    setSelectedTemplateId(DEFAULT_TEMPLATE_ID);
    setMode('scratch');
    setSelectedFile(null);
    setFileError('');
    setIsDragging(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [open]);

  function handleIncomingFile(file: File | undefined) {
    if (!file) return;
    const validationError = validateImportDocumentFile(file);
    if (validationError) {
      setSelectedFile(null);
      setFileError(validationError);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    setFileError('');
    setSelectedFile(file);
  }

  function handleRemoveFile() {
    setSelectedFile(null);
    setFileError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (isPending) return;
    const droppedFile = event.dataTransfer.files?.[0];
    handleIncomingFile(droppedFile);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    const templateId = selectedTemplateId || DEFAULT_TEMPLATE_ID;

    if (mode === 'scratch') {
      await onCreateBlank(templateId);
      return;
    }

    if (!selectedFile || fileError) return;

    if (onCreateFromImport) {
      await onCreateFromImport({ templateId, file: selectedFile });
      return;
    }

    toast.info(
      'AI import is not connected yet — switch to "Start from scratch" to create a blank CV now.',
    );
  }

  const isSubmitDisabled =
    isPending || (mode === 'import' && (!selectedFile || Boolean(fileError)));

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Create a new CV"
      description="Pick a layout template and choose whether to start blank or import an existing document."
      size="lg"
      disableClose={isPending}
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
        <div className="max-h-[68vh] space-y-5 overflow-y-auto pr-1">
          {/* Field 1: Template selection */}
          <fieldset className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <legend
                id={templateLabelId}
                className="text-[13px] font-semibold text-tertiary"
              >
                1. Choose a template
              </legend>
              <span className="font-mono text-xs text-tertiary">
                {isTemplatesPending
                  ? 'Loading…'
                  : `${templateChoices.length} ${templateChoices.length === 1 ? 'layout' : 'layouts'}`}
              </span>
            </div>

            <div
              role="radiogroup"
              aria-labelledby={templateLabelId}
              className="grid grid-cols-1 gap-2 sm:grid-cols-2"
            >
              {templateChoices.map((template) => {
                const isSelected = selectedTemplateId === template.id;
                const isDefault = template.id === DEFAULT_TEMPLATE_ID;
                const primaryTag = template.tags?.[0];

                return (
                  <button
                    key={template.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isPending}
                    onClick={() => setSelectedTemplateId(template.id)}
                    className={`flex items-center gap-3 rounded-lg border p-2.5 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${
                      isSelected
                        ? 'border-primary bg-primary-white ring-1 ring-primary'
                        : 'border-line bg-white hover:border-primary-light'
                    }`}
                  >
                    <TemplateMiniPreview
                      templateId={template.id}
                      thumbnailKey={template.thumbnailKey}
                      name={template.name}
                    />

                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold leading-snug text-primary">
                        {template.name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {isDefault && (
                          <span className="inline-flex items-center rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                            Default
                          </span>
                        )}
                        {primaryTag && (
                          <span className="inline-flex items-center rounded border border-line bg-ground px-1.5 py-0.5 font-mono text-[10px] text-tertiary">
                            {formatTagLabel(primaryTag)}
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isSelected
                          ? 'border-primary bg-primary text-white'
                          : 'border-line-strong bg-white'
                      }`}
                    >
                      {isSelected && <Check className="size-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Field 2: Starting point */}
          <fieldset className="space-y-2.5">
            <legend
              id={modeLabelId}
              className="text-[13px] font-semibold text-tertiary"
            >
              2. Starting point
            </legend>

            <div
              role="radiogroup"
              aria-labelledby={modeLabelId}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            >
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'scratch'}
                disabled={isPending}
                onClick={() => {
                  setMode('scratch');
                  setFileError('');
                }}
                className={`flex flex-col items-start gap-2 rounded-lg border p-3.5 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${
                  mode === 'scratch'
                    ? 'border-primary bg-primary-white ring-1 ring-primary'
                    : 'border-line bg-white hover:border-primary-light'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="flex size-8 items-center justify-center rounded-md border border-line bg-white text-primary">
                    <FilePlus2 className="size-4" aria-hidden="true" />
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      mode === 'scratch'
                        ? 'border-primary bg-primary text-white'
                        : 'border-line-strong bg-white'
                    }`}
                  >
                    {mode === 'scratch' && <Check className="size-3" />}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-primary">
                    Start from scratch
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-tertiary">
                    Start with a blank CV using your chosen layout.
                  </p>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={mode === 'import'}
                disabled={isPending}
                onClick={() => setMode('import')}
                className={`flex flex-col items-start gap-2 rounded-lg border p-3.5 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${
                  mode === 'import'
                    ? 'border-primary bg-primary-white ring-1 ring-primary'
                    : 'border-line bg-white hover:border-primary-light'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="flex size-8 items-center justify-center rounded-md border border-line bg-white text-primary">
                    <FileUp className="size-4" aria-hidden="true" />
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                      <Sparkles className="size-2.5" aria-hidden="true" />
                      AI
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        mode === 'import'
                          ? 'border-primary bg-primary text-white'
                          : 'border-line-strong bg-white'
                      }`}
                    >
                      {mode === 'import' && <Check className="size-3" />}
                    </span>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold text-primary">
                    Import existing CV
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-tertiary">
                    Upload an existing CV (PDF, Word, LaTeX, Markdown, text, or image) to prefill with AI.
                  </p>
                </div>
              </button>
            </div>

            {mode === 'import' && (
              <div className="space-y-2.5 pt-1">
                <input
                  ref={fileInputRef}
                  id={fileInputId}
                  type="file"
                  accept={CV_IMPORT_ACCEPT}
                  disabled={isPending}
                  onChange={(event) =>
                    handleIncomingFile(event.target.files?.[0])
                  }
                  className="sr-only"
                />

                {selectedFile ? (
                  <div className="flex items-center gap-3 rounded-lg border border-primary/40 bg-primary-white px-3.5 py-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-line bg-white font-mono text-[11px] font-semibold text-primary">
                      {getImportFormatBadge(
                        selectedFile.name,
                        selectedFile.type,
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-primary">
                        {selectedFile.name}
                      </p>
                      <p className="font-mono text-xs text-tertiary">
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex h-8 items-center rounded-md border border-line bg-white px-2.5 text-xs font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        aria-label="Remove selected file"
                        onClick={handleRemoveFile}
                        className="inline-flex size-8 items-center justify-center rounded-md text-tertiary transition-colors duration-150 ease-out hover:bg-white hover:text-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                      >
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!isPending) fileInputRef.current?.click();
                    }}
                    onKeyDown={(event) => {
                      if (
                        (event.key === 'Enter' || event.key === ' ') &&
                        !isPending
                      ) {
                        event.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      if (!isPending) setIsDragging(true);
                    }}
                    onDragLeave={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setIsDragging(false);
                    }}
                    onDrop={handleDrop}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                      isDragging
                        ? 'border-primary bg-primary-white'
                        : 'border-line-strong bg-ground hover:border-primary-light hover:bg-white'
                    }`}
                  >
                    <span className="flex size-10 items-center justify-center rounded-full border border-line bg-white text-primary">
                      {isDragging ? (
                        <FileText className="size-5" aria-hidden="true" />
                      ) : (
                        <Upload className="size-5" aria-hidden="true" />
                      )}
                    </span>
                    <p className="mt-2.5 text-sm font-medium text-primary">
                      Drop your CV file here, or click to browse
                    </p>
                    <p className="mt-1 text-xs text-tertiary">
                      PDF, Word (.doc/.docx), LaTeX (.tex), Markdown, text, RTF, HTML, or image · max 15 MB
                    </p>
                  </div>
                )}

                {fileError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-red/35 bg-red/10 px-3 py-2 text-xs text-default-text"
                  >
                    <AlertCircle
                      className="mt-0.5 size-4 shrink-0 text-red"
                      aria-hidden="true"
                    />
                    <span>{fileError}</span>
                  </div>
                )}

                <p className="rounded-md border border-line bg-ground px-3 py-2 text-xs leading-relaxed text-tertiary">
                  AI parsing will be connected next. Selecting a file prepares the import flow; switch to Start from scratch to create a blank CV right away.
                </p>
              </div>
            )}
          </fieldset>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-btn-disabled disabled:text-tertiary"
          >
            {isPending && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {isPending
                ? 'Creating…'
                : mode === 'import'
                  ? 'Import & create CV'
                  : 'Create CV'}
            </span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

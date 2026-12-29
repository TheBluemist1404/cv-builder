import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  FileText,
  FileUp,
  Loader2,
  Search,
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
import { useDebounceValue } from 'usehooks-ts';

import {
  DEFAULT_TEMPLATE_ID,
  useGetAllTemplates,
  useGetCvTemplateThumbnail,
} from '@/hooks/cv-builder';
import type { TemplateType } from '@/types/cv-builder';
import { ModalDialog, SegmentedControl, Spinner } from '@/ui';

import {
  CV_IMPORT_ACCEPT,
  formatFileSize,
  getImportFormatBadge,
  validateImportDocumentFile,
} from './create-cv-import-utils';

type CreateCvMode = 'scratch' | 'import';
type DialogView = 'form' | 'pick-template';

interface TemplateChoice {
  id: string;
  name: string;
  tags?: string[];
  supportsPhoto?: boolean;
  thumbnailKey?: string;
}

const PICKER_PAGE_SIZE = 6;

const CATEGORY_TABS = [
  { id: 'all-templates', label: 'All' },
  { id: 'modern', label: 'Modern' },
  { id: 'simple', label: 'Simple' },
  { id: 'ats', label: 'ATS' },
  { id: 'creative', label: 'Creative' },
] as const;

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

function toTemplateChoice(item: TemplateType): TemplateChoice {
  return {
    id: item.id,
    name: item.name,
    tags: item.tags,
    supportsPhoto: item.supportsPhoto,
    thumbnailKey: item.thumbnailKey,
  };
}

function TemplateMiniPreview({
  templateId,
  thumbnailKey,
  name,
  size = 'sm',
}: {
  templateId: string;
  thumbnailKey?: string;
  name: string;
  size?: 'sm' | 'md';
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const { data: thumbnailUrl } = useGetCvTemplateThumbnail(
    templateId,
    thumbnailKey,
  );

  useEffect(() => {
    setImageFailed(false);
  }, [thumbnailUrl]);

  const widthClass = size === 'md' ? 'w-11' : 'w-9';

  return (
    <div
      className={`aspect-[210/297] ${widthClass} shrink-0 overflow-hidden rounded-[3px] bg-white ring-1 ring-paper-ring`}
    >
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
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [view, setView] = useState<DialogView>('form');
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateChoice>(
    FALLBACK_DEFAULT_TEMPLATE,
  );
  const [mode, setMode] = useState<CreateCvMode>('scratch');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [templateSearch, setTemplateSearch] = useState('');
  const [debouncedSearch] = useDebounceValue(templateSearch, 200);
  const [templateTag, setTemplateTag] = useState<string>(CATEGORY_TABS[0].id);
  const [templatePage, setTemplatePage] = useState(1);

  const {
    data: templatesResponse,
    isPending: isTemplatesPending,
    isFetching: isTemplatesFetching,
    isPlaceholderData: isTemplatesPlaceholder,
  } = useGetAllTemplates(templatePage, PICKER_PAGE_SIZE, {
    q: debouncedSearch,
    tag: templateTag,
  });

  const pickerItems = useMemo<TemplateChoice[]>(
    () => (templatesResponse?.items ?? []).map(toTemplateChoice),
    [templatesResponse?.items],
  );
  const totalTemplates = templatesResponse?.total ?? 0;
  const serverTagCounts = templatesResponse?.tagCounts;
  const totalPages = Math.max(1, Math.ceil(totalTemplates / PICKER_PAGE_SIZE));

  // Hydrate the default fallback card with real thumbnail metadata once loaded
  useEffect(() => {
    const matched = (templatesResponse?.items ?? []).find(
      (item) => item.id === selectedTemplate.id,
    );
    if (!matched) return;
    if (
      matched.thumbnailKey !== selectedTemplate.thumbnailKey ||
      matched.name !== selectedTemplate.name ||
      Boolean(matched.supportsPhoto) !== Boolean(selectedTemplate.supportsPhoto)
    ) {
      setSelectedTemplate(toTemplateChoice(matched));
    }
  }, [
    selectedTemplate.id,
    selectedTemplate.name,
    selectedTemplate.supportsPhoto,
    selectedTemplate.thumbnailKey,
    templatesResponse?.items,
  ]);

  useEffect(() => {
    if (!open) return;
    setView('form');
    setSelectedTemplate(FALLBACK_DEFAULT_TEMPLATE);
    setMode('scratch');
    setSelectedFile(null);
    setFileError('');
    setSubmitError('');
    setIsDragging(false);
    setTemplateSearch('');
    setTemplateTag(CATEGORY_TABS[0].id);
    setTemplatePage(1);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [open]);

  useEffect(() => {
    if (view === 'pick-template') {
      const raf = requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [view]);

  useEffect(() => {
    if (!isTemplatesPlaceholder && templatePage > totalPages) {
      setTemplatePage(totalPages);
    }
  }, [isTemplatesPlaceholder, templatePage, totalPages]);

  const categoryOptions = useMemo(
    () =>
      CATEGORY_TABS.map((tab) => ({
        id: tab.id,
        label: tab.label,
        count:
          serverTagCounts && tab.id in serverTagCounts
            ? serverTagCounts[tab.id]
            : tab.id === 'all-templates'
              ? serverTagCounts?.all
              : undefined,
      })),
    [serverTagCounts],
  );

  function handleIncomingFile(file: File | undefined) {
    if (!file) return;
    setSubmitError('');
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
    setSubmitError('');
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

  function handlePickTemplate(template: TemplateChoice) {
    setSelectedTemplate(template);
    setView('form');
  }

  function handleResetFilters() {
    setTemplateSearch('');
    setTemplateTag(CATEGORY_TABS[0].id);
    setTemplatePage(1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    setSubmitError('');
    const templateId = selectedTemplate.id || DEFAULT_TEMPLATE_ID;

    if (mode === 'scratch') {
      await onCreateBlank(templateId);
      return;
    }

    if (!selectedFile || fileError) return;

    if (!onCreateFromImport) {
      setSubmitError('Import is unavailable right now. Please try again.');
      return;
    }

    try {
      await onCreateFromImport({ templateId, file: selectedFile });
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message.trim()
          : 'Failed to import CV. Please try again.';
      setSubmitError(message);
    }
  }

  const isSubmitDisabled =
    isPending || (mode === 'import' && (!selectedFile || Boolean(fileError)));
  const isDefaultSelected = selectedTemplate.id === DEFAULT_TEMPLATE_ID;
  const activeSearch = debouncedSearch.trim();
  const hasFilters = Boolean(activeSearch || templateTag !== 'all-templates');
  const rangeStart =
    totalTemplates === 0 ? 0 : (templatePage - 1) * PICKER_PAGE_SIZE + 1;
  const rangeEnd = Math.min(totalTemplates, templatePage * PICKER_PAGE_SIZE);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={view === 'pick-template' ? 'Choose a template' : 'Create a new CV'}
      description={
        view === 'pick-template'
          ? 'Search by name or filter by category. Your selection applies to this new CV.'
          : 'Pick a layout template and choose whether to start blank or import an existing document.'
      }
      size="lg"
      disableClose={isPending}
    >
      {view === 'pick-template' ? (
        <div className="space-y-4">
          {/* Search + Back */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setView('form')}
              aria-label="Back to create CV form"
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-md border border-line bg-white px-3 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Back</span>
            </button>

            <div role="search" className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary-light"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={templateSearch}
                onChange={(event) => {
                  setTemplateSearch(event.target.value);
                  setTemplatePage(1);
                }}
                placeholder="Search templates by name or style..."
                aria-label="Search templates"
                className="h-10 w-full rounded-md border border-line-strong bg-white pl-9 pr-8 text-sm text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45 [&::-webkit-search-cancel-button]:hidden"
              />
              {templateSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setTemplateSearch('');
                    setTemplatePage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-tertiary hover:bg-primary-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Category filter */}
          <div className="flex flex-col gap-2.5">
            <SegmentedControl
              variant="muted"
              options={categoryOptions}
              value={templateTag}
              onChange={(nextTag) => {
                setTemplateTag(nextTag);
                setTemplatePage(1);
              }}
              ariaLabel="Template categories"
              className="w-full"
            />
            <div className="flex items-center justify-between gap-2 text-xs text-tertiary">
              <span className="inline-flex items-center gap-1.5 font-mono">
                {isTemplatesFetching && !isTemplatesPending && (
                  <Loader2
                    className="size-3.5 animate-spin text-primary"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {totalTemplates === 0
                    ? 'No matching templates'
                    : `Showing ${rangeStart}–${rangeEnd} of ${totalTemplates} ${totalTemplates === 1 ? 'template' : 'templates'}`}
                </span>
              </span>
              {hasFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {/* Paginated template grid */}
          {isTemplatesPending ? (
            <div className="flex min-h-[220px] items-center justify-center rounded-lg border border-line bg-ground">
              <Spinner size="md" />
            </div>
          ) : pickerItems.length === 0 ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center rounded-lg border border-dashed border-primary-lighter bg-ground px-6 py-8 text-center">
              <p className="text-sm font-semibold text-primary">
                {activeSearch
                  ? `No templates match “${activeSearch}”`
                  : 'No templates in this category yet'}
              </p>
              <p className="mt-1 text-xs text-tertiary">
                Try another keyword or clear your filters to browse all layouts.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 inline-flex h-8 items-center rounded-md border border-line bg-white px-3 text-xs font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div
              role="radiogroup"
              aria-label="Available templates"
              className={`grid grid-cols-1 gap-2 transition-opacity duration-150 sm:grid-cols-2 ${
                isTemplatesPlaceholder ? 'opacity-60' : 'opacity-100'
              }`}
            >
              {pickerItems.map((template) => {
                const isSelected = selectedTemplate.id === template.id;
                const isDefault = template.id === DEFAULT_TEMPLATE_ID;
                const primaryTag = template.tags?.[0];

                return (
                  <button
                    key={template.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handlePickTemplate(template)}
                    className={`flex items-center gap-3 rounded-lg border p-2.5 text-left transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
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
                        {template.supportsPhoto && (
                          <span className="inline-flex items-center gap-1 rounded border border-primary/25 bg-primary-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                            <Camera className="size-2.5" aria-hidden="true" />
                            <span>Photo</span>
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
          )}

          {/* Picker footer: pagination + back */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line pt-4">
            {totalTemplates > PICKER_PAGE_SIZE ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={templatePage <= 1}
                  onClick={() => setTemplatePage((p) => Math.max(1, p - 1))}
                  aria-label="Previous template page"
                  className="inline-flex size-8 items-center justify-center rounded-md border border-line bg-white text-tertiary transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-ground disabled:text-btn-disabled"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <span className="font-mono text-xs text-tertiary">
                  Page {templatePage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={templatePage >= totalPages}
                  onClick={() =>
                    setTemplatePage((p) => Math.min(totalPages, p + 1))
                  }
                  aria-label="Next template page"
                  className="inline-flex size-8 items-center justify-center rounded-md border border-line bg-white text-tertiary transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-ground disabled:text-btn-disabled"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <span className="text-xs text-tertiary">
                Click any layout to select it.
              </span>
            )}

            <button
              type="button"
              onClick={() => setView('form')}
              className="inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Back to form
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
          {/* Field 1: Selected template summary card */}
          <fieldset className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <legend
                id={templateLabelId}
                className="text-[13px] font-semibold text-tertiary"
              >
                1. Template
              </legend>
              {!isDefaultSelected && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    const liveDefault = (templatesResponse?.items ?? []).find(
                      (item) => item.id === DEFAULT_TEMPLATE_ID,
                    );
                    setSelectedTemplate(
                      liveDefault
                        ? toTemplateChoice(liveDefault)
                        : FALLBACK_DEFAULT_TEMPLATE,
                    );
                  }}
                  className="text-xs font-medium text-primary underline underline-offset-2 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                >
                  Reset to default
                </button>
              )}
            </div>

            <div className="flex items-center gap-3.5 rounded-lg border border-line bg-ground/60 p-3">
              <TemplateMiniPreview
                templateId={selectedTemplate.id}
                thumbnailKey={selectedTemplate.thumbnailKey}
                name={selectedTemplate.name}
                size="md"
              />

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-primary">
                  {selectedTemplate.name}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {isDefaultSelected && (
                    <span className="inline-flex items-center rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                      Default
                    </span>
                  )}
                  {selectedTemplate.supportsPhoto && (
                    <span className="inline-flex items-center gap-1 rounded border border-primary/25 bg-primary-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                      <Camera className="size-2.5" aria-hidden="true" />
                      <span>Photo</span>
                    </span>
                  )}
                  {(selectedTemplate.tags ?? []).slice(0, 2).map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center rounded border border-line bg-white px-1.5 py-0.5 font-mono text-[10px] text-tertiary"
                    >
                      {formatTagLabel(tag)}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={isPending}
                onClick={() => setView('pick-template')}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-md border border-line bg-white px-3.5 text-xs font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Change
              </button>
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
                  setSubmitError('');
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
                onClick={() => {
                  setMode('import');
                  setSubmitError('');
                }}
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
                    Upload a PDF, Word, LaTeX, Markdown, text, or image CV to extract and prefill your details.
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
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-5 text-center transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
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
                  Extracts your details locally into the selected template. You can review and edit every field right after.
                </p>
              </div>
            )}
          </fieldset>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-red/35 bg-red/10 px-3 py-2.5 text-xs text-default-text"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0 text-red"
                aria-hidden="true"
              />
              <span>{submitError}</span>
            </div>
          )}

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
                  ? mode === 'import'
                    ? 'Importing & parsing…'
                    : 'Creating…'
                  : mode === 'import'
                    ? 'Import & create CV'
                    : 'Create CV'}
              </span>
            </button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}

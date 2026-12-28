import { useNavigate } from '@tanstack/react-router';
import { Loader2, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useDebounceValue } from 'usehooks-ts';

import {
  Navigation,
  PaginationControls,
  SegmentedControl,
  Spinner,
} from '@/ui';
import {
  useCreateCv,
  useGetAllTemplates,
  useImportCv,
  useSavedTemplates,
} from '@/hooks/cv-builder';

import CreateCvDialog from '@/cv/components/create-cv-dialog';
import { getImportErrorMessage } from '@/cv/components/create-cv-import-utils';
import Template from './components/template';

interface TabDefinition {
  id: string;
  label: string;
}

const TAB_DEFINITIONS: TabDefinition[] = [
  { id: 'all-templates', label: 'All Templates' },
  { id: 'modern', label: 'Modern' },
  { id: 'simple', label: 'Simple' },
  { id: 'ats', label: 'ATS' },
  { id: 'creative', label: 'Creative' },
];

export default function Gallery() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(TAB_DEFINITIONS[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery] = useDebounceValue(searchQuery, 200);
  const [templatePage, setTemplatePage] = useState(1);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const pageSize = 20;
  const {
    data: templatesResponse,
    isPending,
    isFetching,
    isPlaceholderData,
  } = useGetAllTemplates(templatePage, pageSize, {
    q: debouncedQuery,
    tag: activeTab,
  });
  const { data: savedTemplatesResponse } = useSavedTemplates(1, 100);
  const createCvMutation = useCreateCv();
  const importCvMutation = useImportCv();
  const templates = useMemo(
    () => templatesResponse?.items ?? [],
    [templatesResponse?.items],
  );
  const totalTemplates = templatesResponse?.total ?? 0;
  const serverTagCounts = templatesResponse?.tagCounts;
  const savedTemplateIds = useMemo(
    () =>
      new Set((savedTemplatesResponse?.items ?? []).map((item) => item.id)),
    [savedTemplatesResponse?.items],
  );

  const tabsWithCounts = useMemo(
    () =>
      TAB_DEFINITIONS.map((tab) => {
        const count =
          serverTagCounts && tab.id in serverTagCounts
            ? serverTagCounts[tab.id]
            : tab.id === 'all-templates'
              ? (serverTagCounts?.all ?? totalTemplates)
              : templates.filter((item) => item.tags?.includes(tab.id)).length;
        return {
          id: tab.id,
          label: tab.label,
          count,
        };
      }),
    [serverTagCounts, templates, totalTemplates],
  );

  const trimmedSearch = searchQuery.trim();
  const activeQuery = debouncedQuery.trim();

  const activeTabLabel =
    TAB_DEFINITIONS.find((tab) => tab.id === activeTab)?.label ?? activeTab;
  const totalPages = Math.max(1, Math.ceil(totalTemplates / pageSize));

  useEffect(() => {
    if (!isPlaceholderData && templatePage > totalPages) {
      setTemplatePage(totalPages);
    }
  }, [isPlaceholderData, templatePage, totalPages]);

  function handleTabChange(nextTab: string) {
    setActiveTab(nextTab);
    setTemplatePage(1);
  }

  async function handleCreateCvFromTemplate(templateId: string) {
    try {
      const newCv = await createCvMutation.mutateAsync(templateId);
      setCreateDialogOpen(false);
      navigate({ to: '/editor/$cv-id', params: { 'cv-id': newCv.id } });
    } catch {
      toast.error('Failed to create a new CV. Please try again.');
    }
  }

  async function handleImportCv({
    templateId,
    file,
  }: {
    templateId: string;
    file: File;
  }) {
    try {
      const result = await importCvMutation.mutateAsync({ templateId, file });
      setCreateDialogOpen(false);
      toast.success('CV imported — review and edit your details in the editor.');
      if (result.importMeta.warnings.length > 0) {
        toast.info(result.importMeta.warnings[0]);
      }
      navigate({ to: '/editor/$cv-id', params: { 'cv-id': result.cv.id } });
    } catch (error) {
      const message = getImportErrorMessage(error);
      toast.error(message);
      throw new Error(message);
    }
  }

  return (
    <div className="min-h-screen bg-ground">
      <Navigation />
      <main className="mx-auto max-w-[1184px] px-7 pb-12 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-6 pt-6 pb-4">
          <div>
            <h1 className="max-w-[21ch] text-[36px] font-semibold leading-[1.05] tracking-[-0.025em] text-primary">
              Your job-winning CV, easy to build and ready for ATS
            </h1>
            <p className="mt-1.5 text-[15px] text-tertiary">
              Choose a clean A4 layout, fill in your details once, and switch designs at any time.
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
            <div role="search" className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary-light"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setTemplatePage(1);
                }}
                placeholder="Search templates..."
                aria-label="Search templates"
                className="h-10 w-full rounded-md border border-line-strong bg-white pl-9 pr-8 text-sm text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setTemplatePage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-tertiary hover:bg-primary-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={createCvMutation.isPending || importCvMutation.isPending}
              onClick={() => setCreateDialogOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-btn-disabled disabled:text-tertiary"
            >
              {createCvMutation.isPending || importCvMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="size-4" aria-hidden="true" />
              )}
              <span>New CV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-1 lg:flex-row lg:items-center lg:justify-between">
          <SegmentedControl
            variant="primary"
            options={tabsWithCounts}
            value={activeTab}
            onChange={handleTabChange}
            ariaLabel="Template categories"
          />
          <p className="inline-flex items-center gap-2 font-mono text-xs text-tertiary">
            {isFetching && !isPending && (
              <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
            )}
            <span>
              {totalTemplates} {totalTemplates === 1 ? 'template' : 'templates'}
              {totalPages > 1 ? ` · page ${templatePage} of ${totalPages}` : ''}
            </span>
          </p>
        </div>

        <div className="mt-5">
          {isPending ? (
            <div className="flex min-h-[280px] items-center justify-center rounded-lg border border-line bg-white">
              <Spinner size="lg" />
            </div>
          ) : templates.length === 0 ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-primary-lighter bg-white px-6 py-12 text-center">
              <h3 className="text-base font-semibold text-primary">
                {activeQuery
                  ? `No templates match “${activeQuery}”`
                  : trimmedSearch
                    ? `No templates match “${trimmedSearch}”`
                    : `No templates in “${activeTabLabel}” yet`}
              </h3>
              <p className="mt-1 text-sm text-tertiary">
                Try another keyword or browse every template.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {(trimmedSearch || activeQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setTemplatePage(1);
                    }}
                    className="inline-flex h-9 items-center rounded-md border border-line bg-white px-3.5 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    Clear search
                  </button>
                )}
                {activeTab !== 'all-templates' && (
                  <button
                    type="button"
                    onClick={() => handleTabChange('all-templates')}
                    className="inline-flex h-9 items-center rounded-md border border-line bg-white px-3.5 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    Show all templates
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`grid grid-cols-2 gap-5 transition-opacity duration-150 md:grid-cols-3 xl:grid-cols-4 ${
                isPlaceholderData ? 'opacity-60' : 'opacity-100'
              }`}
            >
              {templates.map((template) => (
                <Template
                  key={template.id}
                  {...template}
                  isSaved={savedTemplateIds.has(template.id)}
                />
              ))}
            </div>
          )}
        </div>

        <PaginationControls
          page={templatePage}
          pageSize={pageSize}
          total={totalTemplates}
          onPageChange={setTemplatePage}
        />
      </main>

      <CreateCvDialog
        open={createDialogOpen}
        isPending={createCvMutation.isPending || importCvMutation.isPending}
        onClose={() => setCreateDialogOpen(false)}
        onCreateBlank={handleCreateCvFromTemplate}
        onCreateFromImport={handleImportCv}
      />
    </div>
  );
}

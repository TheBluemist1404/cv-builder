import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Loader2, Plus, Search, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { useDebounceValue } from 'usehooks-ts';

import { Navigation, PaginationControls, Spinner } from '@/ui';
import {
  useCreateCv,
  useDeleteCv,
  useDeleteSavedTemplate,
  useDuplicateCv,
  useGetMyCvs,
  useImportCv,
  useSavedTemplates,
  useUpdateCv,
} from '@/hooks/cv-builder';
import {
  getCvPhotoDownloadUrl,
  getCvTemplate,
} from '@/hooks/cv-builder/api/cv-builder-api';
import { useExportCvPdf } from '@/hooks/cv-builder/use-export-cv-pdf';

import Button from '../components/button';
import CreateCvDialog from '../components/create-cv-dialog';
import { getImportErrorMessage } from '../components/create-cv-import-utils';
import MyCV from '../components/my-cv';
import MyTemplate from '../components/my-template';
import { fillCvTemplate } from '../editor/document/utils/fill-cv-template';

const LIBRARY_PAGE_SIZE = 20;

export default function Library() {
  const navigate = useNavigate();
  const [cvPage, setCvPage] = useState(1);
  const [cvSearchQuery, setCvSearchQuery] = useState('');
  const [debouncedCvQuery] = useDebounceValue(cvSearchQuery, 200);
  const [savedTemplatePage, setSavedTemplatePage] = useState(1);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const {
    data: myCvsResponse,
    isPending: isMyCvsPending,
    isFetching: isMyCvsFetching,
    isPlaceholderData: isMyCvsPlaceholderData,
  } = useGetMyCvs(cvPage, LIBRARY_PAGE_SIZE, debouncedCvQuery);
  const { data: savedTemplatesResponse, isPending: isSavedTemplatesPending } =
    useSavedTemplates(savedTemplatePage, LIBRARY_PAGE_SIZE);
  const myCvs = myCvsResponse?.items ?? [];
  const totalCvs = myCvsResponse?.total ?? 0;
  const savedTemplates = savedTemplatesResponse?.items ?? [];
  const totalSavedTemplates = savedTemplatesResponse?.total ?? 0;
  const createCvMutation = useCreateCv();
  const importCvMutation = useImportCv();
  const duplicateCvMutation = useDuplicateCv();
  const deleteCvMutation = useDeleteCv();
  const updateCvMutation = useUpdateCv();
  const deleteSavedTemplateMutation = useDeleteSavedTemplate();
  const { exportCvPdf } = useExportCvPdf();
  const activeCvSearch = debouncedCvQuery.trim();

  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(totalCvs / LIBRARY_PAGE_SIZE));
    if (cvPage > totalPages) {
      setCvPage(totalPages);
    }
  }, [cvPage, totalCvs]);

  useEffect(() => {
    const totalPages = Math.max(
      1,
      Math.ceil(totalSavedTemplates / LIBRARY_PAGE_SIZE),
    );
    if (savedTemplatePage > totalPages) {
      setSavedTemplatePage(totalPages);
    }
  }, [savedTemplatePage, totalSavedTemplates]);

  async function handleCreateCvFromTemplate(templateId: string) {
    try {
      const newCv = await createCvMutation.mutateAsync(templateId);
      setCreateDialogOpen(false);
      navigate({ to: '/editor/$cv-id', params: { 'cv-id': newCv.id } });
    } catch {
      toast.error('Failed to create CV from template. Please try again.');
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
        <section aria-labelledby="my-cvs-heading">
          <div className="flex flex-wrap items-end justify-between gap-4 pt-10 pb-6">
            <div>
              <h1
                id="my-cvs-heading"
                className="text-[32px] font-semibold tracking-[-0.025em] text-primary"
              >
                My CVs
              </h1>
              <p className="mt-1 inline-flex items-center gap-2 font-mono text-xs text-tertiary">
                {isMyCvsFetching && !isMyCvsPending && (
                  <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
                )}
                <span>
                  {totalCvs} {totalCvs === 1 ? 'CV' : 'CVs'} · sorted by last edited
                </span>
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
                  value={cvSearchQuery}
                  onChange={(event) => {
                    setCvSearchQuery(event.target.value);
                    setCvPage(1);
                  }}
                  placeholder="Search your CVs..."
                  aria-label="Search your CVs"
                  className="h-10 w-full rounded-md border border-line-strong bg-white pl-9 pr-8 text-sm text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45 [&::-webkit-search-cancel-button]:hidden"
                />
                {cvSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setCvSearchQuery('');
                      setCvPage(1);
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-tertiary hover:bg-primary-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <Button
                variant="primary"
                onClick={() => setCreateDialogOpen(true)}
                isDisabled={createCvMutation.isPending || importCvMutation.isPending}
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>New CV</span>
              </Button>
            </div>
          </div>

          {isMyCvsPending ? (
            <div className="flex min-h-[240px] items-center justify-center rounded-lg border border-line bg-white">
              <Spinner size="lg" />
            </div>
          ) : myCvs.length === 0 ? (
            activeCvSearch ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-primary-lighter bg-white px-6 py-12 text-center">
                <h2 className="text-xl font-semibold text-primary">
                  No CVs match “{activeCvSearch}”
                </h2>
                <p className="mt-1.5 max-w-md text-[15px] text-tertiary">
                  Try another keyword or clear the search to see all your CVs.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCvSearchQuery('');
                      setCvPage(1);
                    }}
                    className="inline-flex h-10 items-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    Clear search
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-primary-lighter bg-white px-6 py-12 text-center">
                <h2 className="text-xl font-semibold text-primary">
                  You haven’t made a CV yet
                </h2>
                <p className="mt-1.5 max-w-md text-[15px] text-tertiary">
                  Start from the default Technical Precision template, or pick one from the gallery.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <Button
                    variant="primary"
                    onClick={() => setCreateDialogOpen(true)}
                    isDisabled={createCvMutation.isPending || importCvMutation.isPending}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    <span>New CV</span>
                  </Button>
                  <Link
                    to="/"
                    className="inline-flex h-10 items-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    Browse templates
                  </Link>
                </div>
              </div>
            )
          ) : (
            <div
              className={`grid grid-cols-2 gap-5 transition-opacity duration-150 md:grid-cols-3 xl:grid-cols-4 ${
                isMyCvsPlaceholderData ? 'opacity-60' : 'opacity-100'
              }`}
            >
              {myCvs.map((cv) => {
                async function handleDownloadCv() {
                  try {
                    let photoBytes: Uint8Array | null = null;
                    if (cv.photoKey) {
                      try {
                        const photoUrl = await getCvPhotoDownloadUrl(cv.id);
                        const response = await fetch(photoUrl, {
                          cache: 'no-store',
                        });
                        if (response.ok) {
                          photoBytes = new Uint8Array(
                            await response.arrayBuffer(),
                          );
                        }
                      } catch {
                        photoBytes = null;
                      }
                    }

                    const template = await getCvTemplate(cv.templateId);
                    const renderedCv = fillCvTemplate({
                      template,
                      cv,
                      hasPhoto: Boolean(photoBytes),
                    });
                    const pdfFile = await exportCvPdf(renderedCv, {
                      photoBytes,
                    });
                    if (pdfFile) {
                      const url = URL.createObjectURL(pdfFile);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${cv.title || 'cv'}.pdf`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      URL.revokeObjectURL(url);
                    }
                  } catch {
                    toast.error('Failed to export CV');
                  }
                }

                async function handleDuplicateCv() {
                  try {
                    await duplicateCvMutation.mutateAsync(cv.id);
                    toast.success('CV duplicated');
                  } catch (error) {
                    toast.error('Failed to duplicate CV. Please try again.');
                    throw error;
                  }
                }

                async function handleDeleteCv() {
                  try {
                    await deleteCvMutation.mutateAsync(cv.id);
                  } catch {
                    toast.error('Failed to delete CV. Please try again.');
                  }
                }

                async function handleUpdateDetails(values: {
                  title: string;
                  description: string;
                }) {
                  try {
                    await updateCvMutation.mutateAsync({
                      cvId: cv.id,
                      data: {
                        title: values.title,
                        description: values.description,
                      },
                    });
                    toast.success('CV details updated');
                  } catch (error) {
                    toast.error('Failed to update CV details.');
                    throw error;
                  }
                }

                return (
                  <MyCV
                    key={cv.id}
                    id={cv.id}
                    title={cv.title}
                    description={cv.description}
                    thumbnailKey={cv.thumbnailKey}
                    updatedAt={cv.updatedAt}
                    handleDownloadCv={handleDownloadCv}
                    handleDuplicateCv={handleDuplicateCv}
                    handleDeleteCv={handleDeleteCv}
                    handleUpdateDetails={handleUpdateDetails}
                  />
                );
              })}
            </div>
          )}

          <PaginationControls
            page={cvPage}
            pageSize={LIBRARY_PAGE_SIZE}
            total={totalCvs}
            onPageChange={setCvPage}
          />
        </section>

        <section aria-labelledby="saved-templates-heading" className="mt-11">
          <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4">
            <div className="flex items-baseline gap-3">
              <h2
                id="saved-templates-heading"
                className="text-xl font-semibold text-primary"
              >
                My Templates
              </h2>
              <span className="font-mono text-xs text-tertiary">
                {totalSavedTemplates} saved
              </span>
            </div>
          </div>

          {isSavedTemplatesPending ? (
            <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-line bg-white">
              <Spinner size="lg" />
            </div>
          ) : savedTemplates.length === 0 ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center rounded-lg border border-dashed border-primary-lighter bg-white px-6 py-10 text-center">
              <h3 className="text-base font-semibold text-primary">
                No saved templates
              </h3>
              <p className="mt-1 text-sm text-tertiary">
                Use “Add to library” in the gallery to keep favourites here.
              </p>
              <Link
                to="/"
                className="mt-4 inline-flex h-9 items-center rounded-md border border-line bg-white px-3.5 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                Open gallery
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-5 md:grid-cols-3 xl:grid-cols-4">
              {savedTemplates.map((template) => {
                async function handleDeleteSavedTemplate() {
                  try {
                    await deleteSavedTemplateMutation.mutateAsync(template.id);
                  } catch {
                    toast.error(
                      'Failed to delete saved template. Please try again.',
                    );
                  }
                }

                return (
                  <MyTemplate
                    key={template.id}
                    id={template.id}
                    name={template.name}
                    description={template.description}
                    supportsPhoto={template.supportsPhoto}
                    thumbnailKey={template.thumbnailKey}
                    handleUseTemplate={() =>
                      handleCreateCvFromTemplate(template.id)
                    }
                    handleDeleteSavedTemplate={handleDeleteSavedTemplate}
                  />
                );
              })}
            </div>
          )}

          <PaginationControls
            page={savedTemplatePage}
            pageSize={LIBRARY_PAGE_SIZE}
            total={totalSavedTemplates}
            onPageChange={setSavedTemplatePage}
          />
        </section>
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

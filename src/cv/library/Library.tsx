import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { toast } from 'react-toastify';

import { Navigation, PaginationControls, Spinner } from '@/ui';
import {
  useCreateCv,
  useDeleteCv,
  useDeleteSavedTemplate,
  useGetMyCvs,
  useSavedTemplates,
  useUpdateCv,
} from '@/hooks/cv-builder';
import {
  getCvPhotoDownloadUrl,
  getCvTemplate,
} from '@/hooks/cv-builder/api/cv-builder-api';
import { useExportCvPdf } from '@/hooks/cv-builder/use-export-cv-pdf';

import Button from '../components/button';
import MyCV from '../components/my-cv';
import MyTemplate from '../components/my-template';
import { fillCvTemplate } from '../editor/document/utils/fill-cv-template';

const LIBRARY_PAGE_SIZE = 20;

export default function Library() {
  const navigate = useNavigate();
  const [cvPage, setCvPage] = useState(1);
  const [savedTemplatePage, setSavedTemplatePage] = useState(1);
  const { data: myCvsResponse, isPending: isMyCvsPending } = useGetMyCvs(
    cvPage,
    LIBRARY_PAGE_SIZE,
  );
  const { data: savedTemplatesResponse, isPending: isSavedTemplatesPending } =
    useSavedTemplates(savedTemplatePage, LIBRARY_PAGE_SIZE);
  const myCvs = myCvsResponse?.items ?? [];
  const totalCvs = myCvsResponse?.total ?? 0;
  const savedTemplates = savedTemplatesResponse?.items ?? [];
  const totalSavedTemplates = savedTemplatesResponse?.total ?? 0;
  const createCvMutation = useCreateCv();
  const deleteCvMutation = useDeleteCv();
  const updateCvMutation = useUpdateCv();
  const deleteSavedTemplateMutation = useDeleteSavedTemplate();
  const { exportCvPdf } = useExportCvPdf();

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

  async function handleCreateDefaultCv() {
    try {
      const newCv = await createCvMutation.mutateAsync(undefined);
      navigate({ to: '/editor/$cv-id', params: { 'cv-id': newCv.id } });
    } catch {
      toast.error('Failed to create a new CV. Please try again.');
    }
  }

  async function handleCreateCvFromTemplate(templateId: string) {
    try {
      const newCv = await createCvMutation.mutateAsync(templateId);
      navigate({ to: '/editor/$cv-id', params: { 'cv-id': newCv.id } });
    } catch {
      toast.error('Failed to create CV from template. Please try again.');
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
              <p className="mt-1 font-mono text-xs text-tertiary">
                {totalCvs} {totalCvs === 1 ? 'CV' : 'CVs'} · sorted by last edited
              </p>
            </div>

            <Button
              variant="primary"
              onClick={handleCreateDefaultCv}
              isDisabled={createCvMutation.isPending}
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>New CV</span>
            </Button>
          </div>

          {isMyCvsPending ? (
            <div className="flex min-h-[240px] items-center justify-center rounded-lg border border-line bg-white">
              <Spinner size="lg" />
            </div>
          ) : myCvs.length === 0 ? (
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
                  onClick={handleCreateDefaultCv}
                  isDisabled={createCvMutation.isPending}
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
          ) : (
            <div className="grid grid-cols-2 gap-5 md:grid-cols-3 xl:grid-cols-4">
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
    </div>
  );
}

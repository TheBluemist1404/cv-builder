import templatePreview from '/images/cv-builder/landing-page/preview.png';

import { Link, useParams } from '@tanstack/react-router';
import { Camera, Check } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useDebounceCallback } from 'usehooks-ts';

import { SegmentedControl, Spinner } from '@/ui';
import {
  useGetAllTemplates,
  useGetCvById,
  useGetCvTemplateThumbnail,
  useUpdateCv,
} from '@/hooks/cv-builder';
import { updateCv as patchCv } from '@/hooks/cv-builder/api/cv-builder-api';
import type { TemplateType } from '@/types/cv-builder';

import CustomSections from '../../components/info-box/custom-sections';
import Education from '../../components/info-box/education';
import PersonalDetails from '../../components/info-box/personal-details';
import ProfessionalSummary from '../../components/info-box/professional-summary';
import Projects from '../../components/info-box/projects';
import Skills from '../../components/info-box/skills';
import WebsiteSocialLinks from '../../components/info-box/website-social-links';
import WorkExperience from '../../components/info-box/work-experience';
import {
  shouldScheduleAutosave,
  stripCvClientFields,
} from '../cv-editor-state';
import { useCvEditorStore } from '../cv-editor-store';
import EditorHeader from './editor-header';
import EditorStylePanel from './editor-style-panel';
import EditorTemplate from './editor-template';
import TypstRenderer from './typst-renderer';

function CurrentTemplatePanel({ template }: { template: TemplateType }) {
  const { data: thumbnailUrl } = useGetCvTemplateThumbnail(
    template.id,
    template.thumbnailKey,
  );
  const cleanDescription = (template.description ?? '')
    .replace(/^\[Category:[^\]]*\]\s*/i, '')
    .trim();

  return (
    <div className="mt-3 grid grid-cols-[112px_1fr] items-center gap-4 rounded-lg border border-line bg-ground p-3.5">
      <div className="aspect-[210/297] w-full overflow-hidden rounded-[3px] bg-white ring-1 ring-line">
        <img
          src={thumbnailUrl ?? templatePreview}
          alt={`${template.name} template preview`}
          onError={(event) => {
            if (event.currentTarget.getAttribute('src') !== templatePreview) {
              event.currentTarget.src = templatePreview;
            }
          }}
          className="h-full w-full object-cover object-top"
        />
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-white">
            <Check className="size-3" aria-hidden="true" />
            <span>In use</span>
          </span>
          {template.supportsPhoto && (
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-white px-2 py-0.5 text-[11px] font-medium text-primary">
              <Camera className="size-3" aria-hidden="true" />
              <span>Photo</span>
            </span>
          )}
        </div>
        <h3 className="mt-2 truncate text-base font-semibold text-primary">
          {template.name}
        </h3>
        <p className="mt-1 line-clamp-3 text-sm text-tertiary">
          {cleanDescription || 'Clean A4 CV template.'}
        </p>
      </div>
    </div>
  );
}

export default function Editor() {
  const cvId = useParams({ from: '/editor/$cv-id' })['cv-id'];
  const {
    data: fetchedCv,
    isPending: isCvPending,
    isError,
    error,
    refetch,
  } = useGetCvById(cvId);
  const { data: templatesResponse, isPending: isTemplatesPending } =
    useGetAllTemplates(1, 100);
  const templates = useMemo(
    () => templatesResponse?.items ?? [],
    [templatesResponse?.items],
  );
  const { mutateAsync: updateCvAsync } = useUpdateCv();

  const [editorTab, setEditorTab] = useState<'fill' | 'template' | 'style'>(
    'fill',
  );
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [pdfUrl, setPdfUrl] = useState<string>('');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    'personal-details': true,
    'work-experience': true,
  });
  const [activeSectionId, setActiveSectionId] =
    useState<string>('personal-details');
  const [templateBanner, setTemplateBanner] = useState<{
    templateName: string;
    previousTemplateId: string;
  } | null>(null);
  const editPaneRef = useRef<HTMLDivElement>(null);

  const cv = useCvEditorStore((state) => state.cv);
  const isHydrated = useCvEditorStore((state) => state.isHydrated);
  const revision = useCvEditorStore((state) => state.revision);
  const savedRevision = useCvEditorStore((state) => state.savedRevision);
  const saveStatus = useCvEditorStore((state) => state.saveStatus);
  const initCv = useCvEditorStore((state) => state.initCv);
  const hydrateCv = useCvEditorStore((state) => state.hydrateCv);
  const resetCv = useCvEditorStore((state) => state.resetCv);
  const updateCvField = useCvEditorStore((state) => state.updateCvField);
  const markSaving = useCvEditorStore((state) => state.markSaving);
  const markSaved = useCvEditorStore((state) => state.markSaved);
  const markSaveError = useCvEditorStore((state) => state.markSaveError);

  const activeTemplateId = cv?.templateId ?? fetchedCv?.templateId;
  const currentTemplate = useMemo(
    () => templates.find((template) => template.id === activeTemplateId),
    [activeTemplateId, templates],
  );

  const persistCv = useCallback(async () => {
    const state = useCvEditorStore.getState();
    if (
      !state.cvId ||
      !state.cv ||
      !state.isHydrated ||
      state.revision <= state.savedRevision ||
      state.saveStatus === 'saving'
    ) {
      return;
    }

    const targetCvId = state.cvId;
    const targetRevision = state.revision;
    const payload = stripCvClientFields(state.cv);

    markSaving(targetRevision);

    try {
      await updateCvAsync({ cvId: targetCvId, data: payload });
      if (useCvEditorStore.getState().cvId === targetCvId) {
        markSaved(targetRevision);
      }
    } catch (err) {
      if (useCvEditorStore.getState().cvId === targetCvId) {
        const message =
          err instanceof Error ? err.message : 'Unable to save changes';
        markSaveError(message);
        toast.error('Failed to save CV changes');
      }
    }
  }, [markSaveError, markSaved, markSaving, updateCvAsync]);

  const updateCvDebounce = useDebounceCallback(persistCv, 200);

  useEffect(() => {
    initCv(cvId);
    return () => {
      updateCvDebounce.cancel();

      const state = useCvEditorStore.getState();
      if (
        state.cvId === cvId &&
        state.isHydrated &&
        state.cv &&
        state.revision > state.savedRevision &&
        state.saveStatus !== 'saving'
      ) {
        void patchCv(cvId, stripCvClientFields(state.cv)).catch((err) => {
          console.error('Failed to flush pending CV changes:', err);
        });
      }

      resetCv();
    };
  }, [cvId, initCv, resetCv, updateCvDebounce]);

  useEffect(() => {
    if (fetchedCv && !isHydrated) {
      hydrateCv(cvId, fetchedCv);
    }

    if (isError) {
      console.error('Error loading CV:', error);
    }
  }, [cvId, error, fetchedCv, hydrateCv, isError, isHydrated]);

  useEffect(() => {
    const state = useCvEditorStore.getState();
    if (!shouldScheduleAutosave(state)) {
      return;
    }

    updateCvDebounce();
  }, [isHydrated, revision, savedRevision, saveStatus, updateCvDebounce]);

  useEffect(() => {
    const hasPendingChanges =
      isHydrated &&
      (revision > savedRevision ||
        saveStatus === 'saving' ||
        saveStatus === 'error');

    if (!hasPendingChanges) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isHydrated, revision, savedRevision, saveStatus]);

  const railSections = useMemo(
    () => [
      { id: 'personal-details', index: '01', label: 'Personal details' },
      {
        id: 'professional-summary',
        index: '02',
        label: 'Professional summary',
      },
      {
        id: 'work-experience',
        index: '03',
        label: 'Work experience',
        count: cv?.workExperience?.length ?? 0,
      },
      {
        id: 'education',
        index: '04',
        label: 'Education',
        count: cv?.education?.length ?? 0,
      },
      {
        id: 'social-links',
        index: '05',
        label: 'Links',
        count: cv?.socialLinks?.length ?? 0,
      },
      {
        id: 'skills',
        index: '06',
        label: 'Skills',
        count: cv?.skills?.length ?? 0,
      },
      {
        id: 'projects',
        index: '07',
        label: 'Projects',
        count: cv?.projects?.length ?? 0,
      },
      {
        id: 'custom-sections',
        index: '08',
        label: 'Custom sections',
        count: cv?.customSections?.length ?? 0,
      },
    ],
    [
      cv?.customSections?.length,
      cv?.education?.length,
      cv?.projects?.length,
      cv?.skills?.length,
      cv?.socialLinks?.length,
      cv?.workExperience?.length,
    ],
  );

  function handleSelectRailSection(sectionId: string) {
    setActiveSectionId(sectionId);
    setOpenSections((prev) => ({ ...prev, [sectionId]: true }));
    requestAnimationFrame(() => {
      document
        .getElementById(`section-${sectionId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function setSectionOpen(sectionId: string, nextOpen: boolean) {
    setOpenSections((prev) => ({ ...prev, [sectionId]: nextOpen }));
    if (nextOpen) {
      setActiveSectionId(sectionId);
    }
  }

  useEffect(() => {
    const root = editPaneRef.current;
    if (!root || editorTab !== 'fill' || !isHydrated) return;

    const sectionIds = railSections.map((section) => section.id);
    const elements = sectionIds
      .map((id) => document.getElementById(`section-${id}`))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const intersectingIds = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const sectionId = entry.target.id.replace(/^section-/, '');
          if (entry.isIntersecting) {
            intersectingIds.add(sectionId);
          } else {
            intersectingIds.delete(sectionId);
          }
        }

        const firstVisible = sectionIds.find((id) => intersectingIds.has(id));
        if (firstVisible) {
          setActiveSectionId(firstVisible);
        }
      },
      {
        root,
        rootMargin: '-60px 0px -60% 0px',
        threshold: 0,
      },
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, [editorTab, isHydrated, railSections]);

  function handleSelectTemplate(nextTemplate: TemplateType) {
    const prevId = activeTemplateId;
    if (!prevId || nextTemplate.id === prevId) return;
    updateCvField('templateId', nextTemplate.id);
    setTemplateBanner({
      templateName: nextTemplate.name,
      previousTemplateId: prevId,
    });
  }

  function handleUndoTemplate() {
    if (!templateBanner) return;
    updateCvField('templateId', templateBanner.previousTemplateId);
    setTemplateBanner(null);
  }

  if (isError) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-ground px-6 text-center">
        <h1 className="text-[24px] font-semibold text-primary">
          Unable to load CV
        </h1>
        <p className="max-w-md text-[15px] text-tertiary">
          This CV may have been deleted or failed to fetch. Try again or return to your library.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Retry
          </button>
          <Link
            to="/my-cvs"
            className="inline-flex h-10 items-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Back to My CVs
          </Link>
        </div>
      </div>
    );
  }

  if (isCvPending || !isHydrated) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-3 bg-ground">
        <Spinner size="lg" />
        <span className="font-mono text-xs text-tertiary">Loading editor…</span>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-ground">
      <h1 className="sr-only">Edit CV</h1>
      <EditorHeader
        pdfUrl={pdfUrl}
        onRetrySave={() => void persistCv()}
        onFlushSave={persistCv}
      />

      <div
        role="tablist"
        aria-label="Editor workspace view"
        className="grid shrink-0 grid-cols-2 gap-1 border-b border-line bg-ground px-3 py-1.5 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'edit'}
          onClick={() => setMobilePane('edit')}
          className={`h-9 rounded-md border text-sm font-medium transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            mobilePane === 'edit'
              ? 'border-primary bg-primary font-semibold text-white'
              : 'border-line bg-white text-tertiary hover:text-primary'
          }`}
        >
          Edit CV
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'preview'}
          onClick={() => setMobilePane('preview')}
          className={`h-9 rounded-md border text-sm font-medium transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            mobilePane === 'preview'
              ? 'border-primary bg-primary font-semibold text-white'
              : 'border-line bg-white text-tertiary hover:text-primary'
          }`}
        >
          Preview PDF
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden lg:grid lg:grid-cols-2">
        <div
          ref={editPaneRef}
          className={`h-full overflow-y-auto border-r border-line bg-white ${
            mobilePane === 'edit' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="sticky top-0 z-10 border-b border-line bg-white px-4 py-2.5">
            <SegmentedControl
              variant="muted"
              ariaLabel="Editor mode"
              value={editorTab}
              onChange={(mode) =>
                setEditorTab(mode as 'fill' | 'template' | 'style')
              }
              options={[
                { id: 'fill', label: 'Fill content' },
                { id: 'template', label: 'Choose template' },
                { id: 'style', label: 'Style' },
              ]}
            />
          </div>

          {editorTab === 'fill' ? (
            <div className="grid grid-cols-1 lg:grid-cols-[176px_minmax(0,1fr)]">
              <aside
                aria-label="CV sections"
                className="hidden lg:sticky lg:top-[57px] lg:block lg:self-start lg:py-3.5 lg:pl-4"
              >
                <nav className="flex flex-col gap-0.5">
                  {railSections.map((section) => {
                    const isActive = activeSectionId === section.id;
                    return (
                      <button
                        key={section.id}
                        type="button"
                        onClick={() => handleSelectRailSection(section.id)}
                        className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          isActive
                            ? 'bg-white font-semibold text-primary ring-1 ring-line'
                            : 'text-tertiary hover:bg-ground hover:text-primary'
                        }`}
                      >
                        <span className="min-w-0 truncate">
                          {section.label}
                        </span>
                        {section.count !== undefined && (
                          <span className="shrink-0 font-mono text-xs text-tertiary">
                            {section.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </aside>

              <div className="flex flex-col gap-2.5 px-4 pt-3 pb-12">
                <PersonalDetails
                  sectionId="section-personal-details"
                  indexNumber="01"
                  supportsPhoto={Boolean(currentTemplate?.supportsPhoto)}
                  open={Boolean(openSections['personal-details'])}
                  onOpenChange={(next) =>
                    setSectionOpen('personal-details', next)
                  }
                />
                <ProfessionalSummary
                  sectionId="section-professional-summary"
                  indexNumber="02"
                  open={Boolean(openSections['professional-summary'])}
                  onOpenChange={(next) =>
                    setSectionOpen('professional-summary', next)
                  }
                />
                <WorkExperience
                  sectionId="section-work-experience"
                  indexNumber="03"
                  open={Boolean(openSections['work-experience'])}
                  onOpenChange={(next) =>
                    setSectionOpen('work-experience', next)
                  }
                />
                <Education
                  sectionId="section-education"
                  indexNumber="04"
                  open={Boolean(openSections['education'])}
                  onOpenChange={(next) => setSectionOpen('education', next)}
                />
                <WebsiteSocialLinks
                  sectionId="section-social-links"
                  indexNumber="05"
                  open={Boolean(openSections['social-links'])}
                  onOpenChange={(next) => setSectionOpen('social-links', next)}
                />
                <Skills
                  sectionId="section-skills"
                  indexNumber="06"
                  open={Boolean(openSections['skills'])}
                  onOpenChange={(next) => setSectionOpen('skills', next)}
                />
                <Projects
                  sectionId="section-projects"
                  indexNumber="07"
                  open={Boolean(openSections['projects'])}
                  onOpenChange={(next) => setSectionOpen('projects', next)}
                />
                <CustomSections
                  sectionId="section-custom-sections"
                  indexNumber="08"
                  open={Boolean(openSections['custom-sections'])}
                  onOpenChange={(next) =>
                    setSectionOpen('custom-sections', next)
                  }
                />
              </div>
            </div>
          ) : editorTab === 'template' ? (
            <div className="px-6 pt-5 pb-10">
              <p className="font-mono text-xs text-tertiary">
                Switch layout without losing any of your CV content.
              </p>

              {isTemplatesPending || isCvPending ? (
                <div className="flex min-h-[240px] items-center justify-center py-12">
                  <Spinner size="lg" />
                </div>
              ) : (
                <>
                  <section className="mt-5">
                    <h2 className="text-sm font-semibold text-tertiary">
                      Current template
                    </h2>
                    {currentTemplate ? (
                      <CurrentTemplatePanel template={currentTemplate} />
                    ) : (
                      <div className="mt-3 rounded-lg border border-line bg-ground p-4 text-sm text-tertiary">
                        The current template is unavailable.
                      </div>
                    )}
                  </section>

                  <section className="mt-7">
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base font-semibold text-primary">
                        All templates
                      </h2>
                      <span className="rounded-full bg-primary-white px-2.5 py-0.5 font-mono text-xs font-medium text-primary">
                        {templates.length}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-tertiary">
                      Select a template to apply it instantly.
                    </p>

                    {templateBanner && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="mt-3 flex items-center justify-between gap-3 rounded-md border border-primary/25 bg-primary-white px-3 py-2 text-sm text-primary"
                      >
                        <span className="min-w-0 truncate font-medium">
                          Applied {templateBanner.templateName}
                        </span>
                        <button
                          type="button"
                          onClick={handleUndoTemplate}
                          className="shrink-0 rounded px-2 py-1 text-xs font-semibold text-primary underline underline-offset-2 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          Undo
                        </button>
                      </div>
                    )}

                    {templates.length > 0 ? (
                      <div className="mt-4 grid grid-cols-2 gap-4">
                        {templates.map((template) => (
                          <EditorTemplate
                            key={template.id}
                            id={template.id}
                            thumbnailKey={template.thumbnailKey}
                            name={template.name}
                            description={template.description}
                            supportsPhoto={template.supportsPhoto}
                            isSelected={template.id === activeTemplateId}
                            onSelect={() => handleSelectTemplate(template)}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="mt-4 rounded-lg border border-dashed border-primary-lighter bg-ground p-6 text-center text-sm text-tertiary">
                        No templates are available.
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          ) : (
            <EditorStylePanel
              style={cv?.style}
              onChange={(nextStyle) => updateCvField('style', nextStyle)}
            />
          )}
        </div>

        <div
          className={`h-full min-h-0 overflow-hidden bg-desk ${
            mobilePane === 'preview' ? 'block' : 'hidden lg:block'
          }`}
        >
          <TypstRenderer pdfUrl={pdfUrl} setPdfUrl={setPdfUrl} />
        </div>
      </div>
    </div>
  );
}

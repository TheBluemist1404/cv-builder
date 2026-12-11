import { AlertCircle, Loader2, Maximize2, Minus, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDebounceCallback } from 'usehooks-ts';

import {
  useGetCvPhoto,
  useGetCvTemplateById,
  useUploadCvThumbnail,
} from '@/hooks/cv-builder';
import { useExportCvPdf } from '@/hooks/cv-builder/use-export-cv-pdf';
import type { CvType } from '@/types/cv-builder';

import PDFViewer from '../../components/pdf-viewer';
import { useCvEditorStore } from '../cv-editor-store';
import { fillCvTemplate } from './utils/fill-cv-template';

interface TypstRendererProps {
  pdfUrl: string;
  setPdfUrl: (url: string) => void;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 1.75;
const ZOOM_STEP = 0.15;

export default function TypstRenderer({
  pdfUrl,
  setPdfUrl,
}: TypstRendererProps) {
  const cv = useCvEditorStore((state) => state.cv);
  const cvId = useCvEditorStore((state) => state.cvId) ?? '';
  const isHydrated = useCvEditorStore((state) => state.isHydrated);

  const [typstCode, setTypstCode] = useState<string>('');
  const [pdfFile, setPdfFile] = useState<string | File>();
  const [compileError, setCompileError] = useState<string | null>(null);
  const [compileAttempt, setCompileAttempt] = useState<number>(0);
  const [isCompiling, setIsCompiling] = useState<boolean>(false);
  const [isViewerUpdating, setIsViewerUpdating] = useState<boolean>(false);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [stageSize, setStageSize] = useState<{
    width: number;
    height: number;
    isDesktop: boolean;
  }>({ width: 560, height: 680, isDesktop: true });

  const stageRef = useRef<HTMLDivElement>(null);
  const activeUrlRef = useRef<string>('');

  const { data: template } = useGetCvTemplateById(cv?.templateId ?? '');
  const {
    data: photoUrl,
    dataUpdatedAt: photoUpdatedAt,
    isError: isPhotoUrlError,
  } = useGetCvPhoto(cvId, cv?.photoKey);
  const [photoState, setPhotoState] = useState<{
    ready: boolean;
    bytes: Uint8Array | null;
  }>(() => ({ ready: !cv?.photoKey, bytes: null }));
  const { mutate: uploadThumbnail } = useUploadCvThumbnail();
  const typstToPdf = useExportCvPdf().exportCvPdf;

  useEffect(() => {
    if (!cv?.photoKey) {
      setPhotoState({ ready: true, bytes: null });
      return;
    }

    if (isPhotoUrlError) {
      setPhotoState({ ready: true, bytes: null });
      return;
    }

    if (!photoUrl) {
      setPhotoState((prev) => (prev.ready ? { ready: false, bytes: null } : prev));
      return;
    }

    let cancelled = false;
    setPhotoState((prev) => ({ ready: false, bytes: prev.bytes }));

    fetch(photoUrl, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) {
          throw new Error('Failed to load profile photo.');
        }
        return res.arrayBuffer();
      })
      .then((buffer) => {
        if (!cancelled) {
          setPhotoState({ ready: true, bytes: new Uint8Array(buffer) });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPhotoState({ ready: true, bytes: null });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cv?.photoKey, isPhotoUrlError, photoUpdatedAt, photoUrl]);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;

    const updateSize = () => {
      if (element.clientWidth > 0 && element.clientHeight > 0) {
        setStageSize({
          width: element.clientWidth,
          height: element.clientHeight,
          isDesktop: window.innerWidth >= 960,
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    window.addEventListener('resize', updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const renderCv = useCallback(
    (nextCv: CvType, nextTemplate: string, hasPhoto: boolean) => {
      try {
        const code = fillCvTemplate({
          template: nextTemplate,
          cv: nextCv,
          hasPhoto,
        });
        setCompileError(null);
        setTypstCode(code);
      } catch (error) {
        setCompileError(
          error instanceof Error
            ? error.message
            : 'Failed to prepare document preview.',
        );
      }
    },
    [],
  );

  const renderCvDebounce = useDebounceCallback(renderCv, 250);

  useEffect(() => {
    if (!isHydrated || !cv || !template || !photoState.ready) return;
    renderCvDebounce(cv, template, Boolean(photoState.bytes));
  }, [
    cv,
    isHydrated,
    photoState.bytes,
    photoState.ready,
    template,
    renderCvDebounce,
  ]);

  useEffect(() => {
    void compileAttempt;
    if (!typstCode || !photoState.ready) return;

    let cancelled = false;
    setIsCompiling(true);

    typstToPdf(typstCode, { photoBytes: photoState.bytes })
      .then((file) => {
        if (cancelled || !file) return;
        const nextUrl = URL.createObjectURL(file);
        if (activeUrlRef.current) {
          URL.revokeObjectURL(activeUrlRef.current);
        }
        activeUrlRef.current = nextUrl;
        setCompileError(null);
        setPdfFile(file);
        setPdfUrl(nextUrl);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setCompileError(
          error instanceof Error ? error.message : 'Failed to compile PDF.',
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsCompiling(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [typstCode, photoState.bytes, photoState.ready, typstToPdf, setPdfUrl, compileAttempt]);

  const handleRetryPreview = useCallback(() => {
    if (!cv || !template) return;
    setCompileError(null);
    try {
      const code = fillCvTemplate({
        template,
        cv,
        hasPhoto: Boolean(photoState.bytes),
      });
      setTypstCode(code);
      setCompileAttempt((prev) => prev + 1);
    } catch (error) {
      setCompileError(
        error instanceof Error
          ? error.message
          : 'Failed to prepare document preview.',
      );
    }
  }, [cv, photoState.bytes, template]);

  const uploadThumbnailDebounce = useDebounceCallback((thumbnail: Blob) => {
    if (!cvId || !useCvEditorStore.getState().isHydrated) return;
    uploadThumbnail({ cvId, thumbnail });
  }, 1500);

  useEffect(
    () => () => {
      uploadThumbnailDebounce.cancel();
    },
    [uploadThumbnailDebounce],
  );

  useEffect(() => {
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = '';
      }
    };
  }, []);

  void pdfUrl;

  const isUpdating = isCompiling || isViewerUpdating;
  const availWidth = Math.max(240, stageSize.width - 48);
  const availHeight = Math.max(300, stageSize.height - 40);
  const fitWidth = stageSize.isDesktop
    ? Math.max(240, Math.min(availWidth, Math.floor(availHeight * (210 / 297))))
    : Math.max(240, Math.min(620, availWidth));
  const pageWidth = Math.round(fitWidth * zoomScale);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || numPages <= 0) {
      setCurrentPage(1);
      return;
    }

    const updateCurrentPage = () => {
      const pageElements = stage.querySelectorAll<HTMLElement>(
        '[data-page-number]',
      );
      if (pageElements.length === 0) return;

      const stageRect = stage.getBoundingClientRect();
      const stageCenter = stageRect.top + stageRect.height / 2;
      let closestPage = 1;
      let closestDistance = Infinity;

      pageElements.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const elCenter = rect.top + rect.height / 2;
        const distance = Math.abs(elCenter - stageCenter);
        if (distance < closestDistance) {
          closestDistance = distance;
          const parsed = Number(el.dataset.pageNumber);
          if (!Number.isNaN(parsed)) {
            closestPage = parsed;
          }
        }
      });

      setCurrentPage(Math.min(Math.max(1, closestPage), numPages));
    };

    updateCurrentPage();
    stage.addEventListener('scroll', updateCurrentPage, { passive: true });
    return () => {
      stage.removeEventListener('scroll', updateCurrentPage);
    };
  }, [numPages, pageWidth, pdfFile]);

  const visiblePage = numPages > 0 ? Math.min(currentPage, numPages) : 1;

  return (
    <div className="flex h-full min-h-0 flex-col bg-desk">
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line bg-white px-4 font-mono text-xs text-tertiary">
        <span>
          {numPages > 0
            ? `A4 · page ${visiblePage} / ${numPages}`
            : 'Preparing preview…'}
        </span>

        {isUpdating && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs text-tertiary ring-1 ring-line">
            <Loader2
              className="size-3 animate-spin text-primary"
              aria-hidden="true"
            />
            <span>Updating preview...</span>
          </span>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoomScale <= MIN_ZOOM}
            onClick={() =>
              setZoomScale((prev) =>
                Math.max(MIN_ZOOM, Number((prev - ZOOM_STEP).toFixed(2))),
              )
            }
            className="inline-flex size-7 items-center justify-center rounded-md border border-line bg-white text-tertiary transition-colors duration-150 ease-out hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Minus className="size-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Fit page"
            onClick={() => setZoomScale(1)}
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 font-mono text-xs font-medium transition-colors duration-150 ease-out ${
              Math.abs(zoomScale - 1) < 0.01
                ? 'border-primary bg-primary-white text-primary'
                : 'border-line bg-white text-tertiary hover:border-primary hover:text-primary'
            }`}
          >
            <Maximize2 className="size-3" aria-hidden="true" />
            <span>
              {Math.abs(zoomScale - 1) < 0.01
                ? 'Fit'
                : `${Math.round(zoomScale * 100)}%`}
            </span>
          </button>

          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoomScale >= MAX_ZOOM}
            onClick={() =>
              setZoomScale((prev) =>
                Math.min(MAX_ZOOM, Number((prev + ZOOM_STEP).toFixed(2))),
              )
            }
            className="inline-flex size-7 items-center justify-center rounded-md border border-line bg-white text-tertiary transition-colors duration-150 ease-out hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className="flex flex-1 flex-col items-center overflow-auto bg-desk px-6 pt-2 pb-8"
      >
        {compileError && (
          <div
            role="alert"
            className="mt-2 mb-4 flex w-full max-w-lg items-start gap-2.5 rounded-md border border-red/35 bg-red/[.08] px-3.5 py-3 text-sm text-default-text"
          >
            <AlertCircle
              className="mt-0.5 size-4 shrink-0 text-red"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-default-text">
                  We couldn't render the preview — your content is still saved.
                </p>
                <button
                  type="button"
                  onClick={handleRetryPreview}
                  disabled={isCompiling}
                  className="inline-flex h-7 shrink-0 items-center rounded-md border border-line bg-white px-2.5 text-xs font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Retry
                </button>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer select-none text-xs font-medium text-tertiary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  Technical details
                </summary>
                <pre className="mt-1.5 max-h-32 overflow-auto whitespace-pre-wrap break-words rounded border border-line bg-white p-2 font-mono text-xs text-tertiary">
                  {compileError}
                </pre>
              </details>
            </div>
          </div>
        )}

        {pdfFile ? (
          <PDFViewer
            pdfFile={pdfFile}
            pageWidth={pageWidth}
            onNumPagesChange={setNumPages}
            onUpdatingChange={setIsViewerUpdating}
            onFirstPageRendered={uploadThumbnailDebounce}
          />
        ) : (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center">
            <Loader2
              className="size-6 animate-spin text-primary"
              aria-hidden="true"
            />
            <p className="mt-2 font-mono text-xs text-tertiary">
              Preparing preview…
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

interface PDFViewerProps {
  pdfFile: string | File;
  pageWidth: number;
  onNumPagesChange?: (numPages: number) => void;
  onUpdatingChange?: (isUpdating: boolean) => void;
  onFirstPageRendered?: (thumbnail: Blob) => void;
}

function createThumbnail(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    const thumbWidth = 420;
    const scale = thumbWidth / canvas.width;
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = thumbWidth;
    thumbCanvas.height = Math.max(1, Math.round(canvas.height * scale));
    const ctx = thumbCanvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }
    ctx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
    thumbCanvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.85);
  });
}

export default function PDFViewer({
  pdfFile,
  pageWidth,
  onNumPagesChange,
  onUpdatingChange,
  onFirstPageRendered,
}: PDFViewerProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const firstPageCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    onUpdatingChange?.(true);
  }, [pdfFile, onUpdatingChange]);

  const handleFirstPageRendered = useCallback(async () => {
    onUpdatingChange?.(false);
    if (!firstPageCanvasRef.current || !onFirstPageRendered) return;
    const thumbnail = await createThumbnail(firstPageCanvasRef.current);
    if (thumbnail) {
      onFirstPageRendered(thumbnail);
    }
  }, [onFirstPageRendered, onUpdatingChange]);

  return (
    <Document
      file={pdfFile}
      loading={null}
      onLoadSuccess={({ numPages: nextNumPages }) => {
        setNumPages(nextNumPages);
        onNumPagesChange?.(nextNumPages);
        onUpdatingChange?.(false);
      }}
      onLoadError={() => onUpdatingChange?.(false)}
      className="flex flex-col items-center gap-5"
    >
      {Array.from({ length: numPages }, (_, index) => {
        const pageNumber = index + 1;
        return (
          <div
            key={`page_${pageNumber}`}
            data-page-number={pageNumber}
            className="overflow-hidden rounded-[3px] bg-white ring-1 ring-line"
          >
            <Page
              pageNumber={pageNumber}
              width={pageWidth}
              canvasRef={pageNumber === 1 ? firstPageCanvasRef : undefined}
              onRenderSuccess={
                pageNumber === 1 ? handleFirstPageRendered : undefined
              }
              renderTextLayer={false}
              renderAnnotationLayer={false}
            />
          </div>
        );
      })}
    </Document>
  );
}

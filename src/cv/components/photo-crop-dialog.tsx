import { Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

import { ModalDialog } from '@/ui';

const VIEWPORT_SIZE = 260;
const OUTPUT_SIZE = 512;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.05;

interface PhotoCropDialogProps {
  open: boolean;
  file: File | null;
  isPending?: boolean;
  returnFocusTo?: RefObject<HTMLElement | null>;
  onCancel: () => void;
  onConfirm: (croppedBlob: Blob) => Promise<void> | void;
}

interface ImageDimensions {
  width: number;
  height: number;
}

function clampOffset(
  offset: { x: number; y: number },
  dimensions: ImageDimensions | null,
  zoom: number,
): { x: number; y: number } {
  if (!dimensions || dimensions.width <= 0 || dimensions.height <= 0) {
    return { x: 0, y: 0 };
  }
  const baseScale = Math.max(
    VIEWPORT_SIZE / dimensions.width,
    VIEWPORT_SIZE / dimensions.height,
  );
  const renderedWidth = dimensions.width * baseScale * zoom;
  const renderedHeight = dimensions.height * baseScale * zoom;
  const maxX = Math.max(0, (renderedWidth - VIEWPORT_SIZE) / 2);
  const maxY = Math.max(0, (renderedHeight - VIEWPORT_SIZE) / 2);

  return {
    x: Math.min(maxX, Math.max(-maxX, offset.x)),
    y: Math.min(maxY, Math.max(-maxY, offset.y)),
  };
}

export default function PhotoCropDialog({
  open,
  file,
  isPending = false,
  returnFocusTo,
  onCancel,
  onConfirm,
}: PhotoCropDialogProps) {
  const zoomId = useId();
  const cropFrameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [dimensions, setDimensions] = useState<ImageDimensions | null>(null);
  const [zoom, setZoom] = useState<number>(MIN_ZOOM);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [loadError, setLoadError] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!open || !file) {
      setPreviewUrl('');
      setDimensions(null);
      setLoadError('');
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setDimensions(null);
    setZoom(MIN_ZOOM);
    setOffset({ x: 0, y: 0 });
    setLoadError('');

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file, open]);

  const updateZoom = useCallback(
    (nextZoom: number) => {
      const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
      setZoom(clampedZoom);
      setOffset((prev) => clampOffset(prev, dimensions, clampedZoom));
    },
    [dimensions],
  );

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dimensions || isPending) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || !dimensions) return;
    const dx = event.clientX - start.pointerX;
    const dy = event.clientY - start.pointerY;
    setOffset(
      clampOffset(
        { x: start.originX + dx, y: start.originY + dy },
        dimensions,
        zoom,
      ),
    );
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture already released
      }
    }
    dragStartRef.current = null;
    setIsDragging(false);
  };

  const handleKeyPan = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!dimensions || isPending) return;
    const step = event.shiftKey ? 20 : 8;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setOffset((prev) => clampOffset({ x: prev.x - step, y: prev.y }, dimensions, zoom));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setOffset((prev) => clampOffset({ x: prev.x + step, y: prev.y }, dimensions, zoom));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setOffset((prev) => clampOffset({ x: prev.x, y: prev.y - step }, dimensions, zoom));
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOffset((prev) => clampOffset({ x: prev.x, y: prev.y + step }, dimensions, zoom));
    }
  };

  async function handleSave() {
    const img = imageRef.current;
    if (!img || !dimensions || isPending) return;

    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = 'rgb(255, 255, 255)';
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

    const baseScale = Math.max(
      VIEWPORT_SIZE / dimensions.width,
      VIEWPORT_SIZE / dimensions.height,
    );
    const renderedWidth = dimensions.width * baseScale * zoom;
    const renderedHeight = dimensions.height * baseScale * zoom;
    const ratio = OUTPUT_SIZE / VIEWPORT_SIZE;

    const drawWidth = renderedWidth * ratio;
    const drawHeight = renderedHeight * ratio;
    const drawX = OUTPUT_SIZE / 2 + offset.x * ratio - drawWidth / 2;
    const drawY = OUTPUT_SIZE / 2 + offset.y * ratio - drawHeight / 2;

    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', 0.9);
    });
    if (!blob) return;

    await onConfirm(blob);
  }

  const baseScale = dimensions
    ? Math.max(
        VIEWPORT_SIZE / dimensions.width,
        VIEWPORT_SIZE / dimensions.height,
      )
    : 1;
  const renderedWidth = dimensions ? dimensions.width * baseScale * zoom : VIEWPORT_SIZE;
  const renderedHeight = dimensions ? dimensions.height * baseScale * zoom : VIEWPORT_SIZE;

  return (
    <ModalDialog
      open={open}
      onClose={onCancel}
      title="Crop profile photo"
      description="Drag to reposition and use the slider to frame your headshot."
      size="sm"
      disableClose={isPending}
      initialFocusRef={cropFrameRef}
      returnFocusTo={returnFocusTo}
    >
      <div className="flex flex-col items-center">
        <div
          ref={cropFrameRef}
          role="application"
          aria-label="Photo crop frame. Use arrow keys or drag to position the image."
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyPan}
          style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
          className={`relative select-none overflow-hidden rounded-lg border border-line bg-ground touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {previewUrl && !loadError && (
            <img
              ref={imageRef}
              src={previewUrl}
              alt="Crop preview"
              draggable={false}
              onLoad={(event) => {
                setDimensions({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                });
              }}
              onError={() => setLoadError('Could not read the selected image.')}
              style={{
                width: `${renderedWidth}px`,
                height: `${renderedHeight}px`,
                maxWidth: 'none',
                left: '50%',
                top: '50%',
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }}
              className="pointer-events-none absolute select-none"
            />
          )}

          {loadError ? (
            <div className="flex h-full items-center justify-center p-4 text-center text-sm text-red">
              {loadError}
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-3 rounded-full border-2 border-white ring-[200px] ring-default-text/35"
            />
          )}
        </div>

        <div className="mt-4 flex w-full max-w-[260px] items-center gap-2.5">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom <= MIN_ZOOM || !dimensions || isPending}
            onClick={() => updateZoom(zoom - 0.15)}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-white text-tertiary transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ZoomOut className="size-4" aria-hidden="true" />
          </button>

          <label htmlFor={zoomId} className="sr-only">
            Photo zoom
          </label>
          <input
            id={zoomId}
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={ZOOM_STEP}
            value={zoom}
            disabled={!dimensions || isPending}
            onChange={(event) => updateZoom(Number(event.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-primary"
          />

          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom >= MAX_ZOOM || !dimensions || isPending}
            onClick={() => updateZoom(zoom + 0.15)}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-white text-tertiary transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ZoomIn className="size-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1.5 font-mono text-xs text-tertiary">
          Zoom · {Math.round(zoom * 100)}%
        </p>
      </div>

      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="button"
          disabled={isPending}
          onClick={onCancel}
          className="inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="button"
          disabled={!dimensions || Boolean(loadError) || isPending}
          onClick={() => void handleSave()}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending && (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          )}
          <span>{isPending ? 'Uploading…' : 'Save photo'}</span>
        </button>
      </div>
    </ModalDialog>
  );
}

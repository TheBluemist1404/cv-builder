import { useCallback } from 'react';

let typstModulePromise: Promise<
  typeof import('@myriaddreamin/typst.ts')
> | null = null;
let typstInitPromise: Promise<typeof import('@myriaddreamin/typst.ts')> | null =
  null;
let compileQueue: Promise<unknown> = Promise.resolve();

function enqueueCompile<T>(task: () => Promise<T>): Promise<T> {
  const next = compileQueue.then(task, task);
  compileQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function isAlreadyInitializedError(error: unknown) {
  return (
    error instanceof Error && error.message.includes('has been initialized')
  );
}

async function configureTypst() {
  typstModulePromise ??= import('@myriaddreamin/typst.ts');
  const [
    typstModule,
    { default: rendererWasmUrl },
    { default: compilerWasmUrl },
  ] = await Promise.all([
    typstModulePromise,
    import('@myriaddreamin/typst-ts-renderer/wasm?url'),
    import('@myriaddreamin/typst-ts-web-compiler/wasm?url'),
  ]);

  const { $typst } = typstModule;

  try {
    $typst.setCompilerInitOptions({
      getModule: () => compilerWasmUrl,
    });
  } catch (error) {
    if (!isAlreadyInitializedError(error)) {
      throw error;
    }
  }

  try {
    $typst.setRendererInitOptions({
      getModule: () => rendererWasmUrl,
    });
  } catch (error) {
    if (!isAlreadyInitializedError(error)) {
      throw error;
    }
  }

  return typstModule;
}

// Ensure singleton across re-renders without bundling Typst into non-editor routes
function ensureTypstConfigured() {
  typstInitPromise ??= configureTypst();
  return typstInitPromise;
}

export interface ExportCvPdfOptions {
  photoBytes?: Uint8Array | null;
}

export function useExportCvPdf() {
  const exportCvPdf = useCallback(
    async (
      typstCode: string,
      options?: ExportCvPdfOptions,
    ): Promise<File | undefined> =>
      enqueueCompile(async () => {
        const { $typst } = await ensureTypstConfigured();
        await $typst.resetShadow();
        if (options?.photoBytes && options.photoBytes.byteLength > 0) {
          await $typst.mapShadow('/profile-photo.jpg', options.photoBytes);
        }
        const pdf = await $typst.pdf({ mainContent: typstCode });

        if (pdf) {
          return new File([new Uint8Array(pdf)], 'pdfFile', {
            type: 'application/pdf',
          });
        }

        return undefined;
      }),
    [],
  );

  return { exportCvPdf };
}

import { createFileRoute } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';

import { Spinner } from '@/ui';

const Editor = lazy(() => import('@/cv/editor/document/Editor'));

function EditorRoute() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-primary-white">
          <Spinner />
        </div>
      }
    >
      <Editor />
    </Suspense>
  );
}

export const Route = createFileRoute('/editor/$cv-id')({ component: EditorRoute });

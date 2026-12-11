import previewImage from '/images/cv-builder/landing-page/preview.png';

import { useNavigate } from '@tanstack/react-router';
import { ArrowRight, CopyPlus, Link2Off, Loader2, LogIn } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { toast } from 'react-toastify';

import { useCloneSharedCv, useSharePreview } from '@/hooks/cv-builder';
import { Navigation, Spinner } from '@/ui';

interface SharePreviewPageProps {
  token: string;
  isAuthenticated: boolean;
  onRequestSignIn?: () => void;
}

function PublicHeader({ onRequestSignIn }: { onRequestSignIn?: () => void }) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-line bg-white">
      <div className="mx-auto flex h-full max-w-[1184px] items-center justify-between px-7 lg:px-12">
        <a
          href="/"
          className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <span className="flex size-[30px] items-center justify-center rounded-md bg-primary font-mono text-[13px] font-semibold text-white">
            CV
          </span>
          <span className="text-base font-semibold text-primary">
            CV Builder
          </span>
        </a>

        {onRequestSignIn && (
          <button
            type="button"
            onClick={onRequestSignIn}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <LogIn className="size-4" aria-hidden="true" />
            <span>Sign in</span>
          </button>
        )}
      </div>
    </header>
  );
}

function AuthenticatedShareCloneButton({
  token,
  copyTitle,
}: {
  token: string;
  copyTitle: string;
}) {
  const navigate = useNavigate();
  const cloneMutation = useCloneSharedCv();

  async function handleClone() {
    try {
      const cloned = await cloneMutation.mutateAsync({
        token,
        title: copyTitle,
      });
      toast.success('CV cloned to your library');
      void navigate({
        to: '/editor/$cv-id',
        params: { 'cv-id': cloned.id },
      });
    } catch {
      toast.error('Failed to clone CV. This share link may have been revoked.');
    }
  }

  return (
    <button
      type="button"
      disabled={cloneMutation.isPending}
      onClick={() => void handleClone()}
      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
    >
      {cloneMutation.isPending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <CopyPlus className="size-4" aria-hidden="true" />
      )}
      <span>
        {cloneMutation.isPending ? 'Cloning…' : 'Clone to My CVs'}
      </span>
    </button>
  );
}

export default function SharePreviewPage({
  token,
  isAuthenticated,
  onRequestSignIn,
}: SharePreviewPageProps) {
  const copyTitleId = useId();
  const { data: preview, isPending, isError } = useSharePreview(token);
  const [copyTitle, setCopyTitle] = useState('');

  useEffect(() => {
    if (!preview) return;
    const baseTitle = preview.title?.trim() || 'Untitled CV';
    setCopyTitle(`Copy of ${baseTitle}`);
  }, [preview]);

  const formattedDate =
    preview?.sharedAt && !Number.isNaN(Date.parse(preview.sharedAt))
      ? new Date(preview.sharedAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : 'Recently';

  return (
    <div className="min-h-screen bg-ground bg-grid-paper">
      {isAuthenticated ? (
        <Navigation />
      ) : (
        <PublicHeader onRequestSignIn={onRequestSignIn} />
      )}

      <main className="mx-auto max-w-[920px] px-6 py-12 lg:py-16">
        {isPending ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-[10px] border border-line bg-white p-8">
            <Spinner size="lg" />
            <p className="font-mono text-xs text-tertiary">
              Loading shared CV preview…
            </p>
          </div>
        ) : isError || !preview ? (
          <div className="mx-auto max-w-md rounded-[10px] border border-line bg-white p-8 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-red/10 text-red">
              <Link2Off className="size-5" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-xl font-semibold text-primary">
              Share link unavailable
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-tertiary">
              This share link may have been revoked by the owner or the CV is no longer available.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              {isAuthenticated ? (
                <a
                  href="/my-cvs"
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  <span>Go to My CVs</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  <LogIn className="size-4" aria-hidden="true" />
                  <span>Sign in</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 rounded-[10px] border border-line bg-white p-6 md:grid-cols-[260px_1fr] md:p-8">
            <div className="mx-auto w-full max-w-[260px]">
              <div className="aspect-[210/297] w-full overflow-hidden rounded-[4px] bg-white ring-1 ring-paper-ring">
                {preview.thumbnailUrl ? (
                  <img
                    src={preview.thumbnailUrl}
                    alt={`${preview.title} preview`}
                    onError={(event) => {
                      if (event.currentTarget.src !== previewImage) {
                        event.currentTarget.src = previewImage;
                      }
                    }}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col justify-between bg-ground p-5">
                    <div className="space-y-2.5 pt-2">
                      <div className="h-2.5 w-1/2 rounded-full bg-line" />
                      <div className="h-2 w-full rounded-full bg-line" />
                      <div className="h-2 w-5/6 rounded-full bg-line" />
                      <div className="h-2 w-2/3 rounded-full bg-line" />
                    </div>
                    <span className="self-center font-mono text-xs text-tertiary">
                      Preview pending
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex min-w-0 flex-col justify-between gap-6">
              <div>
                <p className="font-mono text-xs font-medium uppercase tracking-wider text-tertiary">
                  Shared CV · {formattedDate}
                </p>
                <h1 className="mt-2 break-words text-[26px] font-semibold leading-tight tracking-[-0.02em] text-primary">
                  {preview.title}
                </h1>
                <p
                  className={`mt-2.5 text-[15px] leading-relaxed text-tertiary ${
                    preview.description ? '' : 'italic'
                  }`}
                >
                  {preview.description || 'No description provided'}
                </p>
                <p className="mt-4 rounded-md border border-line bg-ground px-3.5 py-2.5 text-xs leading-relaxed text-tertiary">
                  Cloning creates an independent, editable CV in your workspace. You can customize every section and choose another layout anytime.
                </p>
              </div>

              <div className="space-y-3 border-t border-line pt-5">
                {isAuthenticated ? (
                  <>
                    <div className="flex flex-col">
                      <label
                        htmlFor={copyTitleId}
                        className="text-[13px] font-semibold text-tertiary"
                      >
                        Title for your copy
                      </label>
                      <input
                        id={copyTitleId}
                        type="text"
                        maxLength={120}
                        value={copyTitle}
                        onChange={(event) => setCopyTitle(event.target.value)}
                        className="mt-1.5 h-10 w-full rounded-md border border-line-strong bg-white px-3 text-sm text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45"
                      />
                    </div>
                    <AuthenticatedShareCloneButton
                      token={token}
                      copyTitle={copyTitle}
                    />
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={onRequestSignIn}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:w-auto"
                  >
                    <LogIn className="size-4" aria-hidden="true" />
                    <span>Sign in to clone</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

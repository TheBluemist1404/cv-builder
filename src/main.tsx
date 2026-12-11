import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './index.css';
import { auth } from './auth';
import SharePreviewPage from './cv/share/SharePreviewPage';
import { routeTree } from './routeTree.gen';

const router = createRouter({ routeTree });

function SignIn({
  subtitle = 'Sign in to continue to your CVs.',
  onCancel,
}: {
  subtitle?: string;
  onCancel?: () => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const username = String(form.get('username') ?? '').trim();
    const password = String(form.get('password') ?? '');
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/v1/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) {
        setError(
          response.status === 401
            ? 'Invalid username or password.'
            : 'Unable to sign in.',
        );
        return;
      }
      const session = await response.json();
      auth.signIn(session.token);
    } catch {
      setError('Unable to reach server.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-ground bg-grid-paper px-4 py-12">
      <div className="w-full max-w-sm rounded-[10px] border border-line bg-white p-8">
        <div className="flex items-center gap-2.5">
          <span className="flex size-[30px] items-center justify-center rounded-md bg-primary font-mono text-[13px] font-semibold text-white">
            CV
          </span>
        </div>

        <h1 className="mt-4 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-primary">
          CV Builder
        </h1>
        <p className="mt-1.5 text-[15px] text-tertiary">
          {subtitle}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="flex flex-col">
            <label
              htmlFor="username"
              className="text-[13px] font-semibold text-tertiary"
            >
              Username
            </label>
            <input
              id="username"
              name="username"
              autoComplete="username"
              required
              className="mt-1.5 h-10 w-full rounded-md border border-line-strong bg-white px-3 text-base text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45"
            />
          </div>

          <div className="flex flex-col">
            <label
              htmlFor="password"
              className="text-[13px] font-semibold text-tertiary"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              aria-invalid={Boolean(error)}
              className="mt-1.5 h-10 w-full rounded-md border border-line-strong bg-white px-3 text-base text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45 aria-[invalid=true]:border-red"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-red/35 bg-red/[.08] px-3 py-2.5 text-sm text-default-text"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0 text-red"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            aria-busy={busy}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 ease-out hover:bg-primary-hover active:bg-primary-darken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-btn-disabled disabled:text-tertiary"
          >
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            <span>{busy ? 'Signing in…' : 'Sign in'}</span>
          </button>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex h-9 w-full items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Back to shared CV preview
            </button>
          )}
        </form>
      </div>
    </main>
  );
}

function AppToastContainer() {
  if (typeof document === 'undefined') return null;
  return createPortal(<ToastContainer position="bottom-right" />, document.body);
}

function Workspace() {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <AppToastContainer />
    </QueryClientProvider>
  );
}

function App() {
  const token = useSyncExternalStore(auth.subscribe, auth.getToken);
  const [publicClient] = useState(() => new QueryClient());
  const [showSignInForShare, setShowSignInForShare] = useState(false);

  if (token) {
    return <Workspace />;
  }

  const shareMatch =
    typeof window !== 'undefined'
      ? window.location.pathname.match(/^\/share\/([^/]+)\/?$/)
      : null;

  if (shareMatch && !showSignInForShare) {
    let shareToken = shareMatch[1];
    try {
      shareToken = decodeURIComponent(shareToken);
    } catch {
      // keep raw segment if malformed encoding
    }

    return (
      <QueryClientProvider client={publicClient}>
        <SharePreviewPage
          token={shareToken}
          isAuthenticated={false}
          onRequestSignIn={() => setShowSignInForShare(true)}
        />
        <AppToastContainer />
      </QueryClientProvider>
    );
  }

  return shareMatch ? (
    <SignIn
      subtitle="Sign in to clone this CV into your workspace."
      onCancel={() => setShowSignInForShare(false)}
    />
  ) : (
    <SignIn />
  );
}

createRoot(document.getElementById('root')!).render(<App />);

import { useId, useState, useSyncExternalStore, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './index.css';
import { auth, type AuthUser } from './auth';
import { resolveApiUrl } from './config';
import SharePreviewPage from './cv/share/SharePreviewPage';
import { routeTree } from './routeTree.gen';
import { SegmentedControl } from './ui';

const router = createRouter({ routeTree });

type AuthMode = 'signin' | 'register';

const INPUT_CLASS =
  'mt-1.5 h-10 w-full rounded-md border border-line-strong bg-white px-3 text-base text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45 aria-[invalid=true]:border-red';

async function extractErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(data?.message) && data.message.length > 0) {
      return String(data.message[0]);
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message.trim();
    }
  } catch {
    // Ignore non-JSON error responses
  }
  return fallback;
}

function AuthScreen({
  subtitle,
  onCancel,
}: {
  subtitle?: string;
  onCancel?: () => void;
}) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const signInPanelId = useId();
  const registerPanelId = useId();
  const identifierId = useId();
  const signInPasswordId = useId();
  const nameId = useId();
  const emailId = useId();
  const registerPasswordId = useId();
  const passwordHintId = useId();
  const confirmPasswordId = useId();

  const displaySubtitle =
    subtitle ??
    (mode === 'signin'
      ? 'Sign in to continue to your CVs.'
      : 'Create an account to start building your CVs.');

  function handleModeChange(nextMode: string) {
    if (busy) return;
    setMode(nextMode as AuthMode);
    setError('');
  }

  async function submitSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const identifier = String(form.get('identifier') ?? '').trim();
    const password = String(form.get('password') ?? '');

    setBusy(true);
    setError('');
    try {
      const response = await fetch(resolveApiUrl('/v1/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      if (!response.ok) {
        const fallback =
          response.status === 401
            ? 'Invalid email/username or password.'
            : 'Unable to sign in.';
        setError(await extractErrorMessage(response, fallback));
        return;
      }
      const session = (await response.json()) as {
        token?: string;
        user?: AuthUser;
      };
      if (!session?.token) {
        setError('Unable to sign in.');
        return;
      }
      auth.signIn(session.token, session.user);
    } catch {
      setError('Unable to reach server.');
    } finally {
      setBusy(false);
    }
  }

  async function submitRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const confirmPassword = String(form.get('confirmPassword') ?? '');

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const response = await fetch(resolveApiUrl('/v1/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          ...(name ? { name } : {}),
        }),
      });
      if (!response.ok) {
        const fallback =
          response.status === 409
            ? 'An account with this email already exists.'
            : 'Unable to create account.';
        setError(await extractErrorMessage(response, fallback));
        return;
      }
      const session = (await response.json()) as {
        token?: string;
        user?: AuthUser;
      };
      if (!session?.token) {
        setError('Unable to create account.');
        return;
      }
      auth.signIn(session.token, session.user);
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
          {displaySubtitle}
        </p>

        <SegmentedControl
          ariaLabel="Authentication mode"
          variant="muted"
          value={mode}
          onChange={handleModeChange}
          className="mt-5 w-full [&>button]:flex-1 [&>button]:justify-center"
          options={[
            { id: 'signin', label: 'Sign in', ariaControls: signInPanelId },
            {
              id: 'register',
              label: 'Create account',
              ariaControls: registerPanelId,
            },
          ]}
        />

        <form
          key={mode}
          id={mode === 'signin' ? signInPanelId : registerPanelId}
          role="tabpanel"
          onSubmit={mode === 'signin' ? submitSignIn : submitRegister}
          className="mt-5 space-y-4"
        >
          {mode === 'signin' ? (
            <>
              <div className="flex flex-col">
                <label
                  htmlFor={identifierId}
                  className="text-[13px] font-semibold text-tertiary"
                >
                  Email or username
                </label>
                <input
                  id={identifierId}
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  required
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex flex-col">
                <label
                  htmlFor={signInPasswordId}
                  className="text-[13px] font-semibold text-tertiary"
                >
                  Password
                </label>
                <input
                  id={signInPasswordId}
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  aria-invalid={Boolean(error)}
                  className={INPUT_CLASS}
                />
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col">
                <label
                  htmlFor={nameId}
                  className="text-[13px] font-semibold text-tertiary"
                >
                  Name (optional)
                </label>
                <input
                  id={nameId}
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Ada Lovelace"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex flex-col">
                <label
                  htmlFor={emailId}
                  className="text-[13px] font-semibold text-tertiary"
                >
                  Email
                </label>
                <input
                  id={emailId}
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex flex-col">
                <label
                  htmlFor={registerPasswordId}
                  className="text-[13px] font-semibold text-tertiary"
                >
                  Password
                </label>
                <input
                  id={registerPasswordId}
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  placeholder="At least 8 characters"
                  aria-describedby={passwordHintId}
                  aria-invalid={Boolean(error)}
                  className={INPUT_CLASS}
                />
                <p id={passwordHintId} className="mt-1 text-xs text-tertiary">
                  At least 8 characters
                </p>
              </div>

              <div className="flex flex-col">
                <label
                  htmlFor={confirmPasswordId}
                  className="text-[13px] font-semibold text-tertiary"
                >
                  Confirm password
                </label>
                <input
                  id={confirmPasswordId}
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  aria-invalid={Boolean(error)}
                  className={INPUT_CLASS}
                />
              </div>
            </>
          )}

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
            {busy && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {mode === 'signin'
                ? busy
                  ? 'Signing in…'
                  : 'Sign in'
                : busy
                  ? 'Creating account…'
                  : 'Create account'}
            </span>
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
    <AuthScreen
      subtitle="Sign in or create an account to clone this CV into your workspace."
      onCancel={() => setShowSignInForShare(false)}
    />
  ) : (
    <AuthScreen />
  );
}

createRoot(document.getElementById('root')!).render(<App />);

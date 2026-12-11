export type AuthUser = {
  id: string;
  email: string;
  name: string;
  isManager: boolean;
};

export interface BrowserAuth {
  getToken(): string | null;
  getUser(): AuthUser | null;
  signIn(token: string, user?: AuthUser | null): void;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

const TOKEN_KEY = 'cv-builder.session-token';
const USER_KEY = 'cv-builder.session-user';
const LEGACY_TOKEN_KEY = 'cv-builder.password-session';
const listeners = new Set<() => void>();

function readInitialToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const existing = window.localStorage.getItem(TOKEN_KEY);
    if (existing) return existing;

    const legacy = window.sessionStorage.getItem(LEGACY_TOKEN_KEY);
    if (legacy) {
      window.localStorage.setItem(TOKEN_KEY, legacy);
      window.sessionStorage.removeItem(LEGACY_TOKEN_KEY);
      return legacy;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function parseUser(raw: string | null): AuthUser | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const candidate = parsed as Partial<AuthUser>;
      if (typeof candidate.id === 'string' && typeof candidate.email === 'string') {
        return {
          id: candidate.id,
          email: candidate.email,
          name: typeof candidate.name === 'string' ? candidate.name : '',
          isManager: Boolean(candidate.isManager),
        };
      }
    }
  } catch {
    // Ignore malformed stored user JSON
  }
  return null;
}

function readInitialUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    const user = parseUser(raw);
    if (raw && !user) {
      window.localStorage.removeItem(USER_KEY);
    }
    return user;
  } catch {
    return null;
  }
}

let currentToken: string | null = readInitialToken();
let currentUser: AuthUser | null = currentToken ? readInitialUser() : null;

function notify() {
  listeners.forEach((listener) => listener());
}

function setSession(token: string | null, user?: AuthUser | null) {
  currentToken = token;
  currentUser = token && user ? user : null;

  if (typeof window !== 'undefined') {
    try {
      if (token) {
        window.localStorage.setItem(TOKEN_KEY, token);
      } else {
        window.localStorage.removeItem(TOKEN_KEY);
      }

      if (currentUser) {
        window.localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
      } else {
        window.localStorage.removeItem(USER_KEY);
      }

      window.sessionStorage.removeItem(LEGACY_TOKEN_KEY);
    } catch {
      // Ignore storage write errors
    }
  }

  notify();
}

export const auth: BrowserAuth = {
  getToken: () => currentToken,
  getUser: () => currentUser,
  signIn: (token: string, user?: AuthUser | null) => setSession(token, user),
  clear: () => setSession(null, null),
  subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

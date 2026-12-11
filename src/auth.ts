export interface BrowserAuth {
  getToken(): string | null;
  signIn(token: string): void;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

const key = 'cv-builder.password-session';
const listeners = new Set<() => void>();

function setToken(token: string | null) {
  if (token) sessionStorage.setItem(key, token);
  else sessionStorage.removeItem(key);
  listeners.forEach(listener => listener());
}

export const auth: BrowserAuth = {
  getToken: () => sessionStorage.getItem(key),
  signIn: setToken,
  clear: () => setToken(null),
  subscribe(listener) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

import { create } from 'zustand';
import { isAppTokenClaims, isPlausibleExpiry, localExpiry, type AppTokenClaims } from '@/lib/wp-auth';

const SESSION_KEY = 'curriculr-auth-session';

/** A token is valid only together with the WordPress address that issued it. */
export interface AuthSession {
  token: string;
  claims: AppTokenClaims;
  baseUrl: string;
  /** End of the session in seconds, by the clock of this computer; see localExpiry. */
  expiresAt: number;
}

function saveSession(session: AuthSession): void {
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* storage blocked */ }
}

function clearSession(): void {
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}

function parseSession(raw: string): AuthSession | null {
  try {
    const { token, claims, baseUrl, expiresAt } = (JSON.parse(raw) ?? {}) as Record<string, unknown>;
    if (typeof token !== 'string' || !token || typeof baseUrl !== 'string' || !baseUrl) return null;
    return isAppTokenClaims(claims) && isPlausibleExpiry(expiresAt) ? { token, claims, baseUrl, expiresAt } : null;
  } catch {
    return null;
  }
}

/** The stored session. Anything unusable (expired, incomplete, without address) is deleted. */
export function loadSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = parseSession(raw);
    if (!session) clearSession();
    return session;
  } catch {
    return null;
  }
}

interface AuthStore {
  status: 'unauthenticated' | 'authenticated';
  token: string | null;
  claims: AppTokenClaims | null;
  /** Address of the login. To send the token, use wpAccess in wp-session.ts. */
  baseUrl: string | null;
  expiresAt: number | null;
  /** Starts a session with a token that WordPress has just issued. */
  setToken(token: string, claims: AppTokenClaims, baseUrl: string): void;
  /** Goes on with a stored session, which keeps its end. */
  resume(session: AuthSession): void;
  logout(): void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: 'unauthenticated',
  token: null,
  claims: null,
  baseUrl: null,
  expiresAt: null,
  setToken(token, claims, baseUrl) {
    const session = { token, claims, baseUrl, expiresAt: localExpiry(claims) };
    saveSession(session);
    set({ status: 'authenticated', ...session });
  },
  resume(session) {
    set({ status: 'authenticated', ...session });
  },
  logout() {
    clearSession();
    set({ status: 'unauthenticated', token: null, claims: null, baseUrl: null, expiresAt: null });
  },
}));

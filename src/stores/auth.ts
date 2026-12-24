import { create } from 'zustand';
import { isAppTokenClaims, isExpired, type AppTokenClaims } from '@/lib/wp-auth';

const SESSION_KEY = 'curriculr-auth-session';

/** A token is valid only together with the WordPress address that issued it. */
export interface AuthSession {
  token: string;
  claims: AppTokenClaims;
  baseUrl: string;
}

function saveSession(session: AuthSession): void {
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* storage blocked */ }
}

function clearSession(): void {
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}

function parseSession(raw: string): AuthSession | null {
  try {
    const { token, claims, baseUrl } = (JSON.parse(raw) ?? {}) as Record<string, unknown>;
    if (typeof token !== 'string' || !token || typeof baseUrl !== 'string' || !baseUrl) return null;
    return isAppTokenClaims(claims) && !isExpired(claims) ? { token, claims, baseUrl } : null;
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
  setToken(token: string, claims: AppTokenClaims, baseUrl: string): void;
  logout(): void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: 'unauthenticated',
  token: null,
  claims: null,
  baseUrl: null,
  setToken(token, claims, baseUrl) {
    saveSession({ token, claims, baseUrl });
    set({ status: 'authenticated', token, claims, baseUrl });
  },
  logout() {
    clearSession();
    set({ status: 'unauthenticated', token: null, claims: null, baseUrl: null });
  },
}));

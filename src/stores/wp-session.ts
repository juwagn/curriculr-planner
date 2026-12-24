import { toast } from 'sonner';
import { isSameServer } from '@/lib/wp-address';
import { isExpired } from '@/lib/wp-auth';
import { iservLogout } from '@/lib/wp-auth-actions';
import { ADDRESS_CHANGED, NOT_LOGGED_IN, SESSION_EXPIRED, type RefusalReason } from '@/lib/wp-messages';
import type { WpSyncConfig } from '@/lib/wp-sync-config';
import { useAuthStore } from './auth';

export type WpAccess =
  | { ok: true; config: WpSyncConfig; token: string }
  | { ok: false; message: string; reason?: RefusalReason };

/**
 * The only source of address and token for requests to WordPress: the token goes nowhere but to
 * the address where the user logged in, and never after it expired. Ends a session that no longer fits.
 */
export function wpAccess(config: WpSyncConfig): WpAccess {
  const { token, baseUrl, expiresAt } = useAuthStore.getState();
  if (!token) return { ok: false, message: NOT_LOGGED_IN };
  if (expiresAt === null || isExpired(expiresAt)) {
    useAuthStore.getState().logout();
    return { ok: false, message: SESSION_EXPIRED, reason: 'expired' };
  }
  if (!baseUrl || !isSameServer(baseUrl, config.baseUrl)) {
    endSessionIfMoved(config.baseUrl);
    return { ok: false, message: ADDRESS_CHANGED, reason: 'expired' };
  }
  return { ok: true, config, token };
}

/** Logs out here at once and tells WordPress at the address of the login. */
export function logoutFromWp(): void {
  const { token, baseUrl, expiresAt, logout } = useAuthStore.getState();
  logout();
  if (token && baseUrl && expiresAt !== null && !isExpired(expiresAt)) void iservLogout(baseUrl, token);
}

/** Logs out, with a message, if the settings now name another WordPress than the login. */
export function endSessionIfMoved(currentBaseUrl: string): void {
  const { token, baseUrl } = useAuthStore.getState();
  if (!token || (baseUrl && isSameServer(baseUrl, currentBaseUrl))) return;
  logoutFromWp();
  toast.info(ADDRESS_CHANGED, { id: 'wp-session' });
}

/**
 * Logs out when WordPress no longer accepts `token`, so that the header offers the login again.
 * A missing permission is no reason to log out. A login made meanwhile stays.
 */
export function endSessionIfExpired(reason: RefusalReason | undefined, token: string): void {
  const auth = useAuthStore.getState();
  if (reason === 'expired' && auth.token === token) auth.logout();
}

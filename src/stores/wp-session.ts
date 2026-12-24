import { useAuthStore } from './auth';
import type { RefusalReason } from '@/lib/wp-messages';

/**
 * Logs out when WordPress no longer accepts `token`, so that the header offers the login again.
 * A missing permission is no reason to log out. A login made meanwhile stays.
 */
export function endSessionIfExpired(reason: RefusalReason | undefined, token: string): void {
  const auth = useAuthStore.getState();
  if (reason === 'expired' && auth.token === token) auth.logout();
}

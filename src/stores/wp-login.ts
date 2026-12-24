import { toast } from 'sonner';
import { takeLoginAddress, takeVerifier } from '@/lib/login-binding';
import { describeLoginError, LOGIN_FAILED, LOGIN_MOVED } from '@/lib/login-messages';
import { isSameServer } from '@/lib/wp-address';
import { exchangeToken } from '@/lib/wp-auth';
import { loadWpConfig } from '@/lib/wp-sync-config';
import { loadSession, useAuthStore } from './auth';
import { endSessionIfMoved } from './wp-session';

/** decodeURIComponent throws on malformed input. */
function decodeHashValue(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Takes up the session of this tab after a reload, if it belongs to the current address. */
export function restoreSession(): void {
  const session = loadSession();
  if (!session) return;
  useAuthStore.getState().setToken(session.token, session.claims, session.baseUrl);
  endSessionIfMoved(loadWpConfig().baseUrl);
}

/**
 * Completes a return from IServ: #auth=<one-time code> or #auth_error=<code>. The address bar and
 * the login binding are cleared before anything else, so that a reload cannot repeat it. Never throws.
 */
export async function finishLogin(): Promise<void> {
  const { hash, pathname, search } = window.location;
  const failed = hash.startsWith('#auth_error=');
  if (!failed && !hash.startsWith('#auth=')) return;
  history.replaceState({}, '', pathname + search);
  const verifier = takeVerifier();
  const baseUrl = takeLoginAddress();
  const value = decodeHashValue(hash.slice(hash.indexOf('=') + 1));

  if (failed) {
    // Without a login from this tab there is nothing to report.
    if (verifier) toast.error(describeLoginError(value));
    return;
  }
  if (!verifier) {
    toast.error('Diese Anmeldung wurde nicht in diesem Tab begonnen. Bitte melden Sie sich erneut an.');
    return;
  }
  const isCurrent = () => baseUrl !== null && isSameServer(baseUrl, loadWpConfig().baseUrl);
  if (!baseUrl || !isCurrent()) {
    toast.error(LOGIN_MOVED);
    return;
  }
  const result = await exchangeToken(baseUrl, value, verifier);
  if (!result) toast.error(LOGIN_FAILED);
  else if (!isCurrent()) toast.error(LOGIN_MOVED);
  else useAuthStore.getState().setToken(result.token, result.claims, baseUrl);
}

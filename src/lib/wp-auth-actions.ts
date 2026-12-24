import { toast } from 'sonner';
import { createLoginChallenge, rememberLoginAddress } from './login-binding';
import { ADDRESS_NOT_STORED } from './login-messages';
import { apiBase, isSameServer, normalizeBaseUrl, WP_TIMEOUT_MS } from './wp-address';
import { BAD_URL } from './wp-messages';
import { loadWpConfig } from './wp-sync-config';

type FetchLike = typeof fetch;

/** URL that starts the IServ SSO redirect dance. */
export function iservLoginUrl(baseUrl: string, challenge: string): string {
  return `${apiBase(baseUrl)}/auth/login?challenge=${encodeURIComponent(challenge)}`;
}

/**
 * Binds the login to this tab and this address, then navigates to IServ. Without a binding the
 * login does not start; the message lives here so that every caller shows it.
 */
export async function startIservLogin(
  baseUrl: string,
  location: Pick<Location, 'assign'> = window.location,
): Promise<void> {
  try {
    apiBase(baseUrl);
  } catch {
    toast.error(BAD_URL);
    return;
  }
  // The login leaves this page. What was not stored is gone afterwards, and the login could not finish.
  if (!isSameServer(loadWpConfig().baseUrl, baseUrl)) {
    toast.error(ADDRESS_NOT_STORED);
    return;
  }
  const challenge = await createLoginChallenge();
  if (!challenge || !rememberLoginAddress(normalizeBaseUrl(baseUrl))) {
    toast.error(
      'Anmeldung nicht möglich. Bitte öffnen Sie die Seite über https und erlauben Sie im Browser das Speichern von Websitedaten.',
    );
    return;
  }
  location.assign(iservLoginUrl(baseUrl, challenge));
}

/** Best-effort server-side logout. Never throws. Use logoutFromWp, which knows the right address. */
export async function iservLogout(
  baseUrl: string,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  try {
    await fetchImpl(`${apiBase(baseUrl)}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'error',
      signal: AbortSignal.timeout(WP_TIMEOUT_MS),
    });
  } catch {
    /* offline / ignore — local logout already happened */
  }
}

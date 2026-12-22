import { toast } from 'sonner';
import { createLoginChallenge } from './login-binding';

type FetchLike = typeof fetch;

function apiBase(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '') + '/wp-json/curriculr/v1';
}

/** URL that starts the IServ SSO redirect dance. */
export function iservLoginUrl(baseUrl: string, challenge: string): string {
  return `${apiBase(baseUrl)}/auth/login?challenge=${encodeURIComponent(challenge)}`;
}

/**
 * Binds the login to this tab, then navigates to IServ. Without a binding the
 * login does not start; the message lives here so that every caller shows it.
 */
export async function startIservLogin(
  baseUrl: string,
  location: Pick<Location, 'assign'> = window.location,
): Promise<void> {
  const challenge = await createLoginChallenge();
  if (!challenge) {
    toast.error(
      'Anmeldung nicht möglich. Bitte öffnen Sie die Seite über https und erlauben Sie im Browser das Speichern von Websitedaten.',
    );
    return;
  }
  location.assign(iservLoginUrl(baseUrl, challenge));
}

/** Best-effort server-side logout. Never throws. */
export async function iservLogout(
  baseUrl: string,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  try {
    await fetchImpl(`${apiBase(baseUrl)}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    /* offline / ignore — local logout already happened */
  }
}

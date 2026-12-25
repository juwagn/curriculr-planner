/**
 * Binds a login to the browser tab that started it (PKCE S256, RFC 7636).
 * The verifier stays in this tab's sessionStorage; only its hash leaves the tab
 * when the login starts. Never log it or put it in localStorage or a URL.
 */
export const VERIFIER_KEY = 'curriculr-planner:login-verifier';

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

/**
 * Stores a fresh verifier (replacing any previous one) and returns its challenge.
 * Returns null if the browser cannot provide the binding; the login must not start then.
 */
export async function createLoginChallenge(): Promise<string | null> {
  try {
    sessionStorage.removeItem(VERIFIER_KEY);
    const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const challenge = await challengeFor(verifier);
    sessionStorage.setItem(VERIFIER_KEY, verifier);
    return sessionStorage.getItem(VERIFIER_KEY) === verifier ? challenge : null;
  } catch {
    return null;
  }
}

/** Reads and deletes the verifier. Null if this tab did not start a login. */
export function takeVerifier(): string | null {
  try {
    const verifier = sessionStorage.getItem(VERIFIER_KEY);
    sessionStorage.removeItem(VERIFIER_KEY);
    return verifier || null;
  } catch {
    return null;
  }
}

export const LOGIN_ADDRESS_KEY = 'curriculr-planner:login-address';

/** Stores where this tab's login starts: the code that comes back may go to that address only. */
export function rememberLoginAddress(baseUrl: string): boolean {
  try {
    sessionStorage.setItem(LOGIN_ADDRESS_KEY, baseUrl);
    return sessionStorage.getItem(LOGIN_ADDRESS_KEY) === baseUrl;
  } catch {
    return false;
  }
}

/** Reads and deletes the address of the login. */
export function takeLoginAddress(): string | null {
  try {
    const baseUrl = sessionStorage.getItem(LOGIN_ADDRESS_KEY);
    sessionStorage.removeItem(LOGIN_ADDRESS_KEY);
    return baseUrl || null;
  } catch {
    return null;
  }
}

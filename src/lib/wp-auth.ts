import { apiBase } from './wp-address';

export interface AppTokenClaims {
  sub: string;
  name: string;
  groups: string[];
  exp: number;
  iat?: number;
  iss?: string;
  aud?: string;
}

/** Codes live for a minute only, so there is no point in waiting longer. */
const EXCHANGE_TIMEOUT_MS = 15_000;

export type FetchLike = typeof fetch;

export function isAppTokenClaims(v: unknown): v is AppTokenClaims {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Record<string, unknown>;
  return (
    typeof c.sub === 'string' &&
    typeof c.name === 'string' &&
    Array.isArray(c.groups) &&
    (c.groups as unknown[]).every((g) => typeof g === 'string') &&
    typeof c.exp === 'number' &&
    typeof c.iat === 'number' &&
    typeof c.iss === 'string' &&
    typeof c.aud === 'string'
  );
}

const MAX_LIFETIME_S = 12 * 60 * 60;

const nowInSeconds = (): number => Date.now() / 1000;

/** How long WordPress lets the token live, in seconds. 0 if the token does not say anything usable. */
function lifetime({ iat, exp }: AppTokenClaims): number {
  const seconds = exp - (iat ?? NaN);
  return seconds > 0 ? Math.min(seconds, MAX_LIFETIME_S) : 0;
}

/**
 * End of a login that is made now, by the clock of this computer. That clock may be wrong, so it is
 * never compared with `exp`, which follows the clock of WordPress. WordPress has the last word (401).
 */
export function localExpiry(claims: AppTokenClaims): number {
  return nowInSeconds() + lifetime(claims);
}

export function isExpired(expiresAt: number): boolean {
  return !(expiresAt > nowInSeconds());
}

/** False for a stored end that no login could have: stored wrongly, or the clock was set back far. */
export function isPlausibleExpiry(expiresAt: unknown): expiresAt is number {
  return typeof expiresAt === 'number' && !isExpired(expiresAt) && expiresAt <= nowInSeconds() + MAX_LIFETIME_S;
}

function decodeJwtClaims(jwt: string): AppTokenClaims | null {
  const parts = jwt.split('.');
  if (parts.length !== 3) return null;
  try {
    const padded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    // atob yields one character per byte; the content is UTF-8.
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return isAppTokenClaims(parsed) && lifetime(parsed) > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function exchangeToken(
  baseUrl: string,
  exchangeCode: string,
  verifier: string,
  fetchImpl: FetchLike = fetch,
): Promise<{ token: string; claims: AppTokenClaims } | null> {
  try {
    const res = await fetchImpl(`${apiBase(baseUrl)}/auth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exchange: exchangeCode, verifier }),
      redirect: 'error',
      signal: AbortSignal.timeout(EXCHANGE_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = await res.json() as Record<string, unknown>;
    const token = typeof data.token === 'string' ? data.token : null;
    if (!token) return null;
    const claims = decodeJwtClaims(token);
    if (!claims) return null;
    return { token, claims };
  } catch {
    return null;
  }
}

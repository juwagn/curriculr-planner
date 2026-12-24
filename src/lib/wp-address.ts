import { BAD_URL } from './wp-messages';

/** Generous: a large plan on a slow school connection takes its time. */
export const WP_TIMEOUT_MS = 30_000;

/**
 * One spelling per address: no spaces, no trailing slash, scheme and host in lower case, https://
 * if no scheme was typed. Whether the address may be used is up to apiBase.
 */
export function normalizeBaseUrl(url: string): string {
  const text = url.trim().replace(/\/+$/, '');
  // "host:8080" has a port, "name:..." a scheme or credentials.
  const complete = text === '' || /^[^/?#]*:(?!\d)/.test(text) ? text : `https://${text}`;
  return complete.replace(/^[a-z]+:\/\/[^/]*/i, (origin) => origin.toLowerCase());
}

export function isSameServer(a: string, b: string): boolean {
  return normalizeBaseUrl(a) === normalizeBaseUrl(b);
}

function parseUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** http only for a WordPress on this computer, and only in the development build. */
function isSecure(url: URL): boolean {
  if (url.protocol === 'https:') return true;
  return import.meta.env.DEV && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
}

/**
 * Address of the plugin's REST interface. Every request and the login go through here; throws
 * BAD_URL for an address that must not be used.
 */
export function apiBase(baseUrl: string): string {
  const address = normalizeBaseUrl(baseUrl);
  // The characters are checked as well: URL accepts "https://host?" and reports no query.
  const url = /^https?:\/\/[^/?#@\\\s][^?#@\\\s]*$/.test(address) ? parseUrl(address) : null;
  if (!url || !isSecure(url)) throw new Error(BAD_URL);
  return `${address}/wp-json/curriculr/v1`;
}

/** The URL if it lies on the own WordPress, else undefined. WordPress may add or leave out "www.". */
export function ownUrl(url: unknown, baseUrl: string): string | undefined {
  const target = typeof url === 'string' ? parseUrl(url) : null;
  const own = parseUrl(normalizeBaseUrl(baseUrl));
  if (!target || !own || !isSecure(target) || target.username || target.password) return undefined;
  const site = ({ protocol, host }: URL) => `${protocol}//${host.replace(/^www\./, '')}`;
  return site(target) === site(own) ? (url as string) : undefined;
}

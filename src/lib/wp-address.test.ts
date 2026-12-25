import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiBase, isSameServer, normalizeBaseUrl, ownUrl } from './wp-address';

afterEach(() => vi.unstubAllEnvs());

describe('normalizeBaseUrl', () => {
  it.each([
    ['schule.example', 'https://schule.example'],
    [' Schule.Example/wp/ ', 'https://schule.example/wp'],
    ['schule.example:8443', 'https://schule.example:8443'],
    ['HTTPS://Schule.Example//', 'https://schule.example'],
    ['http://schule.example', 'http://schule.example'],
    ['', ''],
  ])('%j becomes %j', (input, expected) => expect(normalizeBaseUrl(input)).toBe(expected));

  it('an address stored without scheme is still the same server', () => {
    expect(isSameServer('schule.example', 'https://schule.example')).toBe(true);
    expect(isSameServer('https://schule.example', 'http://schule.example')).toBe(false);
  });
});

describe('apiBase', () => {
  it('returns the interface of the plugin', () => {
    expect(apiBase('https://schule.example/wp/')).toBe('https://schule.example/wp/wp-json/curriculr/v1');
  });

  it.each([
    '', 'http://schule.example', 'http:/schule.example', 'https:/schule.example', 'ftp://schule.example', 'javascript:alert(1)',
    'https://user:pw@schule.example', 'user:pw@schule.example', 'https://user@schule.example',
    'https://schule.example?x', 'https://schule.example/#a', 'https://', 'https://schule .example',
  ])('refuses %j', (address) => expect(() => apiBase(address)).toThrow(/https:\/\//));

  it('allows http for this computer during development only', () => {
    for (const address of ['http://localhost:8080', 'http://127.0.0.1']) {
      expect(apiBase(address)).toBe(`${address}/wp-json/curriculr/v1`);
    }
    expect(() => apiBase('http://localhost.example')).toThrow();
    vi.stubEnv('DEV', false);
    for (const address of ['http://localhost:8080', 'http://127.0.0.1']) expect(() => apiBase(address)).toThrow();
  });
});

describe('ownUrl', () => {
  it('accepts the own host, with or without www', () => {
    expect(ownUrl('https://schule.example/f.ics', 'https://schule.example/wp')).toBe('https://schule.example/f.ics');
    expect(ownUrl('https://www.schule.example/f.ics', 'https://schule.example')).toBe('https://www.schule.example/f.ics');
  });

  it.each([
    'https://fremd.example/f.ics', 'https://schule.example.fremd.test/f.ics', 'https://schule.example@fremd.test/f.ics',
    'https://x@schule.example/f.ics', 'https://schule.example:444/f.ics', 'http://schule.example/f.ics', 'javascript:alert(1)', '/f.ics', '', null, 7,
  ])('refuses %j', (url) => expect(ownUrl(url, 'https://schule.example')).toBeUndefined());

  it('refuses everything without a usable address', () => expect(ownUrl('https://schule.example/f.ics', '')).toBeUndefined());
});

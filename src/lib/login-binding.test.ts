import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VERIFIER_KEY, challengeFor, createLoginChallenge, rememberLoginAddress, takeLoginAddress, takeVerifier } from './login-binding';

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('challengeFor', () => {
  it('matches the RFC 7636 example', async () => {
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });
});

describe('createLoginChallenge', () => {
  it('stores a 43 character verifier in sessionStorage only and returns its challenge', async () => {
    const challenge = await createLoginChallenge();
    const verifier = sessionStorage.getItem(VERIFIER_KEY)!;
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).toBe(await challengeFor(verifier));
    expect(localStorage.length).toBe(0);
  });

  it('overwrites the previous verifier on a new start', async () => {
    await createLoginChallenge();
    const first = sessionStorage.getItem(VERIFIER_KEY);
    const challenge = await createLoginChallenge();
    const second = sessionStorage.getItem(VERIFIER_KEY)!;
    expect(second).not.toBe(first);
    expect(challenge).toBe(await challengeFor(second));
  });

  it('returns null and stores nothing without crypto.subtle', async () => {
    sessionStorage.setItem(VERIFIER_KEY, 'old');
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => a });
    expect(await createLoginChallenge()).toBeNull();
    expect(sessionStorage.getItem(VERIFIER_KEY)).toBeNull();
  });

  it('returns null when sessionStorage rejects the write', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(await createLoginChallenge()).toBeNull();
  });

  it('returns null when sessionStorage silently drops the write', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {});
    expect(await createLoginChallenge()).toBeNull();
  });
});

describe('takeVerifier', () => {
  it('returns the verifier once', () => {
    sessionStorage.setItem(VERIFIER_KEY, 'v');
    expect(takeVerifier()).toBe('v');
    expect(sessionStorage.getItem(VERIFIER_KEY)).toBeNull();
    expect(takeVerifier()).toBeNull();
  });

  it('returns null when sessionStorage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(takeVerifier()).toBeNull();
  });

  it('returns null when the verifier cannot be deleted', () => {
    sessionStorage.setItem(VERIFIER_KEY, 'v');
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(takeVerifier()).toBeNull();
  });
});

describe('address of the login', () => {
  it('is returned once', () => {
    expect(rememberLoginAddress('https://schule.example')).toBe(true);
    expect(localStorage.length).toBe(0);
    expect(takeLoginAddress()).toBe('https://schule.example');
    expect(takeLoginAddress()).toBeNull();
  });

  it('reports a blocked or silent storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {});
    expect(rememberLoginAddress('https://schule.example')).toBe(false);
  });
});

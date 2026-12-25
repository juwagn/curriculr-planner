import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { toast } from 'sonner';
import { VERIFIER_KEY, challengeFor } from './login-binding';
import { saveWpConfig } from './wp-sync-config';
import { iservLoginUrl, iservLogout, startIservLogin } from './wp-auth-actions';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  saveWpConfig({ enabled: true, baseUrl: 'https://schule.example', links: {} });
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllGlobals());

describe('iservLoginUrl', () => {
  it('builds the login URL and strips trailing slashes', () => {
    expect(iservLoginUrl('https://schule.example/', 'CH')).toBe(
      'https://schule.example/wp-json/curriculr/v1/auth/login?challenge=CH',
    );
  });
});

describe('startIservLogin', () => {
  it('navigates with the challenge and never exposes the verifier', async () => {
    const assign = vi.fn();
    const logs = (['log', 'info', 'debug', 'warn', 'error'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    await startIservLogin('https://schule.example', { assign });
    expect(assign).toHaveBeenCalledTimes(1);
    const url = new URL(assign.mock.calls[0][0] as string);
    const verifier = sessionStorage.getItem(VERIFIER_KEY)!;
    expect(url.origin + url.pathname).toBe('https://schule.example/wp-json/curriculr/v1/auth/login');
    expect(url.searchParams.get('challenge')).toBe(await challengeFor(verifier));
    expect(url.href).not.toContain(verifier);
    expect(JSON.stringify({ ...localStorage })).not.toContain(verifier);
    for (const log of logs) {
      expect(log).not.toHaveBeenCalled();
      log.mockRestore();
    }
  });

  it('keeps verifier and last navigation in step on a double click', async () => {
    const assign = vi.fn();
    await Promise.all([
      startIservLogin('https://schule.example', { assign }),
      startIservLogin('https://schule.example', { assign }),
    ]);
    const last = new URL(assign.mock.lastCall![0] as string);
    expect(last.searchParams.get('challenge')).toBe(
      await challengeFor(sessionStorage.getItem(VERIFIER_KEY)!),
    );
  });

  it('does not navigate and shows a message when the tab cannot be bound', async () => {
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => a });
    const assign = vi.fn();
    await startIservLogin('https://schule.example', { assign });
    expect(assign).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(1);
  });
});

describe('startIservLogin: address', () => {
  it.each(['http://schule.example', 'https://a:b@schule.example', 'https://schule.example/?x=1', 'https://schule.example/#x', 'javascript:alert(1)', ''])(
    'does not start at %j and says why', async (address) => {
      const assign = vi.fn();
      await startIservLogin(address, { assign });
      expect(assign).not.toHaveBeenCalled();
      expect(sessionStorage.length).toBe(0);
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('https://'));
    });
});

describe('startIservLogin: address that could not be stored', () => {
  it('does not start, because the way back would fail, and says why', async () => {
    saveWpConfig({ enabled: true, baseUrl: 'https://alt.example', links: {} });
    const assign = vi.fn();
    await startIservLogin('https://schule.example', { assign });
    expect(assign).not.toHaveBeenCalled();
    expect(sessionStorage.length).toBe(0);
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/nicht gespeichert.*Speicher.*voll/));
  });
});

describe('iservLogout', () => {
  it('sends no token without https', async () => {
    const fetchImpl = vi.fn();
    await iservLogout('http://schule.example', 'tok', fetchImpl);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('POSTs to the logout endpoint with a bearer token', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true });
    await iservLogout('https://schule.example', 'tok', fetchImpl as unknown as typeof fetch);
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://schule.example/wp-json/curriculr/v1/auth/logout',
      expect.objectContaining({ method: 'POST', headers: { Authorization: 'Bearer tok' } }),
    );
  });

  it('never throws on network failure', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(iservLogout('https://schule.example', 'tok', fetchImpl as unknown as typeof fetch)).resolves.toBeUndefined();
  });
});

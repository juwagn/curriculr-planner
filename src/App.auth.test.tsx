import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import App from './App';
import { VERIFIER_KEY, challengeFor } from '@/lib/login-binding';
import { startIservLogin } from '@/lib/wp-auth-actions';
import type { AppTokenClaims } from '@/lib/wp-auth';
import { saveWpConfig } from '@/lib/wp-sync-config';
import { createDemoDoc } from '@/lib/demo';
import { storage } from '@/lib/storage';
import { useAuthStore } from '@/stores/auth';
import { useWpSyncStore } from '@/stores/wpSync';

vi.mock('@/components/welcome/Welcome', () => ({ Welcome: () => <p>Startseite</p> }));
vi.mock('@/components/editor/Editor', () => ({ Editor: () => <p>Editor</p> }));

const BASE = 'https://wp.test';
const NOT_THIS_TAB = 'Diese Anmeldung wurde nicht in diesem Tab begonnen. Bitte melden Sie sich erneut an.';

function claims(sub: string): AppTokenClaims {
  return { sub, name: 'Frau Test', groups: [], exp: 9999999999, iat: 1, iss: BASE, aud: 'app' };
}
function makeJwt(sub: string): string {
  const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  return `${enc({ alg: 'HS256' })}.${enc(claims(sub))}.sig`;
}

const fetchMock = vi.fn();
const tokenCalls = () =>
  fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/token'));

/** Starts a login in this tab and returns the challenge that was sent. */
async function startLogin(): Promise<string> {
  const assign = vi.fn();
  await startIservLogin(BASE, { assign });
  return new URL(assign.mock.calls[0][0] as string).searchParams.get('challenge')!;
}
function renderReturn(hash: string) {
  history.replaceState({}, '', '/?x=1' + hash);
  return render(<StrictMode><App /></StrictMode>);
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  act(() => useAuthStore.getState().logout());
  saveWpConfig({ enabled: true, baseUrl: BASE, links: {} });
  fetchMock.mockReset().mockImplementation(async () => ({
    ok: true, status: 200, json: async () => ({ token: makeJwt('new') }),
  }));
  vi.stubGlobal('fetch', fetchMock);
  // jsdom has no matchMedia; the real Toaster needs it.
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  // Sonner shows active messages again in the next Toaster, that is in the next test.
  toast.dismiss();
  vi.unstubAllGlobals();
});

describe('return from IServ login', () => {
  it('redeems the code once with the matching verifier and deletes it (StrictMode)', async () => {
    const challenge = await startLogin();
    const atRequest: unknown[] = [];
    fetchMock.mockImplementation(async () => {
      atRequest.push([window.location.hash, sessionStorage.getItem(VERIFIER_KEY)]);
      return { ok: true, status: 200, json: async () => ({ token: makeJwt('new') }) };
    });
    renderReturn('#auth=CODE');
    await waitFor(() => expect(useAuthStore.getState().claims?.sub).toBe('new'));
    expect(tokenCalls()).toHaveLength(1);
    expect(atRequest).toEqual([['', null]]);
    expect(await screen.findByText('Startseite')).toBeInTheDocument();
    expect(screen.queryByText(NOT_THIS_TAB)).toBeNull();
    const body = JSON.parse((tokenCalls()[0][1] as RequestInit).body as string) as { exchange: string; verifier: string };
    expect(body.exchange).toBe('CODE');
    expect(await challengeFor(body.verifier)).toBe(challenge);
    expect(sessionStorage.getItem(VERIFIER_KEY)).toBeNull();
    expect(window.location.hash).toBe('');
    expect(window.location.search).toBe('?x=1');
  });

  it('requires a login started in this tab and keeps the current session otherwise', async () => {
    useAuthStore.getState().setToken(makeJwt('old'), claims('old'), BASE);
    renderReturn('#auth=CODE');
    expect(await screen.findAllByText(NOT_THIS_TAB)).toHaveLength(1);
    expect(await screen.findByText('Startseite')).toBeInTheDocument();
    expect(tokenCalls()).toHaveLength(0);
    expect(useAuthStore.getState().claims?.sub).toBe('old');
    expect(sessionStorage.getItem('curriculr-auth-session')).toContain('"sub":"old"');
    expect(window.location.hash).toBe('');
  });

  it('deletes the verifier on #auth_error and shows the reason in German', async () => {
    await startLogin();
    renderReturn('#auth_error=forbidden');
    expect(await screen.findByText(/^Anmeldung abgelehnt\..*Berechtigung/)).toBeInTheDocument();
    expect(sessionStorage.getItem(VERIFIER_KEY)).toBeNull();
    expect(tokenCalls()).toHaveLength(0);
  });

  it.each(['Bitte rufen Sie 0800 an', 'constructor', '%'])('never shows unknown text from the address: %s', async (text) => {
    await startLogin();
    renderReturn('#auth_error=' + encodeURIComponent(text));
    expect(await screen.findByText(/^Anmeldung fehlgeschlagen\. .*genau.*mit oder ohne „www\.“/)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(text);
  });

  it('ignores #auth_error if this tab did not start a login', async () => {
    renderReturn('#auth_error=forbidden');
    expect(await screen.findByText('Startseite')).toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(screen.queryByText(/Anmeldung/)).toBeNull();
  });

  it('shows the local plan while WordPress has not answered yet', async () => {
    const doc = createDemoDoc();
    await storage.saveDoc(doc);
    await storage.setActiveDoc(doc.schoolyear.id);
    await startLogin();
    fetchMock.mockImplementation(() => new Promise(() => {}));
    // Without StrictMode: its second start would show the plan in any case.
    history.replaceState({}, '', '/#auth=CODE');
    render(<App />);
    expect(await screen.findByText('Editor')).toBeInTheDocument();
    expect(tokenCalls()).toHaveLength(1);
  });

  it('redeems the code only at the address where the login started', async () => {
    await startLogin();
    saveWpConfig({ enabled: true, baseUrl: 'https://andere.test', links: {} });
    renderReturn('#auth=CODE');
    expect(await screen.findByText(/Adresse hat sich geändert/)).toBeInTheDocument();
    expect(tokenCalls()).toHaveLength(0);
    expect(useAuthStore.getState().token).toBeNull();
  });

  it('drops the login if the address changes while WordPress answers', async () => {
    await startLogin();
    fetchMock.mockImplementation(async () => {
      saveWpConfig({ enabled: true, baseUrl: 'https://andere.test', links: {} });
      return { ok: true, status: 200, json: async () => ({ token: makeJwt('new') }) };
    });
    renderReturn('#auth=CODE');
    expect(await screen.findByText(/Adresse hat sich geändert/)).toBeInTheDocument();
    expect(useAuthStore.getState().token).toBeNull();
  });

  it('after a reload, a session of another address is ended there and not used here', async () => {
    sessionStorage.setItem('curriculr-auth-session', JSON.stringify({ token: makeJwt('old'), claims: claims('old'), baseUrl: 'https://alt.test', expiresAt: Date.now() / 1000 + 600 }));
    renderReturn('');
    expect(await screen.findByText('Startseite')).toBeInTheDocument();
    expect(useAuthStore.getState().token).toBeNull();
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual(['https://alt.test/wp-json/curriculr/v1/auth/logout']);
  });

  it('a stored session without an address is dropped', async () => {
    sessionStorage.setItem('curriculr-auth-session', JSON.stringify({ token: makeJwt('old'), claims: claims('old') }));
    renderReturn('');
    expect(await screen.findByText('Startseite')).toBeInTheDocument();
    expect(useAuthStore.getState().token).toBeNull();
    expect(sessionStorage.getItem('curriculr-auth-session')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('deletes the verifier when the server rejects the code; a second attempt works', async () => {
    await startLogin();
    fetchMock.mockImplementationOnce(async () => ({ ok: false, status: 401, json: async () => ({}) }));
    const first = renderReturn('#auth=BAD');
    expect(await screen.findByText(/Anmeldung fehlgeschlagen/)).toBeInTheDocument();
    expect(sessionStorage.getItem(VERIFIER_KEY)).toBeNull();
    first.unmount();

    await startLogin();
    renderReturn('#auth=GOOD');
    await waitFor(() => expect(useAuthStore.getState().claims?.sub).toBe('new'));
  });

  it.each(['#auth=%', '#auth_error=%'])('still starts the app on a malformed return %s', async (hash) => {
    await startLogin();
    renderReturn(hash);
    expect(await screen.findByText('Startseite')).toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(sessionStorage.getItem(VERIFIER_KEY)).toBeNull();
  });

  it('says once why the plan could not be refreshed on start', async () => {
    const doc = createDemoDoc();
    const id = doc.schoolyear.id;
    await storage.saveDoc(doc);
    await storage.setActiveDoc(id);
    useWpSyncStore.getState().setConfig({
      enabled: true, baseUrl: BASE, links: { [id]: { schoolyearKey: 'sj', schoolyearLabel: 'x', stage: 'entwurf', knownVersion: 3 } },
    });
    useAuthStore.getState().setToken(makeJwt('old'), claims('old'), BASE);
    fetchMock.mockImplementation(async () => ({ ok: false, status: 403, json: async () => ({}) }));
    renderReturn('');
    expect(await screen.findAllByText(/keine Berechtigung/)).toHaveLength(1);
  });

  it('keeps the open plan and its WordPress link after the return', async () => {
    const doc = createDemoDoc();
    const id = doc.schoolyear.id;
    await storage.saveDoc(doc);
    await storage.setActiveDoc(id);
    const config = {
      enabled: true,
      baseUrl: BASE,
      links: { [id]: { schoolyearKey: 'sj_2026_27', schoolyearLabel: '2026/27', stage: 'entwurf' as const, knownVersion: 3 } },
    };
    useWpSyncStore.getState().setConfig(config);
    await startLogin();
    renderReturn('#auth=CODE');
    expect(await screen.findByText('Editor')).toBeInTheDocument();
    await waitFor(() => expect(useAuthStore.getState().claims?.sub).toBe('new'));
    expect(await storage.getActiveDoc()).toBe(id);
    expect(useWpSyncStore.getState().config.links[id].schoolyearKey).toBe('sj_2026_27');
  });
});

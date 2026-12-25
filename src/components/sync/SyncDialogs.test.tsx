import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SyncDialogs } from './SyncDialogs';
import { createDemoDoc } from '@/lib/demo';
import { storage } from '@/lib/storage';
import { useAuthStore } from '@/stores/auth';
import { usePlannerStore } from '@/stores/planner';
import { useWpSyncStore } from '@/stores/wpSync';
import type { PlannerDocument } from '@/types';

vi.mock('@/lib/wp-sync', () => ({ pushDoc: vi.fn(), fetchDoc: vi.fn() }));
import { fetchDoc, pushDoc } from '@/lib/wp-sync';

const T0 = '2026-11-10T10:00:00.000Z';
function plan(id: string, name: string, lastSaved = T0): PlannerDocument {
  const doc = createDemoDoc();
  return { ...doc, schoolyear: { ...doc.schoolyear, id }, meta: { name, lastSaved } };
}
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const sync = () => useWpSyncStore.getState();

beforeEach(() => {
  vi.mocked(fetchDoc).mockReset();
  vi.mocked(pushDoc).mockReset();
  localStorage.clear();
  usePlannerStore.getState().setDoc(null);
  useWpSyncStore.setState({ syncState: 'idle', message: '', conflict: null, pendingPull: null, missing: null });
  useAuthStore.setState({ status: 'authenticated', token: 'tok', claims: { sub: 'u', name: 'N', groups: [], exp: 9999999999 }, expiresAt: 9999999999, baseUrl: 'https://wp.test' });
  sync().setConfig({ enabled: true, baseUrl: 'https://wp.test', links: {} });
});

describe('SyncDialogs', () => {
  it('asks on the start page, without an open plan, and reports the loaded plan', async () => {
    await storage.saveDoc(plan('a', 'Mein Stand'));
    vi.mocked(fetchDoc).mockResolvedValue({ exists: true, doc: plan('a', 'Server', '2026-12-01T00:00:00.000Z'), version: 4, stage: 'entwurf' });
    const onLoaded = vi.fn();
    render(<SyncDialogs onLoaded={onLoaded} />);
    await sync().loadFromWp('sj', 'Server', usePlannerStore.getState().setDoc);
    expect(await screen.findByText('Auf diesem Gerät liegt ein eigener Stand')).toBeInTheDocument();
    expect(screen.getByText(/gehen verloren/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Backup/ })).toBeInTheDocument();
    await click('Meinen Stand behalten');
    expect(onLoaded).not.toHaveBeenCalled();
    expect((await storage.loadDoc('a')).meta.name).toBe('Mein Stand');
    await sync().loadFromWp('sj', 'Server', usePlannerStore.getState().setDoc);
    await screen.findByRole('dialog');
    await click('Server-Stand laden');
    await waitFor(() => expect(onLoaded).toHaveBeenCalledOnce());
    expect(usePlannerStore.getState().doc?.meta.name).toBe('Server');
  });

  it('says whose state is replaced and which stage follows', async () => {
    const doc = plan('a', 'Mein Stand');
    await storage.saveDoc(doc);
    usePlannerStore.getState().setDoc(doc);
    sync().setConfig({ ...sync().config, links: { a: { schoolyearKey: 'sj', schoolyearLabel: 'x', stage: 'entwurf', knownVersion: 1 } } });
    vi.mocked(pushDoc).mockResolvedValue({ status: 'conflict', serverVersion: 2, serverDoc: plan('a', 'Server'), authorName: 'Kim Muster' });
    vi.mocked(fetchDoc).mockResolvedValue({ exists: true, doc: plan('a', 'Server'), version: 2, stage: 'entwurf' });
    render(<SyncDialogs onLoaded={() => {}} />);
    await sync().send(doc, 'freigeben');
    expect(await screen.findByText(/ersetzt den Stand von Kim Muster auf WordPress.*Stufe danach: Intern/)).toBeInTheDocument();
  });

  it('offers to create a deleted plan again or to drop the link', async () => {
    const doc = plan('a', 'Mein Stand');
    await storage.saveDoc(doc);
    usePlannerStore.getState().setDoc(doc);
    sync().setConfig({ ...sync().config, links: { a: { schoolyearKey: 'sj', schoolyearLabel: 'x', stage: 'entwurf', knownVersion: 1 } } });
    useWpSyncStore.setState({ missing: { docId: 'a' } });
    vi.mocked(pushDoc).mockResolvedValue({ status: 'ok', version: 1 });
    render(<SyncDialogs onLoaded={() => {}} />);
    expect(screen.getByRole('button', { name: 'Verknüpfung lösen' })).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveFocus();
    await click('Neu anlegen');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(vi.mocked(pushDoc).mock.calls[0][3]).toBe(0);
  });
});

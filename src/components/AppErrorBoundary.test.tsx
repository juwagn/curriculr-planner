import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { downloadText } from '@/lib/download';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { AppErrorBoundary } from './AppErrorBoundary';

vi.mock('@/lib/download', () => ({ downloadText: vi.fn() }));

function Broken(): never {
  throw new Error('kaputt');
}

describe('AppErrorBoundary', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('curriculr-planner:active', 'a');
    localStorage.setItem('curriculr-planner:doc:a', '{"roh":1}');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows its children as long as they render', () => {
    render(<AppErrorBoundary><p>Inhalt</p></AppErrorBoundary>);
    expect(screen.getByText('Inhalt')).toBeInTheDocument();
  });

  it('offers the unsaved state from memory if it cannot be stored', async () => {
    const doc = createEmptyDoc('Muster', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
    usePlannerStore.getState().setDoc(doc);
    usePlannerStore.getState().updateMeta({ name: 'Ungespeichert' });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    render(<AppErrorBoundary reload={vi.fn()}><Broken /></AppErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('Ihre letzten Änderungen sind nicht gespeichert');
    await userEvent.click(screen.getByRole('button', { name: 'Ungespeicherten Stand herunterladen' }));
    expect(vi.mocked(downloadText).mock.calls.at(-1)?.[0]).toContain('Ungespeichert');
    vi.mocked(Storage.prototype.setItem).mockRestore();
    usePlannerStore.getState().setDoc(null);
  });

  it('stores pending changes before anything else', () => {
    const doc = createEmptyDoc('Muster', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
    usePlannerStore.getState().setDoc(doc);
    usePlannerStore.getState().updateMeta({ name: 'Neu' });
    render(<AppErrorBoundary reload={vi.fn()}><Broken /></AppErrorBoundary>);
    expect(localStorage.getItem(`curriculr-planner:doc:${doc.schoolyear.id}`)).toContain('"Neu"');
    expect(screen.queryByRole('button', { name: /Ungespeicherten/ })).toBeNull();
    usePlannerStore.getState().setDoc(null);
  });

  it('offers raw data and the plan selection without deleting anything', async () => {
    const reload = vi.fn();
    render(<AppErrorBoundary reload={reload}><Broken /></AppErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('Der Plan lässt sich nicht anzeigen');
    await userEvent.click(screen.getByRole('button', { name: 'Rohdaten herunterladen' }));
    await waitFor(() => expect(downloadText).toHaveBeenCalledWith('{"roh":1}', 'curriculr-rohdaten-a.json'));
    await userEvent.click(screen.getByRole('button', { name: 'Zur Planauswahl' }));
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(localStorage.getItem('curriculr-planner:active')).toBeNull();
    expect(localStorage.getItem('curriculr-planner:doc:a')).toBe('{"roh":1}');
  });
});

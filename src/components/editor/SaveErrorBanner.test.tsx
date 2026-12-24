import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { storage } from '@/lib/storage';
import { downloadJson } from '@/lib/download';
import { SaveErrorBanner } from './SaveErrorBanner';

vi.mock('@/lib/download', () => ({ downloadJson: vi.fn() }));

function open() {
  const doc = createEmptyDoc('Muster', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  doc.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
  storage.saveDocSync(doc);
  usePlannerStore.getState().setDoc(doc);
  return doc;
}
const store = () => usePlannerStore.getState();
const button = (name: string) => screen.getByRole('button', { name });

describe('SaveErrorBanner', () => {
  beforeEach(() => localStorage.clear());

  it('is hidden while everything is saved', () => {
    open();
    render(<SaveErrorBanner />);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('names the cause and saves again', async () => {
    const doc = open();
    render(<SaveErrorBanner />);
    act(() => store().reportProblem({ kind: 'quota' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Der Speicher dieses Browsers ist voll');
    await userEvent.click(button('JSON-Backup herunterladen'));
    expect(downloadJson).toHaveBeenCalledWith(doc);
    await userEvent.click(button('Erneut speichern'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lets the user choose between both states', async () => {
    const doc = open();
    render(<SaveErrorBanner />);
    localStorage.setItem(
      `curriculr-planner:doc:${doc.schoolyear.id}`,
      JSON.stringify({ ...doc, meta: { name: 'Anderer', lastSaved: '2030-01-01T00:00:00.000Z' } })
    );
    act(() => store().reportProblem({ kind: 'changed-elsewhere' }));
    expect(button('Diesen Stand behalten')).toBeInTheDocument();
    await userEvent.click(button('Stand aus dem anderen Tab laden'));
    expect(store().doc?.meta.name).toBe('Anderer');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('closes a deleted plan only on request', async () => {
    const doc = open();
    render(<SaveErrorBanner />);
    localStorage.clear();
    act(() => store().reportProblem({ kind: 'deleted-elsewhere' }));
    await userEvent.click(button('Plan schließen'));
    expect(store().doc).toBeNull();
    expect(storage.getRawDoc(doc.schoolyear.id)).toBeNull();
  });
});

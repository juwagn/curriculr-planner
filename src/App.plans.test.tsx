import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { DEMO_DOC_ID, createDemoDoc } from '@/lib/demo';
import { storage } from '@/lib/storage';
import { usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';
import type { PlannerDocument } from '@/types';

const wizardDoc = vi.hoisted(() => ({ current: null as PlannerDocument | null }));

vi.mock('@/components/welcome/Welcome', () => ({
  Welcome: (p: { onOpenDoc(id: string): void; onStartTour(): void; onCreateNew(): void; onImportJson(d: PlannerDocument): void }) => (
    <>
      <p>Startseite</p>
      <button onClick={() => p.onOpenDoc('kaputt')}>oeffnen</button>
      <button onClick={p.onStartTour}>tour</button>
      <button onClick={() => p.onImportJson(createDemoDoc())}>demo</button>
      <button onClick={p.onCreateNew}>neu</button>
    </>
  )
}));
vi.mock('@/components/wizard/Wizard', () => ({
  Wizard: (p: { onComplete(d: PlannerDocument): void }) => (
    <button onClick={() => p.onComplete(wizardDoc.current!)}>erstellen</button>
  )
}));
vi.mock('@/components/editor/Editor', () => ({ Editor: () => <p>Editor</p> }));

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }));

beforeEach(() => {
  localStorage.clear();
  usePlannerStore.getState().setDoc(null);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => vi.unstubAllGlobals());

describe('App: opening and creating plans', () => {
  it('says so when a new plan cannot be stored', async () => {
    const doc = createDemoDoc();
    wizardDoc.current = { ...doc, schoolyear: { ...doc.schoolyear, id: 'neu', label: '' } };
    render(<App />);
    await click('neu');
    await click('erstellen');
    expect(await screen.findByText(/Der Plan konnte nicht erstellt werden: Schuljahr, Feld „Bezeichnung“/)).toBeInTheDocument();
  });

  it('says so when a plan cannot be opened, and keeps its data', async () => {
    localStorage.setItem('curriculr-planner:doc:kaputt', '{"x');
    render(<App />);
    await click('oeffnen');
    expect(await screen.findByText(/Der Plan konnte nicht geöffnet werden/)).toBeInTheDocument();
    expect(storage.getRawDoc('kaputt')).toBe('{"x');
  });

  it.each(['tour', 'demo'])('%s keeps a demo plan the user has changed', async (entry) => {
    const doc = createDemoDoc();
    await storage.saveDoc({ ...doc, meta: { name: 'Mein Demo-Plan', lastSaved: '2030-01-01T00:00:00.000Z' } });
    render(<App />);
    await click(entry);
    expect(await screen.findByText('Editor')).toBeInTheDocument();
    expect(usePlannerStore.getState().doc?.meta.name).toBe('Mein Demo-Plan');
    expect((await storage.loadDoc(DEMO_DOC_ID)).meta.name).toBe('Mein Demo-Plan');
    expect(useUiStore.getState().tourPending).toBe(entry === 'tour');
    useUiStore.getState().setTourPending(false);
  });

  it('"Öffnen" keeps unsaved changes of the plan that is already open', async () => {
    const doc = { ...createDemoDoc(), meta: { name: 'Stand', lastSaved: '2026-01-01T00:00:00.000Z' } };
    doc.schoolyear.id = 'kaputt';
    await storage.saveDoc(doc);
    render(<App />);
    await screen.findByText('Startseite');
    act(() => {
      usePlannerStore.getState().setDoc(doc);
      localStorage.setItem('curriculr-planner:doc:kaputt', JSON.stringify({ ...doc, meta: { name: 'Fremd', lastSaved: '2030' } }));
      usePlannerStore.getState().updateMeta({ name: 'Ungespeichert' });
    });
    await click('oeffnen');
    expect(await screen.findByText('Editor')).toBeInTheDocument();
    expect(usePlannerStore.getState().doc?.meta.name).toBe('Ungespeichert');
    expect(usePlannerStore.getState().saveProblem).toEqual({ kind: 'changed-elsewhere' });
    await usePlannerStore.getState().loadDoc('kaputt');
    expect(usePlannerStore.getState().doc?.meta.name).toBe('Ungespeichert');
  });

  it('returns to the start page when the open plan is closed', async () => {
    render(<App />);
    await click('demo');
    expect(await screen.findByText('Editor')).toBeInTheDocument();
    act(() => usePlannerStore.getState().setDoc(null));
    await waitFor(() => expect(screen.getByText('Startseite')).toBeInTheDocument());
  });
});

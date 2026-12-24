import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventModal } from './EventModal';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';
import { useHistoryStore } from '@/stores/history';
import type { PlanEvent } from '@/types';
import { toast } from 'sonner';

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

type ToastOptions = { action: { label: string; onClick(): void } };

function setup(availableGroups?: string[]) {
  const doc = createEmptyDoc('Muster-Gesamtschule', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  if (availableGroups) doc.availableGroups = availableGroups;
  usePlannerStore.setState({ doc });
  useUiStore.setState({ eventModalState: { open: true, mode: 'create', presetDate: '2026-09-22' } });
  render(<EventModal />);
}

async function saveWithTitle(title: string) {
  await userEvent.type(screen.getByLabelText(/Titel/), title);
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  return usePlannerStore.getState().doc!.events[0];
}

describe('EventModal Gruppen', () => {
  beforeEach(() => {
    usePlannerStore.setState({ doc: null });
    useUiStore.setState({ eventModalState: { open: false } });
  });

  it('Schalter Eltern an: gespeicherter Termin enthält Eltern', async () => {
    setup();
    const sw = screen.getByRole('checkbox', { name: 'Eltern' });
    expect(sw).not.toBeChecked();
    await userEvent.click(sw);
    expect(sw).toBeChecked();
    expect((await saveWithTitle('Elternabend')).groups).toEqual(['Eltern']);
  });

  it('Schalter Eltern aus: Gruppe wird entfernt', async () => {
    setup();
    const sw = screen.getByRole('checkbox', { name: 'Eltern' });
    await userEvent.click(sw);
    await userEvent.click(sw);
    expect(sw).not.toBeChecked();
    expect((await saveWithTitle('Konferenz')).groups).toEqual([]);
  });

  it('zusätzliche Eingabe " eltern " erzeugt kein Duplikat', async () => {
    setup();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Eltern' }));
    await userEvent.type(screen.getByPlaceholderText(/Eigene Gruppe/), ' eltern {Enter}');
    expect((await saveWithTitle('Elternabend')).groups).toEqual(['Eltern']);
  });

  it('übernimmt vorhandene Schreibweise aus availableGroups', async () => {
    setup(['Kollegium', 'ELTERN']);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Eltern' }));
    expect((await saveWithTitle('Elternabend')).groups).toEqual(['ELTERN']);
  });

  it('Schalter leitet sich aus groups ab (Chip schaltet ihn mit)', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Eltern' }));
    expect(screen.getByRole('checkbox', { name: 'Eltern' })).toBeChecked();
  });
});

describe('EventModal Bearbeiten', () => {
  it('Schalter an bei eltern/ELTERN; ausschalten entfernt alle Schreibweisen', async () => {
    const doc = createEmptyDoc('Muster-Gesamtschule', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.events = [
      {
        id: 'e1',
        title: 'Elternabend',
        start: '2026-09-22',
        end: '2026-09-22',
        allDay: true,
        categoryId: doc.categories[0].id,
        groups: ['eltern', 'ELTERN', 'Kollegium']
      }
    ];
    usePlannerStore.setState({ doc });
    useUiStore.setState({ eventModalState: { open: true, mode: 'edit', eventId: 'e1' } });
    render(<EventModal />);
    const sw = screen.getByRole('checkbox', { name: 'Eltern' });
    expect(sw).toBeChecked();
    await userEvent.click(sw);
    expect(sw).not.toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(usePlannerStore.getState().doc!.events[0].groups).toEqual(['Kollegium']);
  });

  it('Chip Eltern zweimal klicken: Schalter danach nicht mehr aktiv', async () => {
    setup();
    const chip = screen.getByRole('button', { name: 'Eltern' });
    await userEvent.click(chip);
    await userEvent.click(chip);
    expect(screen.getByRole('checkbox', { name: 'Eltern' })).not.toBeChecked();
  });
});

describe('EventModal Labels', () => {
  it('Felder sind per Label auffindbar', () => {
    setup();
    expect(screen.getByLabelText('Startdatum')).toBeInTheDocument();
    expect(screen.getByLabelText('Endedatum')).toBeInTheDocument();
    expect(screen.getByLabelText('Bemerkung')).toBeInTheDocument();
    expect(screen.getByLabelText('Kategorie')).toBeInTheDocument();
  });
});

describe('EventModal Formular', () => {
  const doc = () => usePlannerStore.getState().doc!;
  const date = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const save = () => userEvent.click(screen.getByRole('button', { name: 'Speichern' }));

  function edit(patch: Partial<PlanEvent> = {}) {
    const d = createEmptyDoc('Muster-Gesamtschule', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    d.events = [{ id: 'e1', title: 'Projekt', start: '2026-09-21', end: '2026-09-25', allDay: true, categoryId: d.categories[2].id, groups: [], ...patch }];
    usePlannerStore.setState({ doc: d });
    useUiStore.setState({ eventModalState: { open: true, mode: 'edit', eventId: 'e1' } });
    render(<EventModal />);
    return d;
  }

  afterEach(() => vi.useRealTimers());

  it('behält Getipptes, wenn sich der Plan im Hintergrund ändert', async () => {
    edit();
    await userEvent.type(screen.getByLabelText(/Titel/), 'woche');
    act(() => usePlannerStore.setState({ doc: { ...doc(), meta: { ...doc().meta, name: 'Neu' } } }));
    expect(screen.getByLabelText(/Titel/)).toHaveValue('Projektwoche');
  });

  const elsewhere = (patch: Partial<PlanEvent>) =>
    act(() => usePlannerStore.setState({ doc: { ...doc(), events: doc().events.map((e) => ({ ...e, ...patch })) } }));

  it('meldet einen inzwischen gelöschten Termin und bleibt offen', async () => {
    edit();
    await userEvent.type(screen.getByLabelText(/Titel/), 'woche');
    act(() => usePlannerStore.setState({ doc: { ...doc(), events: [] } }));
    expect(screen.getByRole('alert')).toHaveTextContent('Dieser Termin wurde inzwischen gelöscht');
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    expect(doc().events).toEqual([]);
    expect(useUiStore.getState().eventModalState.open).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Als neuen Termin anlegen' }));
    expect(doc().events).toMatchObject([{ title: 'Projektwoche' }]);
  });

  it('schreibt nur geänderte Felder und behält Änderungen aus dem anderen Tab', async () => {
    edit();
    await userEvent.type(screen.getByLabelText(/Titel/), 'woche');
    elsewhere({ location: 'Aula', start: '2026-10-05', end: '2026-10-09' });
    await save();
    expect(doc().events[0]).toMatchObject({ title: 'Projektwoche', location: 'Aula', start: '2026-10-05', end: '2026-10-09' });
  });

  it('prüft das Ergebnis gegen den aktuellen Termin und zeigt dessen Werte', async () => {
    edit();
    date('Endedatum', '2026-09-28');
    elsewhere({ start: '2026-10-05', end: '2026-10-09' });
    await save();
    expect(doc().events[0]).toMatchObject({ start: '2026-10-05', end: '2026-10-09' });
    expect(screen.getByLabelText('Startdatum')).toHaveValue('2026-10-05');
    expect(screen.getByLabelText('Endedatum')).toHaveAccessibleDescription(/vor dem Startdatum/);
    date('Endedatum', '2026-10-12');
    await save();
    expect(doc().events[0]).toMatchObject({ start: '2026-10-05', end: '2026-10-12' });
  });

  it('Ende folgt dem Startdatum, auch über Zwischenwerte beim Tippen', () => {
    edit();
    for (const v of ['', '0002-10-05', '0202-10-05', '2026-10-05']) date('Startdatum', v);
    expect(screen.getByLabelText('Endedatum')).toHaveValue('2026-10-09');
  });

  it('behält ein zuvor eingetragenes früheres Ende', () => {
    edit();
    date('Endedatum', '2026-09-10');
    date('Startdatum', '2026-09-08');
    expect(screen.getByLabelText('Endedatum')).toHaveValue('2026-09-10');
  });

  it('meldet Fehler am Feld und setzt den Fokus dorthin', async () => {
    edit();
    date('Endedatum', '0026-09-25');
    await save();
    const end = screen.getByLabelText('Endedatum');
    expect(end).toHaveAttribute('aria-invalid', 'true');
    expect(end).toHaveAccessibleDescription('Endedatum: Bitte ein Jahr zwischen 2000 und 2100 angeben.');
    expect(end).toHaveFocus();
    expect(doc().events[0].end).toBe('2026-09-25');
    date('Endedatum', '2026-09-25');
    expect(end).not.toHaveAttribute('aria-invalid');
  });

  it('weist leeres Startdatum ab', async () => {
    edit();
    date('Startdatum', '');
    await save();
    expect(screen.getByLabelText('Startdatum')).toHaveFocus();
    expect(useUiStore.getState().eventModalState.open).toBe(true);
  });

  it('weist eine Endzeit vor der Startzeit ab', async () => {
    edit({ end: '2026-09-21', allDay: false, startTime: '14:00', endTime: '15:00' });
    fireEvent.change(screen.getByLabelText('Endzeit'), { target: { value: '13:00' } });
    await save();
    expect(screen.getByLabelText('Endzeit')).toHaveAccessibleDescription('Die Endzeit liegt vor der Startzeit.');
  });

  it('rät bei bestehenden Terminen keine Kategorie', async () => {
    const d = edit();
    await userEvent.type(screen.getByLabelText(/Titel/), ' Elternabend');
    await save();
    expect(doc().events[0].categoryId).toBe(d.categories[2].id);
  });

  it('lässt eine von Hand gewählte Kategorie stehen', async () => {
    setup();
    await userEvent.click(screen.getByLabelText('Kategorie'));
    await userEvent.click(screen.getByRole('option', { name: 'Wandertag' }));
    const saved = await saveWithTitle('Elternabend');
    expect(doc().categories.find((c) => c.id === saved.categoryId)?.label).toBe('Wandertag');
  });

  it('schlägt den heutigen Tag nach Ortszeit vor', () => {
    vi.useFakeTimers({ now: new Date(2026, 8, 2, 0, 30) });
    const d = createEmptyDoc('Muster-Gesamtschule', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    usePlannerStore.setState({ doc: d });
    useUiStore.setState({ eventModalState: { open: true, mode: 'create' } });
    render(<EventModal />);
    expect(screen.getByLabelText('Startdatum')).toHaveValue('2026-09-02');
  });

  it('verspricht beim Löschen nichts Falsches', async () => {
    edit();
    await userEvent.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(screen.getByText(/Mit „Rückgängig“ holen Sie den Termin zurück/)).toBeInTheDocument();
  });
});

describe('EventModal: Entwurf, Rückfrage, Rückmeldung', () => {
  const doc = () => usePlannerStore.getState().doc!;
  const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
  const isOpen = () => useUiStore.getState().eventModalState.open;

  function openWith(state: 'draft' | 'edit') {
    const d = createEmptyDoc('Muster-Gesamtschule', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    d.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
    if (state === 'edit') {
      d.events = [{ id: 'e1', title: 'Projekt', start: '2026-09-21', end: '2026-09-21', allDay: true, categoryId: d.categories[2].id, groups: [] }];
    }
    usePlannerStore.setState({ doc: d });
    useHistoryStore.getState().reset();
    vi.clearAllMocks();
    useUiStore.setState({ currentQuarter: 1, viewMode: 'table', settingsModalOpen: false });
    if (state === 'edit') useUiStore.getState().openEditEvent('e1');
    else useUiStore.getState().openCreateEvent('2026-09-15', { title: 'Elternabend', categoryId: d.categories[2].id, groups: ['Eltern'] });
    render(<EventModal />);
  }

  it.each(['Abbrechen', 'Escape'])('Entwurf aus Vorlage: %s hinterlässt nichts', async (how) => {
    openWith('draft');
    expect(screen.getByLabelText(/Titel/)).toHaveValue('Elternabend');
    if (how === 'Escape') await userEvent.keyboard('{Escape}');
    else await click('Abbrechen');
    expect(isOpen()).toBe(false);
    expect(doc().events).toEqual([]);
    expect(useHistoryStore.getState().depth()).toBe(0);
  });

  it('Entwurf aus Vorlage: Speichern legt ihn auch ohne Änderung an', async () => {
    openWith('draft');
    await click('Speichern');
    expect(doc().events).toMatchObject([{ title: 'Elternabend', start: '2026-09-15', end: '2026-09-15', categoryId: doc().categories[2].id, groups: ['Eltern'] }]);
    expect(useHistoryStore.getState().depth()).toBe(1);
  });

  it('fragt bei Esc mit geänderten Eingaben zurück', async () => {
    openWith('edit');
    await userEvent.type(screen.getByLabelText(/Titel/), 'woche');
    await userEvent.keyboard('{Escape}');
    expect(isOpen()).toBe(true);
    expect(screen.getByRole('alertdialog')).toHaveTextContent(/verwerfen/);
    await click('Weiter bearbeiten');
    expect(screen.getByLabelText(/Titel/)).toHaveValue('Projektwoche');
    expect(screen.getByLabelText(/Titel/)).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await click('Verwerfen');
    expect(isOpen()).toBe(false);
    expect(doc().events[0].title).toBe('Projekt');
  });

  it('fragt vor „Kategorien verwalten“ zurück', async () => {
    openWith('edit');
    await userEvent.type(screen.getByLabelText(/Titel/), 'woche');
    await click('Kategorien verwalten');
    expect(useUiStore.getState().settingsModalOpen).toBe(false);
    await click('Verwerfen');
    expect(useUiStore.getState()).toMatchObject({ settingsModalOpen: true, settingsTab: 'categories', eventModalState: { open: false } });
  });

  it('meldet einen Termin in einem anderen Quartal und zeigt ihn auf Wunsch', async () => {
    openWith('edit');
    fireEvent.change(screen.getByLabelText('Startdatum'), { target: { value: '2027-02-10' } });
    await click('Speichern');
    const [message, options] = vi.mocked(toast.success).mock.calls[0] as unknown as [string, ToastOptions];
    expect(message).toContain('3. Quartal');
    expect(options.action.label).toBe('Anzeigen');
    act(() => options.action.onClick());
    expect(useUiStore.getState().currentQuarter).toBe(3);
  });

  it('bleibt still, wenn der Termin sichtbar ist', async () => {
    openWith('edit');
    fireEvent.change(screen.getByLabelText('Startdatum'), { target: { value: '2026-10-05' } });
    await click('Speichern');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('bietet nach dem Löschen Rückgängig an, auch nach weiteren Änderungen', async () => {
    openWith('edit');
    await click('Löschen');
    await userEvent.click(screen.getAllByRole('button', { name: 'Löschen' }).at(-1)!);
    expect(doc().events).toEqual([]);
    const [message, options] = vi.mocked(toast).mock.calls[0] as unknown as [string, ToastOptions];
    expect(message).toContain('gelöscht');
    act(() => { usePlannerStore.getState().addAnnotation('2026-09-07', 'Später'); });
    act(() => options.action.onClick());
    expect(doc().events).toMatchObject([{ id: 'e1', title: 'Projekt' }]);
    expect(doc().annotations).toHaveLength(1);
    act(() => options.action.onClick());
    expect(doc().events).toHaveLength(1);
  });

  it('fragt nicht, wenn alles wieder wie vorher ist', async () => {
    openWith('edit');
    await userEvent.type(screen.getByLabelText('Standort'), 'A{Backspace}');
    await userEvent.type(screen.getByLabelText('Bemerkung'), 'A{Backspace}');
    await userEvent.type(screen.getByLabelText(/Titel/), 'e{Backspace}');
    await userEvent.keyboard('{Escape}');
    expect(isOpen()).toBe(false);
  });

  it('Rückgängig ordnet den Termin der Ersatzkategorie zu', async () => {
    openWith('edit');
    await click('Löschen');
    await userEvent.click(screen.getAllByRole('button', { name: 'Löschen' }).at(-1)!);
    const [, options] = vi.mocked(toast).mock.calls[0] as unknown as [string, ToastOptions];
    const [, , old, , replacement] = doc().categories;
    act(() => {
      const store = usePlannerStore.getState();
      store.addAnnotation('2026-09-07', 'Später');
      store.reassignCategory(old.id, replacement.id);
      store.updateCategories(doc().categories.filter((c) => c.id !== old.id));
      options.action.onClick();
    });
    expect(doc().events[0].categoryId).toBe(replacement.id);
  });
});

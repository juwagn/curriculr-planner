import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { toast } from 'sonner';
import { useHistoryStore } from '@/stores/history';
import { NotePopover } from './NotePopover';

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const week = (startDate = '2026-09-07') => ({ index: 2, startDate, endDate: '2026-09-11' });
const text = () => screen.getByLabelText('Text der Notiz');
const store = () => usePlannerStore.getState();

beforeEach(() => {
  vi.clearAllMocks();
  useHistoryStore.getState().reset();
  const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  doc.annotations = [{ id: 'n1', weekStart: '2026-09-07', text: 'Alt', order: 0, updatedAt: '' }];
  usePlannerStore.setState({ doc });
});

describe('NotePopover', () => {
  it('behält Getipptes, wenn die Tabelle neu zeichnet oder der Plan sich ändert', async () => {
    const { rerender } = render(<NotePopover week={week()} annotationId="n1" onClose={() => {}} />);
    await userEvent.type(text(), ' und neu');
    rerender(<NotePopover week={week()} annotationId="n1" onClose={() => {}} />);
    act(() => store().updateGroups(['A']));
    act(() => { store().addAnnotation('2026-09-07', 'Weitere'); });
    expect(text()).toHaveValue('Alt und neu');
  });

  it('beginnt für eine andere Woche neu', async () => {
    const { rerender } = render(<NotePopover week={week()} annotationId="n1" onClose={() => {}} />);
    await userEvent.type(text(), ' und neu');
    rerender(<NotePopover week={week('2026-09-14')} onClose={() => {}} />);
    expect(text()).toHaveValue('');
  });

  it('meldet eine inzwischen gelöschte Notiz und bleibt offen', async () => {
    const onClose = vi.fn();
    render(<NotePopover week={week()} annotationId="n1" onClose={onClose} />);
    await userEvent.type(text(), ' und neu');
    act(() => store().deleteAnnotation('n1'));
    expect(screen.getByRole('alert')).toHaveTextContent('Diese Notiz wurde inzwischen gelöscht');
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Als neue Notiz anlegen' }));
    expect(store().doc!.annotations).toMatchObject([{ text: 'Alt und neu' }]);
    expect(onClose).toHaveBeenCalled();
  });

  it('überschreibt ohne eigene Änderung nicht den Text aus dem anderen Tab', async () => {
    render(<NotePopover week={week()} annotationId="n1" onClose={() => {}} />);
    act(() => store().updateAnnotation('n1', { text: 'Aus Tab 2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(store().doc!.annotations[0].text).toBe('Aus Tab 2');
  });
});

describe('NotePopover: Rückfrage und Rückgängig', () => {
  const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));

  it('schließt ohne Änderung direkt, mit Änderung erst nach Rückfrage', async () => {
    const onClose = vi.fn();
    render(<NotePopover week={week()} annotationId="n1" onClose={onClose} />);
    await userEvent.type(text(), '!');
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    await click('Weiter bearbeiten');
    expect(text()).toHaveValue('Alt!');
    expect(text()).toHaveFocus();
    await userEvent.keyboard('{Backspace}{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('fragt auch beim Wechsel zu einer anderen Notiz', async () => {
    store().addAnnotation('2026-09-07', 'Zweite');
    render(<NotePopover week={week()} annotationId="n1" onClose={() => {}} />);
    await userEvent.type(text(), '!');
    await click('Notiz 2');
    expect(text()).toHaveValue('Alt!');
    await click('Verwerfen');
    expect(text()).toHaveValue('Zweite');
  });

  it('löscht mit Rückgängig-Angebot', async () => {
    render(<NotePopover week={week()} annotationId="n1" onClose={() => {}} />);
    await click('Löschen');
    expect(store().doc!.annotations).toEqual([]);
    const [message, options] = vi.mocked(toast).mock.calls[0] as unknown as [string, { action: { label: string; onClick(): void } }];
    expect(message).toMatch(/Notiz gelöscht/);
    expect(options.action.label).toBe('Rückgängig');
    act(() => options.action.onClick());
    expect(store().doc!.annotations).toMatchObject([{ id: 'n1', text: 'Alt' }]);
  });

  it('Rückgängig nach weiteren Änderungen: gleiche ID, alte Position', async () => {
    store().addAnnotation('2026-09-07', 'Zweite');
    render(<NotePopover week={week()} annotationId="n1" onClose={() => {}} />);
    await click('Löschen');
    act(() => { store().addAnnotation('2026-09-07', 'Dritte'); });
    const [, options] = vi.mocked(toast).mock.calls[0] as unknown as [string, { action: { onClick(): void } }];
    act(() => options.action.onClick());
    const notes = [...store().doc!.annotations].sort((a, b) => a.order - b.order);
    expect(notes.map((n) => [n.text, n.order])).toEqual([['Alt', 0], ['Zweite', 1], ['Dritte', 2]]);
    expect(notes[0].id).toBe('n1');
  });

  it('zeigt das Datum als TT.MM.', () => {
    render(<NotePopover week={week()} annotationId="n1" onClose={() => {}} />);
    expect(screen.getByText('07.09.–11.09.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).not.toHaveTextContent('2026-');
  });
});

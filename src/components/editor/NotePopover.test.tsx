import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { NotePopover } from './NotePopover';

const week = (startDate = '2026-09-07') => ({ index: 2, startDate, endDate: '2026-09-11' });
const text = () => screen.getByLabelText('Text der Anmerkung');
const store = () => usePlannerStore.getState();

beforeEach(() => {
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

  it('meldet eine inzwischen gelöschte Anmerkung und bleibt offen', async () => {
    const onClose = vi.fn();
    render(<NotePopover week={week()} annotationId="n1" onClose={onClose} />);
    await userEvent.type(text(), ' und neu');
    act(() => store().deleteAnnotation('n1'));
    expect(screen.getByRole('alert')).toHaveTextContent('Diese Anmerkung wurde inzwischen gelöscht');
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Als neue Anmerkung anlegen' }));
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

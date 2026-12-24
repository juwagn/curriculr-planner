import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { SchoolyearTab } from './SchoolyearTab';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const sy = () => usePlannerStore.getState().doc!.schoolyear;
const change = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const save = () => userEvent.click(screen.getByRole('button', { name: /^Speichern/ }));

beforeEach(() => {
  vi.clearAllMocks();
  const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  doc.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
  doc.schoolyear.holidays = [{ id: 'h', label: 'Herbstferien', start: '2026-10-12', end: '2026-10-24', type: 'ferien' }];
  usePlannerStore.setState({ doc });
  render(<SchoolyearTab />);
});

describe('SchoolyearTab', () => {
  it.each([
    ['Schuljahr', ''],
    ['Erster Schultag', ''],
    ['Erster Schultag', '0026-08-24'],
    ['Erster Unterrichtstag', ''],
    ['Letzter Schultag', '2026-01-01'],
    ['Bezeichnung der Ferien', ''],
    ['Herbstferien, Beginn', ''],
    ['Herbstferien, Ende', '2026-10-01']
  ])('meldet „%s“ = "%s" am Feld und speichert nicht', async (label, value) => {
    const before = sy();
    const field = screen.getByLabelText(label);
    change(field, value);
    await save();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveFocus();
    expect(toast.success).not.toHaveBeenCalled();
    expect(sy()).toBe(before);
  });

  it('fügt Ferien hinzu und löscht sie', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Herbstferien löschen' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ferien hinzufügen' }));
    await userEvent.type(screen.getByLabelText('Bezeichnung der Ferien'), 'Ostern');
    change(screen.getByLabelText('Ostern, Beginn'), '2027-03-22');
    change(screen.getByLabelText('Ostern, Ende'), '2027-04-03');
    await save();
    expect(sy().holidays).toMatchObject([{ label: 'Ostern', start: '2027-03-22', end: '2027-04-03', type: 'ferien', source: 'manual' }]);
    expect(toast.success).toHaveBeenCalled();
  });
});

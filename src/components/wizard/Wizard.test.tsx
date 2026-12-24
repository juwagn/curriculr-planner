import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Wizard } from './Wizard';

const onCancel = vi.fn();
const onComplete = vi.fn();
const date = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.clearAllMocks();
  render(<Wizard onCancel={onCancel} onComplete={onComplete} />);
});

async function toStep2() {
  date(/Erster Schultag/, '2026-08-24');
  date(/Erster Unterrichtstag/, '2026-08-31');
  date(/Letzter Schultag/, '2027-07-16');
  await click(/Weiter/);
}

describe('Wizard: Abbruch', () => {
  it('schließt ohne Eingabe direkt', async () => {
    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('fragt nach einer Eingabe zurück und behält sie', async () => {
    date(/Erster Schultag/, '2026-08-24');
    await userEvent.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Weiter bearbeiten' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByLabelText(/Erster Schultag/)).toHaveValue('2026-08-24');
    await userEvent.keyboard('{Escape}');
    await click('Verwerfen');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('fragt nicht, wenn alles wieder wie am Anfang ist', async () => {
    date(/Erster Schultag/, '2026-08-24');
    date(/Erster Schultag/, '');
    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('fragt auch in Schritt 2 zurück', async () => {
    await toStep2();
    await userEvent.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});

describe('Wizard: Schritte', () => {
  it('schlägt Quartalsgrenzen aus dem Zeitraum vor', async () => {
    await toStep2();
    expect(screen.getByLabelText('Ende 2. Quartal')).toHaveValue('2027-01-29');
    await click(/Weiter/);
    expect(screen.getByText('Zusammenfassung')).toBeInTheDocument();
  });

  it('behält beim Zurückgehen Quartale und Kategorien', async () => {
    await toStep2();
    date(/Ende 1. Quartal/, '2026-11-13');
    const name = screen.getAllByLabelText('Name der Kategorie')[0];
    await userEvent.clear(name);
    await userEvent.type(name, 'Dienstbesprechung');
    await click(/Zurück/);
    expect(screen.getByLabelText(/Erster Schultag/)).toHaveValue('2026-08-24');
    await click(/Weiter/);
    expect(screen.getByLabelText('Ende 1. Quartal')).toHaveValue('2026-11-13');
    expect(screen.getAllByLabelText('Name der Kategorie')[0]).toHaveValue('Dienstbesprechung');
  });

  it.each([
    ['2028-04-09', /nach dem dritten Quartal/],
    ['0027-04-09', /Jahr zwischen 2000 und 2100/],
    ['2026-12-01', /nach dem Ende des 2. Quartals/],
    ['', /vollständig/]
  ])('weist Ende 3. Quartal „%s“ am Feld ab', async (value, message) => {
    await toStep2();
    date(/Ende 3. Quartal/, value);
    await click(/Weiter/);
    const field = screen.getByLabelText('Ende 3. Quartal');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription(message);
    expect(field).toHaveFocus();
    date(/Ende 3. Quartal/, '2027-04-09');
    expect(field).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lässt Komma und Leerzeichen in Stichwörtern tippen', async () => {
    await toStep2();
    const field = screen.getAllByLabelText(/^Stichwörter für/)[0];
    await userEvent.clear(field);
    await userEvent.type(field, 'runder tisch, fk');
    expect(field).toHaveValue('runder tisch, fk');
    await click(/Weiter/);
    await click(/Plan erstellen/);
    expect(onComplete.mock.calls[0][0].categories[0].keywords).toEqual(['runder tisch', 'fk']);
  });

  it('meldet Fehler in Schritt 1 am Feld und räumt sie nach der Korrektur weg', async () => {
    await click(/Weiter/);
    const field = screen.getByLabelText(/Erster Schultag/);
    expect(field).toHaveFocus();
    expect(field).toHaveAccessibleDescription(/bitte vollständig angeben/);
    date(/Erster Schultag/, '2026-08-24');
    expect(field).not.toHaveAttribute('aria-invalid');
  });

  it('zeigt Daten in der Zusammenfassung als TT.MM.JJJJ', async () => {
    await toStep2();
    await click(/Weiter/);
    expect(screen.getByText('24.08.2026')).toBeInTheDocument();
    expect(screen.getByText(/29\.01\.2027/)).toBeInTheDocument();
    expect(screen.queryByText(/2026-08/)).toBeNull();
  });

  it('bildet das Kürzel neuer Kategorien erst am Ende und eindeutig', async () => {
    await toStep2();
    await click('Kategorie hinzufügen');
    await click(/Zurück/);
    await click(/Weiter/);
    await userEvent.type(screen.getAllByLabelText('Name der Kategorie').at(-1)!, 'Prüfung');
    await click(/Weiter/);
    await click(/Plan erstellen/);
    expect(onComplete.mock.calls[0][0].categories.at(-1)).toMatchObject({ label: 'Prüfung', slug: 'pruefung-2' });
  });

  it('nennt das Halbjahr nur, wenn das 2. Quartal im Januar endet', async () => {
    await toStep2();
    expect(screen.getByText(/Halbjahr im Januar/)).toBeInTheDocument();
    await click(/Zurück/);
    date(/Letzter Schultag/, '2026-12-18');
    await click(/Weiter/);
    expect(screen.getByText(/Vorschlag aus Ihrem Schuljahr/)).toBeInTheDocument();
    expect(screen.queryByText(/Halbjahr/)).toBeNull();
  });
});

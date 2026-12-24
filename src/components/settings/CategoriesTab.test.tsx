import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CategoriesTab } from './CategoriesTab';
import { usePlannerStore, createEmptyDoc } from '@/stores/planner';

function setupDoc() {
  const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  usePlannerStore.setState({ doc, savingState: 'idle' });
  return doc;
}

describe('CategoriesTab', () => {
  beforeEach(() => {
    usePlannerStore.setState({ doc: null, savingState: 'idle' });
    localStorage.clear();
  });

  it('adds a new category row', async () => {
    const doc = setupDoc();
    render(<CategoriesTab />);
    const before = screen.getAllByPlaceholderText('Name').length;
    expect(before).toBe(doc.categories.length);
    await userEvent.click(screen.getByRole('button', { name: '+ Neue Kategorie' }));
    expect(screen.getAllByPlaceholderText('Name')).toHaveLength(before + 1);
  });

  it('deletes an unused category immediately without a dialog', async () => {
    const doc = setupDoc();
    // 'Sondertag' default has no keywords and no events → unused.
    const target = doc.categories.find((c) => c.label === 'Sondertag')!;
    render(<CategoriesTab />);
    await userEvent.click(screen.getByRole('button', { name: `${target.label} löschen` }));
    expect(screen.queryByText('Kategorie löschen')).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('Sondertag')).not.toBeInTheDocument();
  });

  it('opens the reassign dialog when deleting a category in use', async () => {
    const doc = setupDoc();
    const target = doc.categories[0];
    usePlannerStore.getState().addEvent({
      id: 'e1',
      title: 'X',
      start: '2026-09-15',
      end: '2026-09-15',
      allDay: true,
      categoryId: target.id,
      groups: []
    });
    render(<CategoriesTab />);
    await userEvent.click(screen.getByRole('button', { name: `${target.label} löschen` }));
    expect(screen.getByText('Kategorie löschen')).toBeInTheDocument();
  });

  it('lässt Komma und Leerzeichen in Stichwörtern tippen', async () => {
    const doc = setupDoc();
    render(<CategoriesTab />);
    const field = screen.getAllByPlaceholderText('z.B. konferenz, fk')[0];
    await userEvent.clear(field);
    await userEvent.type(field, 'runder tisch, fk,  ');
    expect(field).toHaveValue('runder tisch, fk,  ');
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(field).toHaveValue('runder tisch, fk');
    expect(usePlannerStore.getState().doc!.categories[0]).toMatchObject({ id: doc.categories[0].id, keywords: ['runder tisch', 'fk'] });
  });

  it('speichert beim Umhängen keine unbenannte Kategorie und hängt nichts um', async () => {
    const doc = setupDoc();
    const target = doc.categories[0];
    usePlannerStore.getState().addEvent({
      id: 'e1', title: 'X', start: '2026-09-15', end: '2026-09-15', allDay: true, categoryId: target.id, groups: []
    });
    render(<CategoriesTab />);
    await userEvent.click(screen.getByRole('button', { name: '+ Neue Kategorie' }));
    await userEvent.click(screen.getByRole('button', { name: `${target.label} löschen` }));
    await userEvent.click(screen.getByRole('button', { name: 'Umhängen & löschen' }));
    const after = usePlannerStore.getState().doc!;
    expect(after.categories).toEqual(doc.categories);
    expect(after.events[0].categoryId).toBe(target.id);
  });

  it('vergibt auch für Namen ohne Buchstaben ein gültiges Kürzel', async () => {
    setupDoc();
    render(<CategoriesTab />);
    await userEvent.click(screen.getByRole('button', { name: '+ Neue Kategorie' }));
    await userEvent.type(screen.getAllByPlaceholderText('Name').at(-1)!, '***');
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(usePlannerStore.getState().doc!.categories.at(-1)).toMatchObject({ label: '***', slug: 'kategorie' });
  });
});

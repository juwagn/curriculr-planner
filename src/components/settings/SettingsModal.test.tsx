import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { SettingsModal } from './SettingsModal';
import userEvent from '@testing-library/user-event';
import { useUiStore, type SettingsTab } from '@/stores/ui';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';

describe('SettingsModal sizing', () => {
  beforeEach(() => {
    cleanup();
    useUiStore.setState({ settingsModalOpen: true, settingsTab: 'publish' });
  });

  it('applies a fixed height so the box does not resize per tab', () => {
    render(<SettingsModal />);
    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('h-[min(680px,90vh)]');
  });

  it('uses the same height class regardless of active tab', () => {
    useUiStore.setState({ settingsTab: 'publish' });
    render(<SettingsModal />);
    const short = screen.getByRole('dialog').className;
    cleanup();
    useUiStore.setState({ settingsModalOpen: true, settingsTab: 'info' });
    render(<SettingsModal />);
    const tall = screen.getByRole('dialog').className;
    expect(tall).toBe(short);
  });
});

describe('SettingsModal navigation', () => {
  it('marks the active tab via aria-current on a neutral surface', () => {
    cleanup();
    useUiStore.setState({ settingsModalOpen: true, settingsTab: 'groups' });
    render(<SettingsModal />);
    const active = screen.getByRole('button', { name: 'Gruppen' });
    expect(active).toHaveAttribute('aria-current', 'page');
    expect(active).toHaveClass('aria-[current=page]:bg-[var(--cl-line)]');
    expect(active.style.background).toBe('');
    expect(screen.getByRole('button', { name: 'Kategorien' })).not.toHaveAttribute('aria-current');
  });
});

describe('SettingsModal: ungespeicherte Änderungen', () => {
  const ui = () => useUiStore.getState();
  const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

  function open(tab: SettingsTab) {
    cleanup();
    const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
    doc.schoolyear.quarterBoundaries = ['2026-10-30', '2027-01-29', '2027-04-09'];
    usePlannerStore.setState({ doc });
    useUiStore.setState({ settingsModalOpen: true, settingsTab: tab });
    render(<SettingsModal />);
  }

  const edits: [SettingsTab, () => Promise<unknown>][] = [
    ['schoolyear', () => userEvent.type(screen.getByLabelText('Schuljahr'), 'x')],
    ['categories', () => userEvent.type(screen.getAllByLabelText('Name der Kategorie')[0], 'x')],
    ['groups', () => click('Eltern entfernen')],
    ['templates', () => userEvent.type(screen.getByLabelText('Name'), 'x')],
    ['appearance', () => userEvent.type(screen.getAllByRole('textbox')[0], 'x')]
  ];

  it.each(edits)('%s: Reiterwechsel und Schließen fragen zurück', async (tab, edit) => {
    open(tab);
    await edit();
    await click(/^Info & Datenschutz/);
    expect(ui().settingsTab).toBe(tab);
    await click('Weiter bearbeiten');
    await userEvent.keyboard('{Escape}');
    expect(ui().settingsModalOpen).toBe(true);
    await click('Verwerfen');
    expect(ui().settingsModalOpen).toBe(false);
  });

  it('fragt ohne Änderung und nach dem Speichern nicht', async () => {
    open('groups');
    await click('Eltern entfernen');
    await click('Speichern');
    await click('Kategorien');
    expect(ui().settingsTab).toBe('categories');
    await userEvent.click(screen.getAllByLabelText(/^Stichwörter für/)[0]);
    await userEvent.tab();
    await click('Gruppen');
    expect(ui().settingsTab).toBe('groups');
  });

  it.each<SettingsTab>(['schoolyear', 'categories', 'groups', 'templates'])('%s: alle Felder haben einen Namen', (tab) => {
    open(tab);
    for (const el of document.querySelectorAll('[role=dialog] :is(input:not([type=hidden]), select:not([aria-hidden]), textarea, [role=combobox])')) {
      expect(el).toHaveAccessibleName();
    }
  });

  it('nimmt die Rückfrage nach dem Speichern zurück', async () => {
    open('groups');
    await click('Eltern entfernen');
    await userEvent.keyboard('{Escape}');
    await click('Speichern');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await click('Kollegium entfernen');
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it.each<[SettingsTab, () => Promise<unknown>]>([
    ['schoolyear', () => userEvent.type(screen.getByLabelText('Schuljahr'), 'x{Backspace}')],
    ['categories', () => userEvent.type(screen.getAllByLabelText('Name der Kategorie')[0], 'x{Backspace}')],
    ['groups', async () => {
      await userEvent.type(screen.getByLabelText('Neue Gruppe'), 'AG{Enter}');
      await click('AG entfernen');
    }]
  ])('%s: ändern und zurückändern fragt nicht', async (tab, edit) => {
    open(tab);
    await edit();
    await click(/^Info & Datenschutz/);
    expect(ui().settingsTab).toBe('info');
  });
});

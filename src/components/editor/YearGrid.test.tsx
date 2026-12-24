import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DndContext } from '@dnd-kit/core';
import { YearGrid } from './YearGrid';
import { usePlannerStore, createEmptyDoc } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';

// Missing in jsdom; popover and tooltip measure themselves with it.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

beforeEach(() => {
  const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  doc.events.push({ id: 'e1', title: 'Wandertag', start: '2026-09-15', end: '2026-09-15', allDay: true, categoryId: doc.categories[0].id, groups: [] });
  doc.events.push({ id: 'e2', title: 'Konferenz', start: '2026-09-15', end: '2026-09-15', allDay: true, categoryId: doc.categories[0].id, groups: [] });
  usePlannerStore.setState({ doc });
});

describe('YearGrid', () => {
  it('renders a row per month from Aug 2026 to Jul 2027', () => {
    render(<DndContext><YearGrid /></DndContext>);
    expect(screen.getByText(/Aug 2026/i)).toBeInTheDocument();
    expect(screen.getByText(/Jul 2027/i)).toBeInTheDocument();
  });

  it('renders day-of-month column headers 1..31', () => {
    render(<DndContext><YearGrid /></DndContext>);
    expect(screen.getByRole('columnheader', { name: '1' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: '31' })).toBeInTheDocument();
  });

  it('marks the day cell that holds an event', () => {
    render(<DndContext><YearGrid /></DndContext>);
    expect(screen.getByLabelText(/15\. September 2026/, { selector: 'td' })).toHaveAttribute('data-has-event', 'true');
  });

  it('shows a count indicator when a day holds multiple events', () => {
    render(<DndContext><YearGrid /></DndContext>);
    const cell = screen.getByLabelText(/15\. September 2026/, { selector: 'td' });
    expect(cell).toHaveAttribute('data-event-count', '2');
    expect(cell).toHaveTextContent('2');
  });
});

describe('YearGrid keyboard and names', () => {
  const ui = () => useUiStore.getState().eventModalState;
  const day = (name: RegExp) => screen.getByLabelText(name, { selector: 'td' });

  beforeEach(() => {
    const doc = usePlannerStore.getState().doc!;
    doc.events.push({ id: 'e3', title: 'Schulfest', start: '2026-09-16', end: '2026-09-16', allDay: true, categoryId: doc.categories[4].id, groups: [] });
    doc.schoolyear.holidays = [
      { id: 'h1', label: 'Herbstferien', start: '2026-10-12', end: '2026-10-24', type: 'ferien' },
      { id: 'h2', label: 'Allerheiligen', start: '2026-11-01', end: '2026-11-01', type: 'feiertag' }
    ];
    useUiStore.setState({ eventModalState: { open: false }, armedTemplateId: null });
    render(<DndContext><YearGrid /></DndContext>);
  });

  it('names day, events with category, holidays', () => {
    expect(day(/Dienstag, 15\. September 2026/)).toHaveAccessibleName(/2 Termine: Wandertag \(Konferenz\), Konferenz \(Konferenz\)/);
    expect(day(/12\. Oktober 2026/)).toHaveAccessibleName(/Herbstferien/);
    expect(day(/, 1\. November 2026/)).toHaveAccessibleName(/Allerheiligen/);
  });

  it('has one tab stop and moves it with the arrow keys', async () => {
    const stops = () => [...document.querySelectorAll('td[tabindex="0"]')];
    expect(stops()).toHaveLength(1);
    fireEvent.focus(day(/15\. September 2026/));
    day(/15\. September 2026/).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(day(/16\. September 2026/)).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(day(/16\. Oktober 2026/)).toHaveFocus();
    await userEvent.keyboard('{End}{ArrowDown}');
    expect(day(/30\. November 2026/)).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(day(/, 1\. Dezember 2026/)).toHaveFocus();
    expect(stops()).toEqual([day(/, 1\. Dezember 2026/)]);
  });

  it('Enter creates on an empty day and opens a single event', async () => {
    day(/17\. September 2026/).focus();
    await userEvent.keyboard('{Enter}');
    expect(ui()).toMatchObject({ open: true, mode: 'create', presetDate: '2026-09-17' });
    day(/16\. September 2026/).focus();
    await userEvent.keyboard('{Enter}');
    expect(ui()).toMatchObject({ open: true, mode: 'edit', eventId: 'e3' });
  });

  it.each(['mouse', 'keyboard'])('several events open a choice (%s)', async (how) => {
    const cell = day(/15\. September 2026/);
    if (how === 'mouse') await userEvent.click(cell);
    else {
      cell.focus();
      await userEvent.keyboard('{Enter}');
    }
    expect(ui().open).toBe(false);
    const list = await screen.findByRole('dialog', { name: /15\. September 2026/ });
    expect(within(list).getByRole('button', { name: /Termin anlegen/ })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(cell).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await userEvent.click(await screen.findByRole('button', { name: /Konferenz.*Konferenz/ }));
    expect(ui()).toMatchObject({ open: true, mode: 'edit', eventId: 'e2' });
  });

  it('shows the category as text code and explains it in the legend', () => {
    expect(day(/16\. September 2026/)).toHaveTextContent('So');
    expect(screen.getByRole('list', { name: 'Legende' })).toHaveTextContent(/So\s*Sonderveranstaltung/);
  });
});

describe('YearGrid below 1024 px', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists the events by month', async () => {
    vi.stubGlobal('matchMedia', vi.fn((media: string) => ({ matches: true, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    render(<DndContext><YearGrid /></DndContext>);
    expect(screen.queryByRole('grid')).toBeNull();
    const month = screen.getByRole('region', { name: 'September 2026' });
    const event = within(month).getByRole('button', { name: /Wandertag/ });
    expect(event).toHaveTextContent('Konferenz');
    await userEvent.click(event);
    expect(useUiStore.getState().eventModalState).toMatchObject({ mode: 'edit', eventId: 'e1' });
  });

  it('repeats entries that span several months in each of them', () => {
    const doc = usePlannerStore.getState().doc!;
    doc.events.push({ id: 'long', title: 'Praktikum', start: '2026-09-28', end: '2026-11-06', allDay: true, categoryId: doc.categories[0].id, groups: [] });
    doc.schoolyear.holidays = [{ id: 'w', label: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-06', type: 'ferien' }];
    vi.stubGlobal('matchMedia', vi.fn((media: string) => ({ matches: true, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    render(<DndContext><YearGrid /></DndContext>);
    const inMonth = (name: string) => within(screen.getByRole('region', { name }));
    for (const m of ['September 2026', 'Oktober 2026', 'November 2026']) expect(inMonth(m).getByText('Praktikum')).toBeInTheDocument();
    expect(inMonth('Dezember 2026').queryByText('Praktikum')).toBeNull();
    for (const m of ['Dezember 2026', 'Januar 2027']) expect(inMonth(m).getByText('Weihnachtsferien')).toBeInTheDocument();
  });
});

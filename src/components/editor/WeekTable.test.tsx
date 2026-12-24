import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DndContext, KeyboardSensor, useSensor, useSensors, type DragStartEvent } from '@dnd-kit/core';
import { WeekTable } from './WeekTable';
import { usePlannerStore, createEmptyDoc } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';

function setupDoc() {
  const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  doc.schoolyear.quarterBoundaries = ['2026-10-31', '2027-01-31', '2027-04-15'];
  doc.schoolyear.holidays = [
    { id: 'h1', label: 'Herbstferien', start: '2026-10-19', end: '2026-10-30', type: 'ferien' },
    { id: 'h2', label: 'Osterferien', start: '2027-03-22', end: '2027-04-02', type: 'ferien' }
  ];
  // Teacher event INSIDE the first Herbstferien week (Mon 2026-10-19).
  doc.events.push({
    id: 'ev-ferien',
    title: 'Ferienkonferenz',
    start: '2026-10-19',
    end: '2026-10-19',
    allDay: true,
    categoryId: doc.categories[0].id,
    groups: []
  });
  usePlannerStore.setState({ doc });
  useUiStore.setState({ currentQuarter: 1, density: 'standard' });
}

beforeEach(setupDoc);

describe('WeekTable holiday weeks', () => {
  it('renders events that fall inside a holiday week', () => {
    render(<DndContext><WeekTable /></DndContext>);
    expect(screen.getByText('Ferienkonferenz')).toBeInTheDocument();
  });

  it('still labels the holiday week as Ferien', () => {
    render(<DndContext><WeekTable /></DndContext>);
    expect(screen.getAllByText('Herbstferien').length).toBeGreaterThan(0);
  });

  it('shows a weekend event in a holiday week that has no weekday events', () => {
    const doc = usePlannerStore.getState().doc!;
    doc.events.push({
      id: 'ev-ferien-sa', title: 'Ferien-Sportfest', start: '2026-10-31', end: '2026-10-31',
      allDay: true, categoryId: doc.categories[0].id, groups: []
    });
    usePlannerStore.setState({ doc: { ...doc } });
    render(<DndContext><WeekTable /></DndContext>);
    expect(screen.getByText('Ferien-Sportfest')).toBeInTheDocument();
  });

  it('keeps day cells clickable inside a holiday week with events', () => {
    render(<DndContext><WeekTable /></DndContext>);
    // The Monday cell of the event week must exist as a droppable day cell.
    const block = screen.getByText('Ferienkonferenz');
    const cell = block.closest('td');
    expect(cell).not.toBeNull();
  });
});

describe('WeekTable weekend column', () => {
  function addSaturdayEvent() {
    const doc = usePlannerStore.getState().doc!;
    doc.events.push({
      id: 'ev-sa', title: 'Tag der offenen Tür', start: '2026-09-26', end: '2026-09-26',
      allDay: false, startTime: '10:00', endTime: '14:00', categoryId: doc.categories[0].id, groups: ['Eltern']
    });
    usePlannerStore.setState({ doc: { ...doc } });
  }

  it('renders a Sa/So column header', () => {
    render(<DndContext><WeekTable /></DndContext>);
    expect(screen.getByRole('columnheader', { name: 'Sa/So' })).toBeInTheDocument();
  });

  it('shows Saturday events with their day label and opens them for editing', () => {
    addSaturdayEvent();
    render(<DndContext><WeekTable /></DndContext>);
    expect(screen.getByText('Tag der offenen Tür')).toBeInTheDocument();
    expect(screen.getByText('Sa 26.09.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Tag der offenen Tür'));
    expect(useUiStore.getState().eventModalState).toEqual({ open: true, mode: 'edit', eventId: 'ev-sa' });
  });

  it('creates a new event on Saturday when an empty weekend cell is clicked', () => {
    render(<DndContext><WeekTable /></DndContext>);
    fireEvent.click(screen.getByLabelText('Termin am Wochenende 29.08.–30.08. anlegen'));
    expect(useUiStore.getState().eventModalState).toEqual({ open: true, mode: 'create', presetDate: '2026-08-29' });
  });
});

describe('WeekTable day cells by keyboard', () => {
  const stops = () => screen.getAllByRole('button', { name: /^Termin am|^Notizen der/ }).filter((b) => b.tabIndex === 0);
  const day = (name: RegExp) => screen.getByRole('button', { name });

  beforeEach(() => useUiStore.setState({ eventModalState: { open: false }, armedTemplateId: null }));

  it('offers one tab stop, arrows move between days', async () => {
    render(<DndContext><WeekTable /></DndContext>);
    expect(stops()).toHaveLength(1);
    act(() => day(/Montag, 31\. August/).focus());
    await userEvent.keyboard('{ArrowRight}');
    expect(day(/Dienstag, 1\. September/)).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(day(/Dienstag, 8\. September/)).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(day(/Notizen der Schulwoche 02/)).toHaveFocus();
    expect(stops()).toHaveLength(1);
  });

  it('Enter creates an event on the day', async () => {
    render(<DndContext><WeekTable /></DndContext>);
    act(() => day(/Dienstag, 1\. September/).focus());
    await userEvent.keyboard('{Enter}');
    expect(useUiStore.getState().eventModalState).toMatchObject({ open: true, mode: 'create', presetDate: '2026-09-01' });
  });

  it('Enter places the armed template as a draft', async () => {
    const doc = usePlannerStore.getState().doc!;
    doc.templates = [{ id: 't1', name: 'Dienstbesprechung', categoryId: doc.categories[2].id, allDay: false, startTime: '14:00', endTime: '15:00', defaultGroups: ['Kollegium'] }];
    useUiStore.setState({ armedTemplateId: 't1' });
    render(<DndContext><WeekTable /></DndContext>);
    act(() => day(/Dienstag, 1\. September/).focus());
    await userEvent.keyboard('{Enter}');
    expect(useUiStore.getState().eventModalState).toMatchObject({
      open: true, mode: 'create', presetDate: '2026-09-01',
      draft: { title: 'Dienstbesprechung', categoryId: doc.categories[2].id, startTime: '14:00', endTime: '15:00', groups: ['Kollegium'] }
    });
    expect(useUiStore.getState().armedTemplateId).toBeNull();
    expect(usePlannerStore.getState().doc!.events).toHaveLength(1);
  });
});

describe('WeekTable note dialog across the 1024 px breakpoint', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the typed text when table and agenda swap', async () => {
    let narrow = false;
    const listeners = new Set<() => void>();
    vi.stubGlobal('matchMedia', (media: string) => ({
      get matches() { return narrow; },
      media,
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn)
    }));
    render(<DndContext><WeekTable /></DndContext>);
    await userEvent.click(screen.getAllByText('Notiz hinzufügen')[0]);
    await userEvent.type(screen.getByRole('textbox'), 'Raumplan');
    narrow = true;
    act(() => listeners.forEach((fn) => fn()));
    expect(screen.queryByRole('table', { hidden: true })).toBeNull();
    expect(screen.getByRole('textbox')).toHaveValue('Raumplan');
  });
});

describe('WeekTable multi-day events', () => {
  function Table({ onDragStart }: { onDragStart(e: DragStartEvent): void }) {
    return <DndContext sensors={useSensors(useSensor(KeyboardSensor))} onDragStart={onDragStart}><WeekTable /></DndContext>;
  }

  it('drags the segment that was picked up, and shows every segment in forced colors', async () => {
    const doc = usePlannerStore.getState().doc!;
    doc.events = [{ id: 'e1', title: 'Fahrt', start: '2026-08-25', end: '2026-08-27', allDay: true, categoryId: doc.categories[0].id, groups: [] }];
    const onDragStart = vi.fn();
    render(<Table onDragStart={onDragStart} />);
    const segments = screen.getAllByTitle('Fahrt');
    expect(segments).toHaveLength(3);
    for (const el of segments) expect(el).toHaveClass('forced-colors:border-[CanvasText]');
    segments[0].focus();
    await userEvent.keyboard('[Space]');
    expect(onDragStart.mock.calls[0][0].active.data.current).toMatchObject({ eventId: 'e1', segmentDate: '2026-08-25' });
    await userEvent.keyboard('{Escape}');
  });
});

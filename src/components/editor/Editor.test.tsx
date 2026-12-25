import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';
import { Editor } from './Editor';

beforeEach(() => {
  const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  doc.schoolyear.quarterBoundaries = ['2026-10-31', '2027-01-31', '2027-04-15'];
  doc.events.push({
    id: 'e1', title: 'Gesamtkonferenz', start: '2026-09-02', end: '2026-09-02', allDay: true,
    categoryId: doc.categories[0].id, groups: []
  });
  doc.templates.push({ id: 't1', name: 'Dienstbesprechung', categoryId: doc.categories[0].id, allDay: true, defaultGroups: [] });
  usePlannerStore.setState({ doc });
  usePlannerStore.getState().addAnnotation('2026-08-31', 'Raumplan prüfen');
  useUiStore.setState({
    currentQuarter: 1, density: 'standard', viewMode: 'table', eventModalState: { open: false },
    notesSidebarOpen: false, templatesSidebarOpen: false, armedTemplateId: null
  });
  render(<Editor onSwitchPlan={() => {}} />);
  // The editor opens in today's quarter; these tests look at the first one.
  act(() => useUiStore.getState().setQuarter(1));
});

// first match: the drag overlay repeats the title while dragging
const eventButton = () => screen.getAllByText('Gesamtkonferenz')[0].closest('button')!;

describe('Editor keyboard access', () => {
  it('opens an event with Enter and returns the focus on Escape', async () => {
    eventButton().focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: 'Termin bearbeiten' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(eventButton()).toHaveFocus());
  });

  it('starts dragging with Space instead of opening the event', async () => {
    eventButton().focus();
    await userEvent.keyboard('[Space]');
    await waitFor(() => expect(eventButton()).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.keyboard('{Escape}');
  });

  it('opens a note from its drag handle with Enter', async () => {
    screen.getByRole('button', { name: 'Notiz ziehen' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: /Notizen/ })).toBeInTheDocument();
  });
});

describe('Editor side panels', () => {
  it('notes panel: named close button, aria-expanded, Escape closes and returns focus', async () => {
    const trigger = screen.getByRole('button', { name: 'Notizen' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Notizen schließen' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('complementary', { name: 'Notizen' })).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('Escape in the note dialog keeps the notes panel open', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Notizen' }));
    const panel = screen.getByRole('complementary', { name: 'Notizen' });
    await userEvent.click(within(panel).getByText('Raumplan prüfen'));
    expect(screen.getByRole('dialog', { name: /Notizen/ })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('complementary', { name: 'Notizen' })).toBeInTheDocument();
  });

  it('templates: aria-pressed marks the armed template, Escape disarms it', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Vorlagen' }));
    const template = screen.getByRole('button', { name: 'Dienstbesprechung' });
    expect(template).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(template);
    expect(template).toHaveAttribute('aria-pressed', 'true');
    await userEvent.keyboard('{Escape}');
    expect(template).toHaveAttribute('aria-pressed', 'false');
    expect(useUiStore.getState().armedTemplateId).toBeNull();
  });
});

describe('Editor week table semantics', () => {
  it('exposes the school week as row header', () => {
    expect(screen.getByRole('rowheader', { name: /Schulwoche 01/ })).toHaveAttribute('scope', 'row');
    for (const th of screen.getAllByRole('columnheader')) expect(th).toHaveAttribute('scope', 'col');
  });
});

describe('Editor start quarter', () => {
  afterEach(() => vi.useRealTimers());
  const quarter = () => useUiStore.getState().currentQuarter;
  const openOn = (today: Date, before: 1 | 2 | 3 | 4) => {
    cleanup();
    vi.useFakeTimers({ now: today, toFake: ['Date'] });
    useUiStore.setState({ currentQuarter: before });
    render(<Editor onSwitchPlan={() => {}} />);
  };

  it("opens a plan in today's quarter, later changes keep the chosen one", () => {
    openOn(new Date(2027, 1, 10), 1);
    expect(quarter()).toBe(3);
    act(() => useUiStore.getState().setQuarter(2));
    act(() => { usePlannerStore.getState().addAnnotation('2026-08-31', 'Neu'); });
    expect(quarter()).toBe(2);
  });

  it('starts with the first quarter if today is outside the schoolyear', () => {
    openOn(new Date(2026, 5, 1), 3);
    expect(quarter()).toBe(1);
  });
});

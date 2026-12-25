import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createEmptyDoc, usePlannerStore } from '@/stores/planner';
import { TemplatesTab } from './TemplatesTab';

const template = () => usePlannerStore.getState().doc!.templates[0];

beforeEach(() => {
  const doc = createEmptyDoc('Test', '2026/27', '2026-08-24', '2026-08-31', '2027-07-16');
  doc.templates = [{
    id: 't1', name: 'Konferenz', categoryId: doc.categories[0].id, allDay: false, startTime: '14:00', endTime: '16:00', defaultGroups: []
  }];
  usePlannerStore.setState({ doc });
  render(<TemplatesTab />);
});

describe('TemplatesTab', () => {
  it('schreibt ein geleertes Namensfeld nicht in den Plan', async () => {
    const name = screen.getByLabelText('Name der Vorlage');
    await userEvent.clear(name);
    expect(name).toHaveValue('');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(template().name).toBe('Konferenz');
    await userEvent.type(name, 'Teamsitzung');
    expect(template().name).toBe('Teamsitzung');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('schreibt eine geleerte Uhrzeit nicht in den Plan', () => {
    fireEvent.change(screen.getByLabelText('Startzeit'), { target: { value: '' } });
    expect(template().startTime).toBe('14:00');
    fireEvent.change(screen.getByLabelText('Startzeit'), { target: { value: '15:00' } });
    expect(template().startTime).toBe('15:00');
  });
});

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IcsImportDialog } from './IcsImportDialog';
import type { ParsedEvent } from '@/lib/ics-import';
import type { Category } from '@/types';

const categories: Category[] = [
  { id: 'k', label: 'Konferenz', color: '#0058A0', slug: 'konferenz', keywords: ['konferenz'] },
  { id: 's', label: 'Sondertag', color: '#FFC857', slug: 'sondertag', keywords: [] }
];
const day = (summary: string): ParsedEvent => ({ uid: summary, summary, start: '2026-09-15', end: '2026-09-15', allDay: true, categories: [] });

function open(parsed: ParsedEvent[], notices?: string[]) {
  const onConfirm = vi.fn();
  render(<IcsImportDialog open parsed={parsed} notices={notices} categories={categories} targetSchoolyear={null} onCancel={vi.fn()} onConfirm={onConfirm} />);
  return onConfirm;
}

describe('IcsImportDialog', () => {
  it('explains in plain words where events without a match go', () => {
    open([day('Konferenz'), day('Ausflug')]);
    expect(screen.getByText('2 Termine gefunden')).toBeInTheDocument();
    expect(screen.getByText('1 Termin ohne erkannte Kategorie wird der Kategorie „Sondertag“ zugeordnet.')).toBeInTheDocument();
    expect(screen.queryByText(/Fallback/)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Hinweis/ })).not.toBeInTheDocument();
  });

  it('lists the notices of the import', async () => {
    const onConfirm = open([day('Konferenz')], ['„Fest“ (15.09.2026): abgesagt, nicht übernommen.', 'Zweiter Hinweis']);
    expect(screen.getByRole('region', { name: '2 Hinweise zur Datei' })).toHaveTextContent('abgesagt, nicht übernommen');
    await userEvent.click(screen.getByRole('button', { name: '1 Termin übernehmen' }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('offers no import when every entry was skipped', () => {
    open([], ['„Fest“ (15.09.2026): abgesagt, nicht übernommen.']);
    expect(screen.getByRole('button', { name: '0 Termine übernehmen' })).toBeDisabled();
  });
});

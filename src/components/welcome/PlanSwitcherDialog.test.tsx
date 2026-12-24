import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlanSwitcherDialog } from './PlanSwitcherDialog';
import { createDemoDoc } from '@/lib/demo';
import { storage } from '@/lib/storage';
import { usePlannerStore } from '@/stores/planner';

const props = {
  open: true, onClose: vi.fn(), onCreateNew: vi.fn(),
  onOpenDoc: vi.fn().mockResolvedValue(true), onImportJson: vi.fn().mockResolvedValue(true),
};
const doc = createDemoDoc();
const click = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }));

beforeEach(async () => {
  vi.clearAllMocks();
  localStorage.clear();
  await storage.saveDoc(doc);
  usePlannerStore.getState().setDoc(doc);
});

describe('PlanSwitcherDialog', () => {
  it('deleting the open plan closes it', async () => {
    render(<PlanSwitcherDialog {...props} />);
    await click(`${doc.meta.name} löschen`);
    await click('Löschen');
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
    expect(usePlannerStore.getState().doc).toBeNull();
    expect(storage.getRawDoc(doc.schoolyear.id)).toBeNull();
  });

  it('shows damaged plans with their raw data and deletes them only after a question', async () => {
    localStorage.setItem('curriculr-planner:doc:kaputt', '{"x');
    localStorage.setItem('curriculr-planner:docs', JSON.stringify([doc.schoolyear.id, 'kaputt']));
    render(<PlanSwitcherDialog {...props} />);
    expect(await screen.findByRole('button', { name: /^Rohdaten von/ })).toBeInTheDocument();
    await click(/ohne lesbaren Namen löschen/);
    expect(storage.getRawDoc('kaputt')).toBe('{"x');
    await click('Löschen');
    await waitFor(() => expect(storage.getRawDoc('kaputt')).toBeNull());
  });

  it('loads a JSON backup and asks before replacing a plan', async () => {
    render(<PlanSwitcherDialog {...props} />);
    const json = JSON.stringify(doc);
    const file = new File([json], 'b.json', { type: 'application/json' });
    file.text = async () => json;
    await userEvent.upload(await screen.findByLabelText('JSON-Backup auswählen'), file);
    expect(await screen.findByText('Bestehenden Plan überschreiben?')).toBeInTheDocument();
    expect(props.onImportJson).not.toHaveBeenCalled();
    await click('Überschreiben');
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
    expect(props.onImportJson).toHaveBeenCalledOnce();
  });
});

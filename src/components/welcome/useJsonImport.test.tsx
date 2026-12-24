import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { createDemoDoc } from '@/lib/demo';
import type { PlannerDocument } from '@/types';
import { useJsonImport } from './useJsonImport';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

function Harness({ onImport }: { onImport(doc: PlannerDocument): void }) {
  return useJsonImport(onImport).importUi;
}
function backup(size: number) {
  const text = JSON.stringify(createDemoDoc());
  const file = new File([text], 'plan.json', { type: 'application/json' });
  Object.defineProperty(file, 'size', { value: size });
  return Object.assign(file, { text: vi.fn(async () => text) });
}
const MB = 1024 * 1024;

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

it('refuses a file over 10 MB without reading it', async () => {
  const onImport = vi.fn();
  render(<Harness onImport={onImport} />);
  const file = backup(10 * MB + 1);
  await userEvent.upload(screen.getByLabelText('JSON-Backup auswählen'), file);
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/höchstens 10 MB/)));
  expect(file.text).not.toHaveBeenCalled();
  expect(onImport).not.toHaveBeenCalled();
});

it('takes a file of exactly 10 MB', async () => {
  const onImport = vi.fn();
  render(<Harness onImport={onImport} />);
  await userEvent.upload(screen.getByLabelText('JSON-Backup auswählen'), backup(10 * MB));
  await waitFor(() => expect(onImport).toHaveBeenCalledOnce());
  expect(toast.error).not.toHaveBeenCalled();
});

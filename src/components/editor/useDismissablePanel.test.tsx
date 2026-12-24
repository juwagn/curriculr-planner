import { useState } from 'react';
import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useDismissablePanel } from './useDismissablePanel';

function Panel({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const ref = useDismissablePanel<HTMLElement>(open, () => setOpen(false));
  return (
    <>
      <button onClick={() => setOpen(true)}>{name} öffnen</button>
      {open && <aside ref={ref} aria-label={name} />}
    </>
  );
}

it('Esc closes only the panel opened last', async () => {
  render(<><Panel name="Notizen" /><Panel name="Konflikte" /></>);
  await userEvent.click(screen.getByText('Konflikte öffnen'));
  await userEvent.click(screen.getByText('Notizen öffnen'));
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('complementary', { name: 'Notizen' })).toBeNull();
  expect(screen.getByRole('complementary', { name: 'Konflikte' })).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('complementary')).toBeNull();
});

import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { Button } from './button';
import { Toaster } from './sonner';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from './dialog';

function Sample({ children }: { children?: React.ReactNode }) {
  return (
    <Dialog open>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Termin bearbeiten</DialogTitle>
        <p>Inhalt</p>
        {children}
        <DialogFooter>
          <button>Speichern</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

describe('DialogContent layout', () => {
  it('limits the height to the visible viewport and scrolls only the body', () => {
    render(<Sample />);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveClass('max-h-[calc(100dvh-1rem)]', 'flex', 'flex-col', 'overflow-hidden');
    const body = dialog.querySelector('[data-slot=dialog-body]');
    expect(body).toHaveClass('min-h-0', 'overflow-y-auto');
    expect(body).toContainElement(screen.getByText('Inhalt'));
  });

  it('keeps title and close button outside the scrolling body, the footer sticks to its end', () => {
    render(<Sample />);
    const body = screen.getByRole('dialog').querySelector('[data-slot=dialog-body]');
    expect(body).not.toContainElement(screen.getByRole('heading', { name: 'Termin bearbeiten' }));
    expect(body).not.toContainElement(screen.getByRole('button', { name: 'Schließen' }));
    expect(screen.getByText('Speichern').parentElement).toHaveClass('sticky', 'bottom-0');
  });

  it('lets a dialog choose its own width', () => {
    render(
      <Dialog open>
        <DialogContent className="max-w-lg" aria-describedby={undefined}><DialogTitle>Breit</DialogTitle></DialogContent>
      </Dialog>
    );
    const { className } = screen.getByRole('dialog');
    expect(className).toContain('max-w-lg');
    expect(className).not.toContain('max-w-sm');
  });

  it('adds no second scroll container when the dialog scrolls its own panes', () => {
    render(
      <Dialog open>
        <DialogContent scrollBody={false} aria-describedby={undefined}>
          <DialogTitle>Hilfe</DialogTitle>
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByRole('dialog').querySelector('[data-slot=dialog-body]')).toBeNull();
  });
});

describe('DialogContent focus visibility', () => {
  it('scrolls the focused field into view (Radix focuses without scrolling)', () => {
    const scroll = vi.fn();
    const onFocus = vi.fn();
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined} onFocus={onFocus}>
          <DialogTitle>Titel</DialogTitle>
          <input aria-label="Feld" ref={(el) => { if (el) el.scrollIntoView = scroll; }} />
        </DialogContent>
      </Dialog>
    );
    onFocus.mockClear();
    scroll.mockClear();
    act(() => { screen.getByRole('button', { name: 'Schließen' }).focus(); });
    act(() => { screen.getByLabelText('Feld').focus({ preventScroll: true }); });
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
    expect(onFocus).toHaveBeenCalledTimes(2);
  });
});

describe('DialogContent focus return', () => {
  function Harness({ removeOpener = false }: { removeOpener?: boolean }) {
    const [open, setOpen] = useState(false);
    const [gone, setGone] = useState(false);
    return (
      <>
        <section aria-label="Montag">
          {!gone && <button onClick={() => setOpen(true)}>Öffnen</button>}
        </section>
        {open && (
          <Dialog open onOpenChange={(o) => { if (!o) { setGone(removeOpener); setOpen(false); } }}>
            <DialogContent aria-describedby={undefined}>
              <DialogTitle>Titel</DialogTitle>
              <input autoFocus aria-label="Feld" />
            </DialogContent>
          </Dialog>
        )}
      </>
    );
  }

  it('returns focus to the element that opened the dialog', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByText('Öffnen'));
    expect(screen.getByLabelText('Feld')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByText('Öffnen')).toHaveFocus());
  });

  it('falls back to the surrounding region when the opener is gone', async () => {
    render(<Harness removeOpener />);
    await userEvent.click(screen.getByText('Öffnen'));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByRole('region', { name: 'Montag' })).toHaveFocus());
  });

  it('returns to the opener of the first dialog when dialogs are chained', async () => {
    function Chain() {
      const [step, setStep] = useState(0);
      return (
        <>
          <button onClick={() => setStep(1)}>Start</button>
          {step === 1 && (
            <Dialog open>
              <DialogContent aria-describedby={undefined}>
                <DialogTitle>Eins</DialogTitle>
                <button onClick={() => setStep(2)}>Weiter</button>
              </DialogContent>
            </Dialog>
          )}
          {step === 2 && (
            <Dialog open onOpenChange={() => setStep(0)}>
              <DialogContent aria-describedby={undefined}><DialogTitle>Zwei</DialogTitle></DialogContent>
            </Dialog>
          )}
        </>
      );
    }
    render(<Chain />);
    await userEvent.click(screen.getByText('Start'));
    await userEvent.click(screen.getByText('Weiter'));
    expect(screen.getByRole('dialog', { name: 'Zwei' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByText('Start')).toHaveFocus());
  });
});

describe('Button inside dialogs', () => {
  it('names the optional footer close button in German', () => {
    render(
      <Dialog open>
        <DialogContent showCloseButton={false} aria-describedby={undefined}>
          <DialogTitle>Titel</DialogTitle>
          <DialogFooter showCloseButton><Button>Speichern</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByRole('button', { name: 'Schließen' })).toBeInTheDocument();
  });
});

// Missing in jsdom; the toast calls it on pointerdown.
HTMLElement.prototype.setPointerCapture ??= () => {};

describe('Dialog and toasts', () => {
  it('lets a toast action be clicked without closing the dialog', async () => {
    const onOpenChange = vi.fn();
    const undo = vi.fn();
    render(
      <>
        <Toaster />
        <Dialog open onOpenChange={onOpenChange}>
          <DialogContent aria-describedby={undefined}><DialogTitle>Titel</DialogTitle></DialogContent>
        </Dialog>
      </>
    );
    act(() => { toast('Termin gelöscht.', { action: { label: 'Rückgängig', onClick: undo } }); });
    await userEvent.click(await screen.findByText('Rückgängig'));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

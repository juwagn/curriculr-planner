import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { storage } from '@/lib/storage';
import type { PlannerDocument } from '@/types';

/** A year's plan has a few hundred KB; reading a huge file would freeze the tab. */
const MAX_MB = 10;

/**
 * Reads a JSON backup and asks before it replaces a plan on this device. `pickFile` opens the
 * file picker; `importUi` (hidden input and question) has to be rendered once.
 */
export function useJsonImport(onImport: (doc: PlannerDocument) => void): { pickFile(): void; importUi: ReactNode } {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PlannerDocument | null>(null);

  const handleFile = async (file: File) => {
    if (file.size > MAX_MB * 1024 * 1024) {
      toast.error(`Import fehlgeschlagen: Die Datei ist zu groß (höchstens ${MAX_MB} MB). Bitte wählen Sie ein JSON-Backup dieses Planers.`);
      return;
    }
    try {
      const doc = await storage.importJson(await file.text());
      // Also for a stored plan that cannot be read: its data would be gone.
      if (storage.getRawDoc(doc.schoolyear.id) !== null) setPending(doc);
      else onImport(doc);
    } catch (e) {
      toast.error('Import fehlgeschlagen: ' + (e as Error).message);
    }
  };

  const importUi = (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        aria-label="JSON-Backup auswählen"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleFile(f); e.target.value = ''; }}
      />
      <Dialog open={pending !== null} onOpenChange={(o) => { if (!o) setPending(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bestehenden Plan überschreiben?</DialogTitle>
          </DialogHeader>
          <DialogDescription className="m-0 text-[14px] text-[var(--color-ink-500)]">
            Dieser Plan liegt bereits auf diesem Gerät. Das Backup „{pending?.meta.name}“ überschreibt ihn unwiderruflich.
          </DialogDescription>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPending(null)}>Abbrechen</Button>
            <Button
              onClick={() => {
                if (pending) onImport(pending);
                setPending(null);
              }}
            >
              Überschreiben
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  return { pickFile: () => inputRef.current?.click(), importUi };
}

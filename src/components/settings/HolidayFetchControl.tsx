import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { fetchHolidays, mergeFetchedHolidays, GERMAN_STATES } from '@/lib/holidays-api';
import type { Holiday, ISODate } from '@/types';

interface Props {
  stateCode?: string;
  from: ISODate;
  to: ISODate;
  holidays: Holiday[];
  onApply(holidays: Holiday[], stateCode: string): void;
}

interface Pending {
  fetched: Holiday[];
  /** The state it was fetched for; the selection may have changed since. */
  stateCode: string;
  ferien: number;
  feiertage: number;
}

export function HolidayFetchControl({ stateCode, from, to, holidays, onApply }: Props) {
  const stateId = useId();
  const [selected, setSelected] = useState(stateCode ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nothingFound, setNothingFound] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const canFetch = !!selected && !!from && !!to && !loading;

  const handleFetch = async () => {
    setError(null);
    setPending(null);
    setNothingFound(false);
    if (!from || !to) {
      setError('Bitte zuerst Erster Schultag und Letzter Schultag ausfüllen.');
      return;
    }
    setLoading(true);
    try {
      const fetched = await fetchHolidays(selected, from, to);
      if (fetched.length === 0) {
        setNothingFound(true);
        return;
      }
      setPending({
        fetched,
        stateCode: selected,
        ferien: fetched.filter((h) => h.type === 'ferien').length,
        feiertage: fetched.filter((h) => h.type === 'feiertag').length
      });
    } catch (err) {
      console.error('Ferien/Feiertage-Abruf fehlgeschlagen:', err);
      const reason =
        err instanceof TypeError
          ? 'Keine Verbindung zu openholidaysapi.org, eventuell sperrt das Schulnetz die Adresse.'
          : err instanceof Error
            ? err.message
            : String(err);
      setError(`Abruf fehlgeschlagen: ${reason} Bitte tragen Sie die Daten von Hand ein.`);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    if (!pending) return;
    // Merge now, not when fetching: rows may have been added in the meantime.
    onApply(mergeFetchedHolidays(holidays, pending.fetched), pending.stateCode);
    setSelected(pending.stateCode);
    setPending(null);
  };

  return (
    <div className="space-y-3 rounded-[var(--radius-default)] border border-[var(--color-ink-200)] bg-[var(--color-paper-bg)]/40 p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Label htmlFor={stateId} className="mb-1.5">Bundesland</Label>
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger id={stateId} className="w-[240px] max-w-full">
              <SelectValue placeholder="Bundesland wählen" />
            </SelectTrigger>
            <SelectContent>
              {GERMAN_STATES.map((s) => (
                <SelectItem key={s.code} value={s.code}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" disabled={!canFetch} onClick={handleFetch}>
          {loading ? 'Wird abgerufen …' : 'Ferien & Feiertage abrufen'}
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-default)] p-2 text-[13px]"
          style={{ background: 'var(--color-danger-bg)', color: 'var(--color-status-red)' }}
        >
          {error}
        </div>
      )}

      {nothingFound && (
        <p role="status" className="text-[13px] text-[var(--color-ink-900)]">
          Für diesen Zeitraum wurden keine Ferien und Feiertage gefunden. Ihre Einträge bleiben unverändert.
        </p>
      )}

      {pending && (
        <div className="flex flex-wrap items-center gap-3 text-[13px] text-[var(--color-ink-900)]">
          <span>
            {pending.ferien} Ferien und {pending.feiertage} Feiertage gefunden. Früher abgerufene
            Einträge ersetzen? Eigene Einträge bleiben.
          </span>
          <Button size="sm" onClick={handleConfirm}>
            Übernehmen
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPending(null)}>
            Abbrechen
          </Button>
        </div>
      )}
    </div>
  );
}

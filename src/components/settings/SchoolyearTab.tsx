import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateInput } from '@/components/ui/date-input';
import { Label } from '@/components/ui/label';
import { usePlannerStore } from '@/stores/planner';
import type { Holiday } from '@/types';
import { toast } from 'sonner';
import { HolidayFetchControl } from './HolidayFetchControl';
import { validateSchoolyear, type FieldProblem } from '@/lib/plan-validation';
import { CircleAlert, Plus, Trash2 } from 'lucide-react';
import { getQuarterRange, snapToFriday, suggestQuarterBoundaries } from '@/lib/schoolweeks';

export function SchoolyearTab() {
  const doc = usePlannerStore((s) => s.doc);
  const updateSY = usePlannerStore((s) => s.updateSchoolyear);
  const [sy, setSy] = useState(() => doc?.schoolyear);
  const [problem, setProblem] = useState<FieldProblem | null>(null);
  const uid = useId();

  if (!doc || !sy) return null;

  const qb: string[] = sy.quarterBoundaries.length === 3 ? [...sy.quarterBoundaries] : ['', '', ''];
  const setQB = (i: number, v: string) => {
    const next = [...qb];
    next[i] = v;
    setSy({ ...sy, quarterBoundaries: next });
  };
  const applySuggestion = () => {
    const sug = suggestQuarterBoundaries({ ...doc, schoolyear: sy });
    if (sug.every((s) => s === null)) {
      toast.error('Keine "Ende N. Quartal"-Anmerkungen im Plan gefunden');
      return;
    }
    const next = qb.map((cur, i) => sug[i] ?? cur);
    setSy({ ...sy, quarterBoundaries: next });
    toast.success('Quartalsgrenzen aus Plan übernommen – bitte prüfen und speichern');
  };
  const qbValid =
    qb.every(Boolean) &&
    qb[0] < qb[1] && qb[1] < qb[2] &&
    qb[0] > sy.firstSchoolDay && snapToFriday(qb[2]) < sy.lastSchoolDay;

  const inputId = (field: string) => `${uid}-${field}`;
  const messageId = `${uid}-problem`;
  const fieldProps = (field: string) => ({
    id: inputId(field),
    ...(problem?.field === field ? { 'aria-invalid': true as const, 'aria-describedby': messageId } : {})
  });

  const save = () => {
    const found =
      validateSchoolyear(sy) ??
      (qbValid ? null : { field: 'quarter-0', message: 'Quartalsgrenzen ungültig. Bitte korrigieren Sie die Daten.' });
    setProblem(found);
    if (found) {
      document.getElementById(inputId(found.field))?.focus();
      return;
    }
    if (updateSY(sy)) toast.success('Schuljahr-Daten gespeichert');
  };

  const addHoliday = () => {
    setSy({
      ...sy,
      holidays: [...sy.holidays, { id: crypto.randomUUID(), label: '', start: '', end: '', type: 'ferien', source: 'manual' }]
    });
  };
  const removeHoliday = (id: string) => {
    setProblem(null);
    setSy({ ...sy, holidays: sy.holidays.filter((h) => h.id !== id) });
  };

  const updateHol = (id: string, patch: Partial<Holiday>) => {
    setSy({ ...sy, holidays: sy.holidays.map((h) => (h.id === id ? { ...h, ...patch } : h)) });
  };

  return (
    <div className="space-y-5">
      <div>
        <Label htmlFor={inputId('label')} className="mb-1.5">Schuljahr</Label>
        <Input
          {...fieldProps('label')}
          className="max-w-xs"
          value={sy.label}
          onChange={(e) => setSy({ ...sy, label: e.target.value })}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label htmlFor={inputId('firstSchoolDay')} className="mb-1.5">Erster Schultag</Label>
          <DateInput {...fieldProps('firstSchoolDay')} value={sy.firstSchoolDay} onValueChange={(v) => setSy({ ...sy, firstSchoolDay: v })} />
        </div>
        <div>
          <Label htmlFor={inputId('firstTeachingDay')} className="mb-1.5">Erster Unterrichtstag</Label>
          <DateInput {...fieldProps('firstTeachingDay')} value={sy.firstTeachingDay} onValueChange={(v) => setSy({ ...sy, firstTeachingDay: v })} />
        </div>
        <div>
          <Label htmlFor={inputId('lastSchoolDay')} className="mb-1.5">Letzter Schultag</Label>
          <DateInput {...fieldProps('lastSchoolDay')} value={sy.lastSchoolDay} onValueChange={(v) => setSy({ ...sy, lastSchoolDay: v })} />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Quartalsgrenzen</Label>
          <Button variant="outline" size="sm" onClick={applySuggestion}>
            Aus Plan vorschlagen
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i}>
              <Label htmlFor={inputId(`quarter-${i}`)} className="mb-1.5 text-[12px] text-[var(--color-ink-500)]">
                Ende {i + 1}. Quartal
              </Label>
              <DateInput {...fieldProps(`quarter-${i}`)} value={qb[i] ?? ''} onValueChange={(v) => setQB(i, v)} />
            </div>
          ))}
        </div>
        <div className="mt-2 space-y-0.5 text-[12px] text-[var(--color-ink-500)] tabular-nums">
          {qbValid
            ? ([1, 2, 3, 4] as const).map((q) => {
                const r = getQuarterRange(q, { ...sy, quarterBoundaries: qb });
                return <div key={q}>Q{q}: {r.startDate} – {r.endDate}</div>;
              })
            : <div className="text-[var(--color-danger,#b91c1c)]">Grenzen müssen aufsteigend und innerhalb des Schuljahres liegen.</div>}
        </div>
      </div>

      <HolidayFetchControl
        stateCode={sy.stateCode}
        from={sy.firstSchoolDay}
        to={sy.lastSchoolDay}
        holidays={sy.holidays}
        onApply={(holidays, stateCode) => setSy({ ...sy, holidays, stateCode })}
      />

      <div>
        <Label className="mb-2">Ferien</Label>
        <div className="space-y-2">
          <div className="hidden sm:grid grid-cols-[1fr_minmax(140px,1fr)_minmax(140px,1fr)_2.75rem] gap-2 text-[12px] text-[var(--color-ink-500)] px-1">
            <span>Bezeichnung</span>
            <span>Von</span>
            <span>Bis</span>
            <span />
          </div>
          {sy.holidays.map((h) => (
            <div
              key={h.id}
              className="grid gap-2 grid-cols-[1fr_2.75rem] sm:grid-cols-[1fr_minmax(140px,1fr)_minmax(140px,1fr)_2.75rem]"
            >
              <Input {...fieldProps(`${h.id}:label`)} aria-label="Bezeichnung der Ferien" placeholder="z.B. Herbstferien" value={h.label} onChange={(e) => updateHol(h.id, { label: e.target.value })} />
              <DateInput {...fieldProps(`${h.id}:start`)} className="max-sm:col-span-2" aria-label={`${h.label || 'Ferien'}, Beginn`} value={h.start} onValueChange={(v) => updateHol(h.id, { start: v })} />
              <DateInput {...fieldProps(`${h.id}:end`)} className="max-sm:col-span-2" aria-label={`${h.label || 'Ferien'}, Ende`} value={h.end} onValueChange={(v) => updateHol(h.id, { end: v })} />
              <Button
                variant="ghost"
                size="icon"
                className="size-9 justify-self-end max-sm:col-start-2 max-sm:row-start-1 pointer-coarse:size-11"
                onClick={() => removeHoliday(h.id)}
                aria-label={`${h.label || 'Ferienzeile'} löschen`}
                title="Ferienzeile löschen"
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
        <Button variant="outline" className="mt-3 min-h-9 pointer-coarse:min-h-11" onClick={addHoliday}>
          <Plus aria-hidden="true" /> Ferien hinzufügen
        </Button>
      </div>

      {problem && (
        <p
          id={messageId}
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-default)] bg-[var(--color-danger-bg)] p-3 text-[13px] text-[var(--color-danger)]"
        >
          <CircleAlert className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
          {problem.message}
        </p>
      )}

      <Button size="lg" onClick={save} className="px-5">Speichern + Schulwochen neu berechnen</Button>
    </div>
  );
}

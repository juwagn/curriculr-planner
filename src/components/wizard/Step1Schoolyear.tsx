import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateInput } from '@/components/ui/date-input';
import { Label } from '@/components/ui/label';
import type { Step1Data } from './wizard-state';
import type { Holiday } from '@/types';
import { HolidayFetchControl } from '@/components/settings/HolidayFetchControl';
import { validateSchoolyear, type FieldProblem } from '@/lib/plan-validation';
import { FieldError } from '@/components/ui/field-error';
import { Plus, X } from 'lucide-react';

const DATE_FIELDS = [
  ['firstSchoolDay', 'Erster Schultag (SW 00)'],
  ['firstTeachingDay', 'Erster Unterrichtstag (SW 01)'],
  ['lastSchoolDay', 'Letzter Schultag']
] as const;

const HOLIDAY_FIELDS = [
  ['label', 'Ferienbezeichnung'],
  ['start', 'Ferienbeginn'],
  ['end', 'Ferienende']
] as const;

const DEFAULT_HOLIDAYS = (): Holiday[] => [
  { id: crypto.randomUUID(), label: 'Herbstferien', start: '', end: '', type: 'ferien' },
  { id: crypto.randomUUID(), label: 'Weihnachtsferien', start: '', end: '', type: 'ferien' },
  { id: crypto.randomUUID(), label: 'Osterferien', start: '', end: '', type: 'ferien' },
  { id: crypto.randomUUID(), label: 'Pfingstferien', start: '', end: '', type: 'ferien' },
  { id: crypto.randomUUID(), label: 'Sommerferien', start: '', end: '', type: 'ferien' }
];

interface Props {
  initial: Step1Data;
  onCancel(): void;
  onNext(data: Step1Data): void;
  /** Called once the user has changed something. */
  onTouched?(): void;
}

const inputId = (field: string) => `wizard-${field}`;
const errorId = 'wizard-step1-error';

export function Step1Schoolyear({ initial, onCancel, onNext, onTouched }: Props) {
  const [data, setState] = useState<Step1Data>(initial);
  const [problem, setProblem] = useState<FieldProblem | null>(null);

  const touched = data !== initial;
  useEffect(() => {
    if (touched) onTouched?.();
  }, [touched, onTouched]);

  // Any correction may solve the problem (some rules compare two fields), so the message goes.
  const setData = (change: (d: Step1Data) => Step1Data) => {
    setProblem(null);
    setState(change);
  };

  const fieldProps = (field: string) => ({
    id: inputId(field),
    ...(problem?.field === field ? { 'aria-invalid': true as const, 'aria-describedby': errorId } : {})
  });
  const errorFor = (...fields: string[]) =>
    problem && fields.includes(problem.field) && <FieldError id={errorId} role="alert">{problem.message}</FieldError>;

  const update = <K extends keyof Step1Data>(key: K, value: Step1Data[K]) => {
    setData((d) => ({ ...d, [key]: value }));
  };

  const updateHoliday = (id: string, patch: Partial<Holiday>) => {
    setData((d) => ({
      ...d,
      holidays: d.holidays.map((h) => (h.id === id ? { ...h, ...patch } : h))
    }));
  };

  const addHoliday = () => {
    setData((d) => ({
      ...d,
      holidays: [...d.holidays, { id: crypto.randomUUID(), label: 'Ferien', start: '', end: '', type: 'ferien' }]
    }));
  };

  const removeHoliday = (id: string) => {
    setData((d) => ({ ...d, holidays: d.holidays.filter((h) => h.id !== id) }));
  };

  const handleNext = () => {
    // Rows without any date are unused suggestions, not mistakes.
    const holidays = data.holidays.filter((h) => h.start || h.end);
    const found = data.name.trim()
      ? validateSchoolyear({ ...data, holidays })
      : { field: 'name', message: 'Bitte einen Namen für den Plan eingeben.' };
    setProblem(found);
    if (found) document.getElementById(inputId(found.field))?.focus();
    else onNext({ ...data, holidays });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor={inputId('label')} className="mb-1.5">Schuljahr</Label>
          <Input {...fieldProps('label')} value={data.label} onChange={(e) => update('label', e.target.value)} placeholder="2026/27" />
          {errorFor('label')}
        </div>
        <div>
          <Label htmlFor={inputId('name')} className="mb-1.5">Plan-Name</Label>
          <Input {...fieldProps('name')} value={data.name} onChange={(e) => update('name', e.target.value)} />
          {errorFor('name')}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold text-[var(--color-ink-500)]">Eckdaten</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          {DATE_FIELDS.map(([field, label]) => (
            <div key={field}>
              <Label htmlFor={inputId(field)} className="mb-1.5">{label}</Label>
              <DateInput {...fieldProps(field)} required value={data[field]} onValueChange={(v) => update(field, v)} />
              {errorFor(field)}
            </div>
          ))}
        </div>
        {(!data.firstSchoolDay || !data.lastSchoolDay) && (
          <p className="text-[13px] text-[var(--color-ink-500)]">
            Alle drei Daten sind Pflicht. Für den Ferien-Abruf genügen der erste und der letzte Schultag.
          </p>
        )}
      </div>

      <HolidayFetchControl
        stateCode={data.stateCode}
        from={data.firstSchoolDay}
        to={data.lastSchoolDay}
        holidays={data.holidays}
        onApply={(holidays, stateCode) => setData((d) => ({ ...d, holidays, stateCode }))}
      />

      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold text-[var(--color-ink-500)]">Ferien</h3>
        {data.holidays.map((h) => (
          <div key={h.id} className="grid grid-cols-1 gap-2 rounded-lg border border-[var(--cl-line)] p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center sm:border-0 sm:p-0">
            {HOLIDAY_FIELDS.map(([field, label]) => {
              const id = `${h.id}:${field}`;
              const change = (v: string) => updateHoliday(h.id, { [field]: v });
              const common = { ...fieldProps(id), 'aria-label': `${label}${h.label ? `, ${h.label}` : ''}`, value: h[field] };
              return (
                <div key={field}>
                  <Label htmlFor={inputId(id)} className="mb-1 sm:sr-only">{label}</Label>
                  {field === 'label'
                    ? <Input {...common} onChange={(e) => change(e.target.value)} placeholder="z.B. Herbstferien" />
                    : <DateInput {...common} onValueChange={change} />}
                </div>
              );
            })}
            <Button variant="ghost" size="icon" className="justify-self-end sm:justify-self-auto" onClick={() => removeHoliday(h.id)} title="Entfernen" aria-label={`${h.label || 'Ferienzeile'} entfernen`}>
              <X aria-hidden="true" />
            </Button>
            {problem?.field.startsWith(`${h.id}:`) && (
              <div className="sm:col-span-full">{errorFor(problem.field)}</div>
            )}
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={addHoliday}>
          <Plus aria-hidden="true" /> Ferien hinzufügen
        </Button>
      </div>

      <div className="flex justify-between pt-4 border-t border-[var(--color-ink-200)]">
        <Button variant="ghost" onClick={onCancel}>Abbrechen</Button>
        <Button onClick={handleNext}>Weiter</Button>
      </div>
    </div>
  );
}

export { DEFAULT_HOLIDAYS };

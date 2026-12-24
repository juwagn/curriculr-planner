import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
import { FieldError } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CategoryFields } from '@/components/settings/CategoryFields';
import { focusCategoryName } from '@/components/settings/focus-category';
import { newCategoryDraft, toCategories, toDraft, type CategoryDraft } from '@/lib/category-draft';
import type { FieldProblem } from '@/lib/plan-validation';
import { validateQuarterBoundaries } from '@/lib/quarters';
import { Plus, X } from 'lucide-react';
import type { Schoolyear } from '@/types';
import type { Step2Data } from './wizard-state';

interface Props {
  initial: Step2Data;
  /** The boundaries have to lie inside this range. */
  schoolyear?: Pick<Schoolyear, 'firstSchoolDay' | 'lastSchoolDay'>;
  /** The boundaries shown at first are a suggestion. */
  suggested?: boolean;
  /** Receives the current input, complete or not, so that it is there again later. */
  onBack(data: Step2Data): void;
  onNext(data: Step2Data): void;
  /** Called once the user has changed something. */
  onTouched?(): void;
}

const QUARTERS = [0, 1, 2] as const;
const inputId = (field: string) => `wizard-${field}`;
const errorId = 'wizard-step2-error';

export function Step2Categories({ initial, schoolyear, suggested = false, onBack, onNext, onTouched }: Props) {
  const [boundaries, setBoundaries] = useState(initial.quarterBoundaries);
  const [categories, setCategories] = useState<CategoryDraft[]>(() => initial.categories.map(toDraft));
  const [groups, setGroups] = useState(initial.availableGroups);
  const [groupInput, setGroupInput] = useState('');
  const [problem, setProblem] = useState<FieldProblem | null>(null);
  const [showMissing, setShowMissing] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (touched) onTouched?.();
  }, [touched, onTouched]);

  const changeCategories = (next: CategoryDraft[]) => {
    setTouched(true);
    setCategories(next);
  };

  const changeGroups = (next: string[]) => {
    setTouched(true);
    setGroups(next);
  };

  const addGroup = () => {
    const v = groupInput.trim();
    if (!v || groups.includes(v)) return;
    changeGroups([...groups, v]);
    setGroupInput('');
  };

  const changeBoundary = (i: 0 | 1 | 2, value: string) => {
    const next = [...boundaries] as Step2Data['quarterBoundaries'];
    next[i] = value;
    setTouched(true);
    setProblem(null);
    setBoundaries(next);
  };

  const current = (): Step2Data => ({
    quarterBoundaries: boundaries,
    categories: toCategories(categories),
    availableGroups: groups
  });

  const handleNext = () => {
    const found = validateQuarterBoundaries(boundaries, schoolyear);
    setProblem(found);
    const unnamed = categories.findIndex((c) => !c.label.trim());
    setShowMissing(unnamed >= 0);
    if (found) document.getElementById(inputId(found.field))?.focus();
    else if (unnamed >= 0) focusCategoryName(unnamed);
    else onNext(current());
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold text-[var(--color-ink-500)]">Quartalsgrenzen</h3>
        {suggested && (
          <p className="text-[13px] text-[var(--color-ink-500)]">
            Vorschlag aus Ihrem Schuljahr: Das 2. Quartal endet mit dem Halbjahr im Januar. Bitte prüfen und bei Bedarf ändern.
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          {QUARTERS.map((i) => {
            const field = `quarter-${i}`;
            const invalid = problem?.field === field;
            return (
              <div key={field}>
                <Label htmlFor={inputId(field)} className="mb-1.5">Ende {i + 1}. Quartal</Label>
                <DateInput
                  id={inputId(field)}
                  required
                  value={boundaries[i]}
                  onValueChange={(v) => changeBoundary(i, v)}
                  {...(invalid ? { 'aria-invalid': true, 'aria-describedby': errorId } : {})}
                />
                {invalid && <FieldError id={errorId} role="alert">{problem.message}</FieldError>}
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold text-[var(--color-ink-500)]">Kategorien</h3>
        <CategoryFields
          categories={categories}
          onChange={(id, patch) => changeCategories(categories.map((c) => (c.id === id ? { ...c, ...patch } : c)))}
          onDelete={(category) => changeCategories(categories.filter((c) => c.id !== category.id))}
          locked={(c) => (c.slug === 'sondertag' ? 'Diese Kategorie gehört zum Programm und bleibt bestehen' : undefined)}
          showMissing={showMissing}
        />
        <Button variant="outline" size="sm" onClick={() => changeCategories([...categories, newCategoryDraft(categories)])}>
          <Plus aria-hidden="true" /> Kategorie hinzufügen
        </Button>
      </div>

      <div className="space-y-3">
        <h3 className="text-[13px] font-semibold text-[var(--color-ink-500)]">Gruppen</h3>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {groups.map((g) => (
            <li
              key={g}
              className="inline-flex min-h-9 items-center gap-1 rounded-[var(--radius-pill)] bg-[var(--color-marine-100)] pl-3 text-[13px] text-[var(--color-marine-700)]"
            >
              {g}
              <button
                type="button"
                onClick={() => changeGroups(groups.filter((x) => x !== g))}
                className="grid size-9 place-items-center rounded-full hover:text-[var(--color-status-red)] focus-visible:shadow-[var(--cl-focus-ring)] focus-visible:outline-none pointer-coarse:size-11"
                aria-label={`${g} entfernen`}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <div>
          <Label htmlFor={inputId('group')} className="mb-1.5">Neue Gruppe</Label>
          <div className="flex gap-2">
            <Input
              id={inputId('group')}
              placeholder="Neue Gruppe (Enter zum Hinzufügen)"
              value={groupInput}
              onChange={(e) => setGroupInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                addGroup();
              }}
            />
            <Button variant="outline" onClick={addGroup}>Hinzufügen</Button>
          </div>
        </div>
      </div>

      <div className="flex justify-between border-t border-[var(--color-ink-200)] pt-4">
        <Button variant="ghost" onClick={() => onBack(current())}>Zurück</Button>
        <Button onClick={handleNext}>Weiter</Button>
      </div>
    </div>
  );
}

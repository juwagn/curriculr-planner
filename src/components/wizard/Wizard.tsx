import { useEffect, useRef, useState } from 'react';
import { DiscardPrompt } from '@/components/ui/discard-prompt';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { proposeQuarterBoundaries } from '@/lib/quarters';
import { withSlugs } from '@/lib/category-draft';
import { sameValue } from '@/lib/same-value';
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { Step1Schoolyear, DEFAULT_HOLIDAYS } from './Step1Schoolyear';
import { Step2Categories } from './Step2Categories';
import { Step3Review } from './Step3Review';
import { createEmptyDoc } from '@/stores/planner';
import type { Step1Data, Step2Data } from './wizard-state';
import type { PlannerDocument } from '@/types';

const STEP_NAMES = { 1: 'Schuljahr', 2: 'Quartale und Kategorien', 3: 'Prüfen' } as const;

interface Props {
  onCancel(): void;
  onComplete(doc: PlannerDocument): void;
}

const currentSchoolyearLabel = () => {
  const y = new Date().getFullYear();
  return `${y}/${(y + 1).toString().slice(-2)}`;
};

/** Rows without dates are only suggestions. */
const withoutEmptyHolidays = (data: Step1Data): Step1Data => ({
  ...data,
  holidays: data.holidays.filter((h) => h.start || h.end)
});

export function Wizard({ onCancel, onComplete }: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [step1, setStep1] = useState<Step1Data>({
    label: currentSchoolyearLabel(),
    name: `Jahresplan ${currentSchoolyearLabel()}`,
    firstSchoolDay: '',
    firstTeachingDay: '',
    lastSchoolDay: '',
    holidays: DEFAULT_HOLIDAYS()
  });
  const [step2, setStep2] = useState<Step2Data>(() => {
    const skeleton = createEmptyDoc('', '', '', '', '');
    return {
      quarterBoundaries: ['', '', ''],
      categories: skeleton.categories,
      availableGroups: skeleton.availableGroups
    };
  });

  // The last suggestion; boundaries that still equal it follow a changed schoolyear.
  const [suggestion, setSuggestion] = useState<Step2Data['quarterBoundaries'] | null>(null);
  // What the steps show without any input of the user.
  const [pristine] = useState({ step1, step2 });
  const untouched =
    sameValue(withoutEmptyHolidays(step1), withoutEmptyHolidays(pristine.step1)) &&
    sameValue(step2, { ...pristine.step2, quarterBoundaries: suggestion ?? pristine.step2.quarterBoundaries });
  const guard = useDiscardGuard(!untouched);

  // The pressed button is gone after a step change: continue at the step heading.
  const headingRef = useRef<HTMLParagraphElement>(null);
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    headingRef.current?.focus();
  }, [step]);

  const buildDoc = (one: Step1Data, two: Step2Data): PlannerDocument => {
    const doc = createEmptyDoc(one.name, one.label, one.firstSchoolDay, one.firstTeachingDay, one.lastSchoolDay);
    doc.schoolyear.holidays = one.holidays;
    doc.schoolyear.stateCode = one.stateCode;
    doc.schoolyear.quarterBoundaries = [...two.quarterBoundaries];
    doc.categories = withSlugs(two.categories);
    doc.availableGroups = two.availableGroups;
    return doc;
  };

  const isSuggested = (boundaries: string[]) => boundaries.join() === (suggestion ?? ['', '', '']).join();

  const finishStep1 = (data: Step1Data) => {
    setStep1(data);
    if (isSuggested(step2.quarterBoundaries)) {
      const proposal = proposeQuarterBoundaries(buildDoc(data, step2).schoolyear);
      setSuggestion(proposal);
      setStep2({ ...step2, quarterBoundaries: proposal ?? ['', '', ''] });
    }
    setStep(2);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && guard.dismiss(onCancel)}>
      <DialogContent className="max-w-3xl" aria-describedby={undefined}>
        <DialogTitle>Neuen Plan anlegen</DialogTitle>
        <div className="flex items-center gap-2 sm:gap-3">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2" aria-hidden="true">
              <div
                className={`w-7 h-7 rounded-[var(--radius-pill)] flex items-center justify-center text-[12px] font-bold transition-colors ${
                  step >= s
                    ? 'bg-[var(--color-marine-800)] text-[var(--color-paper-card)]'
                    : 'bg-[var(--color-paper-bg)] text-[var(--color-ink-500)]'
                }`}
                style={{ transitionDuration: 'var(--dur-state)' }}
              >
                {s}
              </div>
              {s < 3 && <div className="w-4 sm:w-8 h-px bg-[var(--color-ink-200)]" />}
            </div>
          ))}
          <p ref={headingRef} tabIndex={-1} className="ml-1 text-[13px] text-[var(--color-ink-500)] tabular-nums outline-none sm:ml-3">
            Schritt {step} von 3: {STEP_NAMES[step]}
          </p>
        </div>

        {step === 1 && (
          <Step1Schoolyear
            initial={step1}
            onCancel={() => guard.request(onCancel)}
            onChange={setStep1}
            onNext={finishStep1}
          />
        )}
        {step === 2 && (
          <Step2Categories
            initial={step2}
            schoolyear={step1}
            suggested={suggestion !== null && isSuggested(step2.quarterBoundaries)}
            onChange={setStep2}
            onBack={(data) => {
              setStep2(data);
              setStep(1);
            }}
            onNext={(data) => {
              setStep2(data);
              setStep(3);
            }}
          />
        )}
        {step === 3 && (
          <Step3Review
            doc={buildDoc(step1, step2)}
            onBack={() => setStep(2)}
            onCreate={() => onComplete(buildDoc(step1, step2))}
          />
        )}
        {guard.asking && (
          <DialogFooter>
            <DiscardPrompt onKeep={guard.keep} onDiscard={guard.discard} />
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

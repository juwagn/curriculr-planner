import { useId, useRef, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateInput } from '@/components/ui/date-input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DiscardPrompt } from '@/components/ui/discard-prompt';
import { FieldError } from '@/components/ui/field-error';
import { announceIfHidden, deleteEventWithUndo } from '@/components/editor/plan-toasts';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { GroupChipsInput } from './GroupChipsInput';
import { addGroup, hasGroup, normalizeGroups, removeGroup, resolveGroupName } from '@/lib/groups';
import {
  isPlausibleDate, shiftRange, todayIso, validateEvent, type EventErrors, type EventField
} from '@/lib/plan-validation';
import { usePlannerStore } from '@/stores/planner';
import { useUiStore } from '@/stores/ui';
import type { PlanEvent, PlannerDocument } from '@/types';
import { CircleAlert, Settings } from 'lucide-react';

const PARENTS_GROUP = 'Eltern';

function newUuid() {
  return crypto.randomUUID();
}

function matchCategoryByKeywords(title: string, cats: { id: string; keywords: string[] }[]): string | null {
  const lower = title.toLowerCase();
  for (const c of cats) {
    for (const kw of c.keywords) {
      if (kw && lower.includes(kw.toLowerCase())) return c.id;
    }
  }
  return null;
}

function initialForm(doc: PlannerDocument, existing: PlanEvent | null, presetDate?: string, draft?: Partial<PlanEvent>): PlanEvent {
  if (existing) return { ...existing };
  // Fall back to a date inside the schoolyear being planned: today if it
  // lies within the year, otherwise the first school day. Avoids defaulting
  // a future year's plan to the current (out-of-range) date.
  const today = todayIso();
  const { firstSchoolDay, lastSchoolDay } = doc.schoolyear;
  const date = presetDate || (today >= firstSchoolDay && today <= lastSchoolDay ? today : firstSchoolDay);
  return {
    id: newUuid(),
    title: '',
    start: date,
    end: date,
    startTime: undefined,
    endTime: undefined,
    allDay: true,
    categoryId: doc.categories[0]?.id ?? '',
    notes: '',
    location: '',
    groups: [],
    ...draft
  };
}

const TIME_KEYS = ['allDay', 'startTime', 'endTime'] as const;

/**
 * Only what the user changed since the dialog opened, so that changes from another tab
 * survive. The time fields only make sense together and are taken over as a group.
 */
function changedFields(base: PlanEvent, form: PlanEvent): Partial<PlanEvent> {
  const { allDay, startTime, endTime } = form;
  return {
    ...(form.title !== base.title && { title: form.title }),
    ...(form.start !== base.start && { start: form.start }),
    ...(form.end !== base.end && { end: form.end }),
    ...(TIME_KEYS.some((k) => form[k] !== base[k]) && { allDay, startTime, endTime }),
    ...(form.categoryId !== base.categoryId && { categoryId: form.categoryId }),
    ...((form.location ?? '') !== (base.location ?? '') && { location: form.location }),
    ...((form.notes ?? '') !== (base.notes ?? '') && { notes: form.notes }),
    ...([...form.groups].sort().join('\n') !== [...base.groups].sort().join('\n') && { groups: normalizeGroups(form.groups) })
  };
}

export function EventModal() {
  const doc = usePlannerStore((s) => s.doc);
  const state = useUiStore((s) => s.eventModalState);
  if (!doc || !state.open) return null;
  // The form starts afresh per event, not whenever the plan changes underneath it.
  const eventId = state.mode === 'edit' ? state.eventId : undefined;
  return <EventForm key={`${state.mode}:${eventId ?? state.presetDate ?? ''}`} doc={doc} eventId={eventId} presetDate={state.presetDate} draft={state.draft} />;
}

interface FieldProps {
  id: string;
  label: ReactNode;
  error?: string;
  children: ReactNode;
}

function Field({ id, label, error, children }: FieldProps) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

interface FormProps {
  doc: PlannerDocument;
  /** Set when an existing event is edited. */
  eventId?: string;
  presetDate?: string;
  /** Prefilled fields of a new event, e.g. from a template. */
  draft?: Partial<PlanEvent>;
}

function EventForm({ doc, eventId, presetDate, draft }: FormProps) {
  const addEvent = usePlannerStore((s) => s.addEvent);
  const updateEvent = usePlannerStore((s) => s.updateEvent);
  const close = useUiStore((s) => s.closeEventModal);
  const openSettings = useUiStore((s) => s.openSettings);

  const isEdit = eventId !== undefined;
  const existing = isEdit ? doc.events.find((e) => e.id === eventId) ?? null : null;

  const [form, setForm] = useState<PlanEvent>(() => initialForm(doc, existing, presetDate, draft));
  // The event as this dialog knows it; differences to `form` are the user's own changes.
  const [base, setBase] = useState(form);
  const guard = useDiscardGuard(Object.keys(changedFields(base, form)).length > 0);
  const gone = isEdit && !existing;
  const [errors, setErrors] = useState<EventErrors>({});
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  // An existing or hand-picked category is never replaced by a guess from the title.
  const [guessCategory, setGuessCategory] = useState(!isEdit && !draft);
  // Last complete start/end pair. While a date is being typed the fields pass through
  // empty and absurd values that must not move the other field.
  const lastRange = useRef({ start: form.start, end: form.end });

  const uid = useId();
  const fieldId = (field: string) => `${uid}-${field}`;
  const errorProps = (field: EventField) =>
    errors[field] ? { 'aria-invalid': true as const, 'aria-describedby': `${fieldId(field)}-error` } : {};

  const change = (patch: Partial<PlanEvent>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key as EventField];
      return next;
    });
  };

  const update = <K extends keyof PlanEvent>(k: K, v: PlanEvent[K]) => change({ [k]: v });

  const handleTitle = (title: string) => {
    const matched = guessCategory ? matchCategoryByKeywords(title, doc.categories) : null;
    // Back to the original title: the guess goes too.
    const guessed = guessCategory && title === base.title ? base.categoryId : matched;
    change(guessed ? { title, categoryId: guessed } : { title });
  };

  const handleStart = (start: string) => {
    const previous = lastRange.current;
    if (!isPlausibleDate(start) || !isPlausibleDate(previous.start) || !isPlausibleDate(previous.end)) {
      if (isPlausibleDate(start) && isPlausibleDate(form.end)) lastRange.current = { start, end: form.end };
      change({ start });
      return;
    }
    // The end was set first, to a day before the old start: this start completes the pair.
    const endSetFirst = isPlausibleDate(form.end) && form.end < previous.start && form.end >= start;
    lastRange.current = endSetFirst ? { start, end: form.end } : shiftRange(previous, start);
    change(lastRange.current);
  };

  const handleEnd = (end: string) => {
    if (isPlausibleDate(end) && end >= form.start) lastRange.current = { start: form.start, end };
    change({ end });
  };

  const categoryIds = doc.categories.map((c) => c.id);

  /** Shows the errors and moves the focus to the first one. True if there were none. */
  const passes = (event: PlanEvent): boolean => {
    const found = validateEvent(event, categoryIds);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) document.getElementById(fieldId(first))?.focus();
    return !first;
  };

  const saveAsNew = () => {
    if (!passes(form)) return;
    const id = isEdit ? newUuid() : form.id;
    const event = { ...form, id, groups: normalizeGroups(form.groups) };
    if (!addEvent(event)) return;
    close();
    announceIfHidden(event);
  };

  const handleSave = () => {
    if (!isEdit) return saveAsNew();
    if (!existing || !passes(form)) return;
    const patch = changedFields(base, form);
    const result = { ...existing, ...patch };
    if (!passes(result)) {
      // Valid on its own, but not together with a change from another tab: show the real values.
      setForm(result);
      setBase(existing);
      lastRange.current = { start: existing.start, end: existing.end };
      return;
    }
    if (Object.keys(patch).length === 0) return close();
    if (!updateEvent(existing.id, patch)) return;
    close();
    announceIfHidden(result);
  };

  const confirmDelete = () => {
    if (existing) deleteEventWithUndo(existing);
    close();
  };

  return (
    <>
    <Dialog open onOpenChange={(o) => !o && guard.dismiss(close)}>
      <DialogContent className="max-w-lg" aria-describedby={undefined} onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleSave();
      }}>
        <DialogTitle>{isEdit ? 'Termin bearbeiten' : 'Neuer Termin'}</DialogTitle>
        <div className="space-y-4">
          {gone && (
            <p role="alert" className="flex items-start gap-2 text-[13px] text-[var(--color-danger)]">
              <CircleAlert className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
              Dieser Termin wurde inzwischen gelöscht. Sie können Ihre Eingaben als neuen Termin anlegen.
            </p>
          )}
          <Field
            id={fieldId('title')}
            label={<>Titel <span className="text-[var(--color-danger)]" aria-hidden="true">*</span></>}
            error={errors.title}
          >
            <Input
              id={fieldId('title')}
              required
              aria-required="true"
              autoFocus
              value={form.title}
              onChange={(e) => handleTitle(e.target.value)}
              placeholder="z.B. Zeugniskonferenz Jg 10"
              {...errorProps('title')}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field id={fieldId('start')} label="Startdatum" error={errors.start}>
              <DateInput id={fieldId('start')} value={form.start} onValueChange={handleStart} {...errorProps('start')} />
            </Field>
            <Field id={fieldId('end')} label="Endedatum" error={errors.end}>
              <DateInput id={fieldId('end')} value={form.end} onValueChange={handleEnd} {...errorProps('end')} />
            </Field>
          </div>

          <label className="flex items-center gap-2 text-[13px] text-[var(--color-ink-900)] cursor-pointer">
            <Checkbox
              checked={form.allDay}
              onCheckedChange={(v) => {
                const allDay = v === true;
                change({
                  allDay,
                  startTime: allDay ? undefined : form.startTime ?? '08:00',
                  endTime: allDay ? undefined : form.endTime ?? '09:00'
                });
              }}
            />
            Ganztägig
          </label>

          {!form.allDay && (
            <div className="grid grid-cols-2 gap-3">
              <Field id={fieldId('startTime')} label="Startzeit" error={errors.startTime}>
                <Input
                  id={fieldId('startTime')}
                  type="time"
                  value={form.startTime ?? ''}
                  onChange={(e) => update('startTime', e.target.value)}
                  {...errorProps('startTime')}
                />
              </Field>
              <Field id={fieldId('endTime')} label="Endzeit" error={errors.endTime}>
                <Input
                  id={fieldId('endTime')}
                  type="time"
                  value={form.endTime ?? ''}
                  onChange={(e) => update('endTime', e.target.value)}
                  {...errorProps('endTime')}
                />
              </Field>
            </div>
          )}

          <div>
            <Field id={fieldId('categoryId')} label="Kategorie" error={errors.categoryId}>
              <Select
                value={form.categoryId}
                onValueChange={(v) => {
                  setGuessCategory(false);
                  update('categoryId', v);
                }}
              >
                <SelectTrigger id={fieldId('categoryId')} {...errorProps('categoryId')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {doc.categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="inline-block w-3 h-3 rounded-[var(--radius-block)] mr-2" style={{ background: c.color }} />
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <button
              type="button"
              onClick={() => guard.request(() => { close(); openSettings('categories'); })}
              className="mt-1 text-[12px] text-[var(--color-marine-700)] hover:underline"
            >
              <Settings className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />Kategorien verwalten
            </button>
          </div>

          <div>
            <Label htmlFor={fieldId('location')}>Standort</Label>
            <Input
              id={fieldId('location')}
              value={form.location ?? ''}
              onChange={(e) => update('location', e.target.value)}
              placeholder="z.B. Aula"
            />
          </div>

          <div>
            <Label htmlFor={fieldId('notes')}>Bemerkung</Label>
            <Textarea
              id={fieldId('notes')}
              value={form.notes ?? ''}
              onChange={(e) => update('notes', e.target.value)}
              maxLength={500}
              rows={3}
            />
          </div>

          <div role="group" aria-labelledby={fieldId('groups')}>
            <Label id={fieldId('groups')}>Gruppen</Label>
            <label className="flex min-h-9 items-center gap-2 text-[13px] text-[var(--color-ink-900)] cursor-pointer">
              <Checkbox
                checked={hasGroup(form.groups, PARENTS_GROUP)}
                onCheckedChange={(v) =>
                  update(
                    'groups',
                    v === true
                      ? addGroup(form.groups, resolveGroupName(doc.availableGroups, PARENTS_GROUP))
                      : removeGroup(form.groups, PARENTS_GROUP)
                  )
                }
              />
              Eltern
            </label>
            <GroupChipsInput
              available={doc.availableGroups}
              value={form.groups}
              onChange={(g) => update('groups', g)}
            />
          </div>
        </div>

        <DialogFooter className="mt-6 gap-2">
          {guard.asking ? (
            <DiscardPrompt onKeep={guard.keep} onDiscard={guard.discard} />
          ) : (
            <>
              {existing && (
                <Button variant="destructive" onClick={() => setDeleteConfirm(true)} className="mr-auto">
                  Löschen
                </Button>
              )}
              <Button variant="ghost" onClick={close}>Abbrechen</Button>
              {gone ? (
                <Button onClick={saveAsNew}>Als neuen Termin anlegen</Button>
              ) : (
                <Button onClick={handleSave}>Speichern</Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={deleteConfirm} onOpenChange={(o) => !o && setDeleteConfirm(false)}>
      <DialogContent className="max-w-sm">
        <DialogTitle>Termin löschen</DialogTitle>
        <DialogDescription>
          „{existing?.title}“ wirklich löschen? Mit „Rückgängig“ holen Sie den Termin zurück, solange der Plan geöffnet bleibt.
        </DialogDescription>
        <DialogFooter className="mt-4 gap-2">
          <Button variant="ghost" onClick={() => setDeleteConfirm(false)}>Abbrechen</Button>
          <Button variant="destructive" onClick={confirmDelete}>Löschen</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

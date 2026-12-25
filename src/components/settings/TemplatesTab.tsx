import { useId, useState, type ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GroupChipsInput } from '@/components/event-modal/GroupChipsInput';
import { usePlannerStore } from '@/stores/planner';
import type { Category, EventTemplate } from '@/types';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { useReportUnsaved } from './unsaved';

interface DraftForm {
  name: string;
  categoryId: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  defaultGroups: string[];
}

function emptyDraft(categoryId: string): DraftForm {
  return { name: '', categoryId, allDay: true, startTime: '08:00', endTime: '09:00', defaultGroups: [] };
}

type TextField = 'name' | 'startTime' | 'endTime';

/**
 * One stored template. A cleared field stays on screen as a draft but is not written:
 * the plan keeps the last valid value.
 */
function TemplateRow({ template: t, categories }: { template: EventTemplate; categories: Category[] }) {
  const updateTemplate = usePlannerStore((s) => s.updateTemplate);
  const deleteTemplate = usePlannerStore((s) => s.deleteTemplate);
  const [drafts, setDrafts] = useState<Partial<Record<TextField, string>>>({});
  const messageId = useId();

  const edit = (field: TextField, value: string) => {
    setDrafts((d) => ({ ...d, [field]: value }));
    if (value.trim()) updateTemplate(t.id, { [field]: value });
  };
  const missing = (field: TextField) => drafts[field] !== undefined && !drafts[field]?.trim();
  const fieldProps = (field: TextField) => ({
    value: drafts[field] ?? t[field] ?? '',
    onChange: (e: ChangeEvent<HTMLInputElement>) => edit(field, e.target.value),
    ...(missing(field) ? { 'aria-invalid': true as const, 'aria-describedby': messageId } : {})
  });
  const category = categories.find((c) => c.id === t.categoryId);
  const incomplete = missing('name') || (!t.allDay && (missing('startTime') || missing('endTime')));

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-default)] border border-[var(--color-ink-200)] p-3">
      <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: category?.color }} />
      <Input
        {...fieldProps('name')}
        aria-label="Name der Vorlage"
        className="w-48"
      />
      <Select value={t.categoryId} onValueChange={(v) => updateTemplate(t.id, { categoryId: v })}>
        <SelectTrigger className="w-44" aria-label={`Kategorie für ${t.name}`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {categories.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              <span className="mr-2 inline-block h-3 w-3 rounded-[var(--radius-block)]" style={{ background: c.color }} />
              {c.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <label className="flex items-center gap-2 text-[13px] text-[var(--color-ink-900)]">
        <Checkbox
          checked={t.allDay}
          onCheckedChange={(v) => {
            setDrafts(({ name }) => ({ name }));
            updateTemplate(t.id, {
              allDay: v === true,
              startTime: v === true ? undefined : (t.startTime ?? '08:00'),
              endTime: v === true ? undefined : (t.endTime ?? '09:00')
            });
          }}
        />
        Ganztägig
      </label>
      {!t.allDay && (
        <div className="flex items-center gap-2">
          <Input
            type="time"
            {...fieldProps('startTime')}
            aria-label="Startzeit"
            className="w-28"
          />
          <span className="text-[var(--color-ink-500)]">–</span>
          <Input
            type="time"
            {...fieldProps('endTime')}
            aria-label="Endzeit"
            className="w-28"
          />
        </div>
      )}
      <span className="text-[12px] text-[var(--color-ink-500)]">
        {t.defaultGroups.length > 0 ? t.defaultGroups.join(', ') : `Kategorie: ${category?.label ?? '—'}`}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        className="ml-auto"
        onClick={() => deleteTemplate(t.id)}
        aria-label={`Vorlage "${t.name}" löschen`}
      >
        <Trash2 />
      </Button>
      {incomplete && (
        <p id={messageId} role="alert" className="w-full text-[13px] text-[var(--color-danger)]">
          Bitte das leere Feld ausfüllen. Bis dahin gilt der bisherige Wert.
        </p>
      )}
    </div>
  );
}

export function TemplatesTab() {
  const doc = usePlannerStore((s) => s.doc);
  const addTemplate = usePlannerStore((s) => s.addTemplate);
  const [draft, setDraft] = useState<DraftForm>(() => emptyDraft(doc?.categories[0]?.id ?? ''));
  const uid = useId();
  const inputId = (field: string) => `${uid}-${field}`;
  useReportUnsaved(draft.name.trim() !== '');

  if (!doc) return null;

  const update = <K extends keyof DraftForm>(k: K, v: DraftForm[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
  };

  const handleAdd = () => {
    const name = draft.name.trim();
    if (!name) {
      toast.error('Name erforderlich');
      return;
    }
    if (!draft.allDay && (!draft.startTime || !draft.endTime)) {
      toast.error('Zeit erforderlich wenn nicht ganztägig');
      return;
    }
    const template: EventTemplate = {
      id: crypto.randomUUID(),
      name,
      categoryId: draft.categoryId,
      allDay: draft.allDay,
      startTime: draft.allDay ? undefined : draft.startTime,
      endTime: draft.allDay ? undefined : draft.endTime,
      defaultGroups: [...draft.defaultGroups]
    };
    if (!addTemplate(template)) return;
    setDraft(emptyDraft(doc.categories[0]?.id ?? ''));
    toast.success('Vorlage hinzugefügt');
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        {doc.templates.length === 0 && (
          <p className="text-[13px] text-[var(--color-ink-500)]">Noch keine Vorlagen angelegt.</p>
        )}
        {doc.templates.map((t) => <TemplateRow key={t.id} template={t} categories={doc.categories} />)}
      </div>

      <div className="space-y-3 rounded-[var(--radius-default)] border border-[var(--color-ink-200)] bg-[var(--color-paper-bg)] p-4">
        <h4 className="text-[13px] font-semibold text-[var(--color-marine-800)]">Neue Vorlage</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor={inputId('name')}>Name</Label>
            <Input id={inputId('name')} value={draft.name} onChange={(e) => update('name', e.target.value)} placeholder="z.B. Gesamtkonferenz" />
          </div>
          <div>
            <Label htmlFor={inputId('category')}>Kategorie</Label>
            <Select value={draft.categoryId} onValueChange={(v) => update('categoryId', v)}>
              <SelectTrigger id={inputId('category')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {doc.categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span className="mr-2 inline-block h-3 w-3 rounded-[var(--radius-block)]" style={{ background: c.color }} />
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-[13px] text-[var(--color-ink-900)] cursor-pointer">
          <Checkbox checked={draft.allDay} onCheckedChange={(v) => update('allDay', v === true)} />
          Ganztägig
        </label>

        {!draft.allDay && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor={inputId('start')}>Startzeit</Label>
              <Input id={inputId('start')} type="time" value={draft.startTime} onChange={(e) => update('startTime', e.target.value)} />
            </div>
            <div>
              <Label htmlFor={inputId('end')}>Endzeit</Label>
              <Input id={inputId('end')} type="time" value={draft.endTime} onChange={(e) => update('endTime', e.target.value)} />
            </div>
          </div>
        )}

        <div role="group" aria-labelledby={inputId('groups')}>
          <Label id={inputId('groups')}>Gruppen</Label>
          <GroupChipsInput
            available={doc.availableGroups}
            value={draft.defaultGroups}
            onChange={(g) => update('defaultGroups', g)}
          />
        </div>

        <Button onClick={handleAdd}>+ Vorlage hinzufügen</Button>
      </div>
    </div>
  );
}

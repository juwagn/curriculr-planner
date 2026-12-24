import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePlannerStore } from '@/stores/planner';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { useReportUnsaved } from './unsaved';
import { sameValue } from '@/lib/same-value';

const SUGGESTED_GROUPS = [
  'Lehrkräfte',
  'Eltern',
  'Schülerinnen und Schüler',
  'Schulleitung',
  'Orga',
  'Sekretariat',
  'Hausmeister',
  'Kollegium',
  'Förderverein',
  'Klassenlehrkräfte',
  'Fachschaften',
];

export function GroupsTab() {
  const doc = usePlannerStore((s) => s.doc);
  const updateGroups = usePlannerStore((s) => s.updateGroups);
  const [groups, setGroups] = useState<string[]>(() => doc?.availableGroups ?? []);
  const [saved, setSaved] = useState(groups);
  const [input, setInput] = useState('');
  const inputId = useId();
  useReportUnsaved(!sameValue(groups, saved) || input.trim() !== '');

  const add = (value?: string) => {
    const v = (value ?? input).trim();
    if (!v || groups.includes(v)) return;
    setGroups([...groups, v]);
    if (value === undefined) setInput('');
  };

  const suggestions = SUGGESTED_GROUPS.filter((g) => !groups.includes(g));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {groups.map((g) => (
          <span
            key={g}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-[var(--radius-pill)] bg-[var(--color-marine-100)] text-[var(--color-marine-700)] text-[13px]"
          >
            {g}
            <button
              onClick={() => setGroups(groups.filter((x) => x !== g))}
              className="hover:text-[var(--color-status-red)] transition-colors"
              style={{ transitionDuration: 'var(--dur-state)' }}
              aria-label={`${g} entfernen`}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </span>
        ))}
      </div>
      <div>
        <Label htmlFor={inputId} className="mb-1.5">Neue Gruppe</Label>
        <div className="flex gap-2">
        <Input
          id={inputId}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())}
          placeholder="z.B. Fachschaft Musik"
        />
        <Button variant="outline" onClick={() => add()}>+ Hinzufügen</Button>
        </div>
      </div>
      {suggestions.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[12px] text-[var(--color-ink-400)]">Vorschläge</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((g) => (
              <button
                key={g}
                onClick={() => add(g)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-[var(--radius-pill)] border border-dashed border-[var(--color-marine-300)] text-[var(--color-marine-600)] text-[13px] hover:bg-[var(--color-marine-100)] transition-colors"
                style={{ transitionDuration: 'var(--dur-state)' }}
              >
                + {g}
              </button>
            ))}
          </div>
        </div>
      )}
      <Button onClick={() => { updateGroups(groups); setSaved(groups); toast.success('Gruppen gespeichert'); }}>
        Speichern
      </Button>
    </div>
  );
}

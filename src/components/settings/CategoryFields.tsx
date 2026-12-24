import { useId } from 'react';
import { X } from 'lucide-react';
import { ColorPicker } from '@/components/ui/color-picker';
import { FieldError } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { splitKeywords, type CategoryDraft } from '@/lib/category-draft';

const COLUMNS = 'lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_2.25rem] lg:items-center lg:gap-3';
const FIELD_LABEL = 'mb-1 text-[12px] text-[var(--color-ink-500)] lg:sr-only';

interface Props {
  categories: CategoryDraft[];
  onChange(id: string, patch: Partial<CategoryDraft>): void;
  onDelete(category: CategoryDraft): void;
  /** Reason why a category cannot be deleted. */
  locked?(category: CategoryDraft): string | undefined;
  /** Marks categories without a name. */
  showMissing?: boolean;
}

/** Name, color and keywords of all categories: a card each, rows with column heads from 1024 px. */
export function CategoryFields({ categories, onChange, onDelete, locked, showMissing = false }: Props) {
  const uid = useId();
  return (
    <div className="text-[13px]">
      <div className={`hidden pb-1 text-[12px] font-semibold text-[var(--color-ink-500)] ${COLUMNS}`} aria-hidden="true">
        <span>Name</span>
        <span className="w-[308px]">Farbe</span>
        <span>Stichwörter, durch Komma getrennt</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-3 p-0 lg:gap-2">
        {categories.map((c) => {
          const name = c.label || 'Kategorie';
          const missing = showMissing && !c.label.trim();
          const lockedReason = locked?.(c);
          const id = (field: string) => `${uid}-${c.id}-${field}`;
          return (
            <li key={c.id} className={`relative space-y-3 rounded-[var(--radius-default)] border border-[var(--color-ink-200)] p-3 lg:space-y-0 lg:border-0 lg:p-0 ${COLUMNS}`}>
              <div className="max-lg:pr-12">
                <Label htmlFor={id('label')} className={FIELD_LABEL}>Name</Label>
                <Input
                  id={id('label')}
                  data-category-name
                  value={c.label}
                  onChange={(e) => onChange(c.id, { label: e.target.value })}
                  placeholder="Name"
                  aria-label="Name der Kategorie"
                  {...(missing ? { 'aria-invalid': true, 'aria-describedby': id('error') } : {})}
                />
                {missing && <FieldError id={id('error')}>Bitte einen Namen eingeben.</FieldError>}
              </div>
              <div>
                <span className="mb-1 block text-[12px] font-medium text-[var(--color-ink-500)] lg:hidden" aria-hidden="true">Farbe</span>
                <ColorPicker value={c.color} onChange={(color) => onChange(c.id, { color })} aria-label={`Farbe für ${name}`} />
              </div>
              <div>
                <Label htmlFor={id('keywords')} className={FIELD_LABEL}>Stichwörter, durch Komma getrennt</Label>
                <Input
                  id={id('keywords')}
                  value={c.keywordText}
                  onChange={(e) => onChange(c.id, { keywordText: e.target.value })}
                  onBlur={() => {
                    const tidy = splitKeywords(c.keywordText).join(', ');
                    if (tidy !== c.keywordText) onChange(c.id, { keywordText: tidy });
                  }}
                  aria-label={`Stichwörter für ${name}, durch Komma getrennt`}
                  placeholder="z.B. konferenz, fk"
                />
              </div>
              <button
                type="button"
                onClick={() => onDelete(c)}
                disabled={lockedReason !== undefined}
                title={lockedReason ?? 'Kategorie löschen'}
                aria-label={`${name} löschen`}
                className="grid size-9 place-items-center rounded-[var(--radius-default)] text-[var(--color-ink-500)] hover:text-[var(--color-status-red)] focus-visible:shadow-[var(--cl-focus-ring)] focus-visible:outline-none disabled:opacity-40 max-lg:absolute max-lg:right-1 max-lg:top-1 max-lg:size-11"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

import { CATEGORY_PALETTE } from '@/lib/colors';

/** Spoken names for the palette in `@/lib/colors`. */
const COLOR_NAMES: Record<string, string> = {
  '#0058A0': 'Marineblau',
  '#3E8EA8': 'Petrol',
  '#2F9E8F': 'Türkis',
  '#4FA373': 'Salbeigrün',
  '#D9A23B': 'Bernstein',
  '#D98B5F': 'Terrakotta',
  '#D46A6A': 'Korallenrot',
  '#B66A9E': 'Beere',
  '#8C7B4F': 'Oliv',
  '#647488': 'Schiefergrau'
};

interface Props {
  value: string;
  onChange(color: string): void;
  palette?: readonly string[];
  'aria-label'?: string;
}

/**
 * Swatch palette + native custom-color trigger. Dumb, controlled. The active
 * swatch carries a ring; any non-palette value still shows in the custom input.
 */
export function ColorPicker({ value, onChange, palette = CATEGORY_PALETTE, 'aria-label': ariaLabel }: Props) {
  const normalized = value.toUpperCase();
  return (
    <div className="flex flex-wrap items-center lg:flex-nowrap" role="group" aria-label={ariaLabel ?? 'Farbe wählen'}>
      {palette.map((c) => {
        const active = c.toUpperCase() === normalized;
        const name = COLOR_NAMES[c.toUpperCase()] ?? c;
        return (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            aria-label={name}
            aria-pressed={active}
            title={name}
            className="group/swatch grid h-9 w-7 shrink-0 cursor-pointer place-items-center rounded-[var(--radius-default)] focus-visible:shadow-[var(--cl-focus-ring)] focus-visible:outline-none max-lg:w-9 pointer-coarse:w-9"
          >
            <span
              className={`size-6 rounded-full border transition-transform group-hover/swatch:scale-110 ${
                active
                  ? 'border-transparent ring-2 ring-[var(--color-marine-800)] ring-offset-1'
                  : 'border-[var(--color-ink-200)]'
              }`}
              // forced-colors would paint every swatch alike
              style={{ background: c, transitionDuration: 'var(--dur-state)', forcedColorAdjust: 'none' }}
            />
          </button>
        );
      })}
      <label
        className="group/swatch relative grid h-9 w-7 shrink-0 cursor-pointer place-items-center rounded-[var(--radius-default)] text-[13px] leading-none text-[var(--color-ink-500)] focus-within:shadow-[var(--cl-focus-ring)] max-lg:w-9 pointer-coarse:w-9"
        title="Eigene Farbe"
      >
        <span className="grid size-6 place-items-center rounded-full border border-dashed border-[var(--cl-border)] group-hover/swatch:border-[var(--color-marine-700)]" aria-hidden="true">
          +
        </span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Eigene Farbe"
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

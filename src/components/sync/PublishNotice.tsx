import { PUBLISH_NOTICE } from '@/lib/wp-stage';

/** Who gets a sent plan. Always visible where a stage is shown or chosen. */
export function PublishNotice() {
  return (
    <div className="rounded-[var(--radius-default)] border border-[var(--cl-gold-500)] bg-[var(--cl-gold-100)] p-3 text-[12px] leading-4 text-[var(--cl-on-gold)]">
      <p className="m-0 font-semibold">{PUBLISH_NOTICE.title}</p>
      <ul className="m-0 mt-1 list-disc space-y-1 pl-4">
        {PUBLISH_NOTICE.points.map((point) => <li key={point}>{point}</li>)}
      </ul>
    </div>
  );
}

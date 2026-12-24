import {
  closestCenter,
  KeyboardCode,
  rectIntersection,
  type CollisionDetection,
  type DroppableContainer,
  type KeyboardCodes,
  type KeyboardCoordinateGetter
} from '@dnd-kit/core';

/** Space picks up; Enter stays free to open the focused event, note or template. */
export const KEYBOARD_DRAG_CODES: KeyboardCodes = {
  start: [KeyboardCode.Space],
  cancel: [KeyboardCode.Esc],
  end: [KeyboardCode.Space, KeyboardCode.Enter, KeyboardCode.Tab]
};

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const centerX = (r: Rect) => r.left + r.width / 2;
const centerY = (r: Rect) => r.top + r.height / 2;

/** Notes land in the notes column, everything else on day cells. */
export function acceptsDrop(activeType: unknown, container: DroppableContainer): boolean {
  const type: unknown = container.data.current?.type;
  return activeType === 'annotation' ? type === 'annotation-cell' : type === 'cell';
}

/** Next rect in the arrow direction; rects in the same row or column win. */
export function nextRect<T extends Rect>(from: Rect, rects: T[], code: string): T | undefined {
  const horizontal = code === KeyboardCode.Left || code === KeyboardCode.Right;
  const sign = code === KeyboardCode.Left || code === KeyboardCode.Up ? -1 : 1;
  let best: T | undefined;
  let bestCost = Infinity;
  for (const r of rects) {
    const dx = centerX(r) - centerX(from);
    const dy = centerY(r) - centerY(from);
    const along = sign * (horizontal ? dx : dy);
    const across = Math.abs(horizontal ? dy : dx);
    if (along <= 1 || across > (horizontal ? r.height : r.width) / 2) continue;
    const cost = along + across;
    if (cost < bestCost) {
      best = r;
      bestCost = cost;
    }
  }
  return best;
}

/** Arrow keys jump from cell to cell instead of moving by 25 px. */
export const cellCoordinateGetter: KeyboardCoordinateGetter = (event, { context }) => {
  const { active, collisionRect, droppableContainers, droppableRects } = context;
  if (!active || !collisionRect || !event.code.startsWith('Arrow')) return undefined;
  event.preventDefault();

  const rects = droppableContainers
    .getEnabled()
    .filter((c) => acceptsDrop(active.data.current?.type, c))
    .flatMap((c) => droppableRects.get(c.id) ?? []);
  const nearest = [...rects].sort(
    (a, b) =>
      Math.hypot(centerX(a) - centerX(collisionRect), centerY(a) - centerY(collisionRect)) -
      Math.hypot(centerX(b) - centerX(collisionRect), centerY(b) - centerY(collisionRect))
  )[0];
  if (!nearest) return undefined;

  // Coming from outside the grid (template list), the first press enters it.
  const inside =
    Math.abs(centerX(nearest) - centerX(collisionRect)) <= nearest.width / 2 &&
    Math.abs(centerY(nearest) - centerY(collisionRect)) <= nearest.height / 2;
  const target = inside ? nextRect(nearest, rects, event.code) : nearest;
  if (!target) return undefined;
  return {
    x: centerX(target) - collisionRect.width / 2,
    y: centerY(target) - collisionRect.height / 2
  };
};

/** Pointer drags keep dnd-kit's default; keyboard drags take the cell under the center. */
export const editorCollisionDetection: CollisionDetection = (args) =>
  args.pointerCoordinates
    ? rectIntersection(args)
    : closestCenter({
        ...args,
        droppableContainers: args.droppableContainers.filter((c) => acceptsDrop(args.active.data.current?.type, c))
      });

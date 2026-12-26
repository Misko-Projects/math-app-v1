// The hand that points at a friend who can help (`useHelp`, #284): beside the first of the helping
// requests' cards that is on screen, its fingertip on the bubble's edge, so it covers no picture;
// when "more" holds them all, beside that button. It is drawn over the home and takes no press.
// Loaded with the first pointing, off the shell.

import { icons } from '@number-island/ui';
import { type RefObject, useLayoutEffect, useState } from 'react';

const SIZE = 64;
const TIP = { x: icons.HAND_POINTER_TIP.right.x * SIZE, y: icons.HAND_POINTER_TIP.right.y * SIZE };

/** What the hand points at: a helping card in view, else the button that shows the others. */
export function helpTarget(home: ParentNode, ids: readonly string[]): HTMLElement | null {
  const cards = Array.from(home.querySelectorAll<HTMLElement>('button[data-request]'));
  for (const id of ids) {
    const card = cards.find((c) => c.dataset.request === id);
    if (card) return card.querySelector<HTMLElement>('.ni-bubble') ?? card;
  }
  return home.querySelector<HTMLElement>('[data-testid="requests-more"] button');
}

export default function HelpHand({
  home,
  ids,
}: {
  home: RefObject<HTMLElement | null>;
  ids: readonly string[];
}) {
  const [at, setAt] = useState<{ left: number; top: number; what: string } | null>(null);
  const key = ids.join(' ');
  useLayoutEffect(() => {
    const el = home.current;
    if (!el) return;
    const place = () => {
      const target = helpTarget(el, key.split(' '));
      if (!target) return setAt(null);
      const [box, t] = [el.getBoundingClientRect(), target.getBoundingClientRect()];
      setAt({
        left: t.left - box.left - TIP.x + 4,
        top: t.top - box.top + t.height / 2 - TIP.y,
        what: target.closest<HTMLElement>('[data-request]')?.dataset.request ?? 'more',
      });
    };
    place();
    addEventListener('resize', place);
    // The cards move when the column's room changes (the week's sign arrives over them).
    const list = el.querySelector('[data-testid="requests"]');
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    if (list) watch?.observe(list);
    return () => {
      removeEventListener('resize', place);
      watch?.disconnect();
    };
  }, [home, key]);
  if (!at) return null;
  return (
    <span
      className="ni-hand ni-help-hand"
      style={{ left: at.left, top: at.top, width: SIZE, height: SIZE }}
      aria-hidden="true"
      data-testid="help-hand"
      data-points-at={at.what}
    >
      <icons.HandPointerIcon direction="right" look="felt" width={SIZE} height={SIZE} />
    </span>
  );
}

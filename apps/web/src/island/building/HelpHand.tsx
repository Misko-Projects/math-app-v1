// The hand that points at a friend who can help (`useHelp`, #284): beside the first of the helping
// requests' cards that is on screen, its fingertip on the bubble's edge, so it covers no picture;
// when "more" holds them all, at that button's other side, where the room beside the parent gate
// is kept free (the family's pictures may stand right up to its left). It is drawn over the home
// and takes no press.
// Loaded with the first pointing, off the shell.

import { icons } from '@number-island/ui';
import { type RefObject, useLayoutEffect, useState } from 'react';

const SIZE = 64;
/** How far the fingertip stands inside what it points at. */
const IN = 4;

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
  const [at, setAt] = useState<{
    left: number;
    top: number;
    what: string;
    direction: 'left' | 'right';
  } | null>(null);
  const key = ids.join(' ');
  useLayoutEffect(() => {
    const el = home.current;
    if (!el) return;
    const place = () => {
      const target = helpTarget(el, key.split(' '));
      if (!target) return setAt(null);
      const [box, t] = [el.getBoundingClientRect(), target.getBoundingClientRect()];
      const request = target.closest<HTMLElement>('[data-request]')?.dataset.request;
      const direction = request ? 'right' : 'left';
      const tip = icons.HAND_POINTER_TIP[direction];
      setAt({
        left: (request ? t.left + IN : t.right - IN) - box.left - tip.x * SIZE,
        top: t.top - box.top + t.height / 2 - tip.y * SIZE,
        what: request ?? 'more',
        direction,
      });
    };
    place();
    addEventListener('resize', place);
    // The cards move when the column's room changes (the week's sign arrives over them).
    const list = el.querySelector('[data-testid="requests"]');
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    if (list) watch?.observe(list);
    // And they come and go in a second step: the column counts how many fit once its room is known.
    const cards = el.querySelector('[data-testid="home-column"]');
    const turned = new MutationObserver(place);
    if (cards) turned.observe(cards, { childList: true, subtree: true });
    return () => {
      turned.disconnect();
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
      <icons.HandPointerIcon direction={at.direction} look="felt" width={SIZE} height={SIZE} />
    </span>
  );
}

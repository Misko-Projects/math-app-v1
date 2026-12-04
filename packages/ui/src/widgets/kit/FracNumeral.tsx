// A fraction written as the widgets write it: a over b, stacked, with its bar. A file of its own
// (no engine import), so a workshop scene can write a fraction without loading the item core
// (`@number-island/ui/scene-art`, the Bakery's sign). `FractionView` re-exports it.

import type { ReactNode } from 'react';
import './fraction.css';

export function FracNumeral({
  a,
  b,
  className,
  drawn = false,
}: {
  a: ReactNode;
  b: ReactNode;
  className?: string;
  /**
   * Draw the numbers as generated content, not text (K02 slice 5a): the control around it is
   * named in words ("three eighths"), and a text "3 8" inside would not match that name (axe
   * label-content-name-mismatch). Numbers only.
   */
  drawn?: boolean;
}) {
  const cls = ['ni-frac-num', className].filter(Boolean).join(' ');
  if (drawn) {
    return (
      <span className={cls} aria-hidden="true" data-drawn="true">
        <span data-slot="a" data-n={String(a)} /> <span data-slot="b" data-n={String(b)} />
      </span>
    );
  }
  return (
    <span className={cls} aria-hidden="true">
      <span data-slot="a">{a}</span> <span data-slot="b">{b}</span>
    </span>
  );
}

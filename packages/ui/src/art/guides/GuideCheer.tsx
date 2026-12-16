import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { Guide } from './Guide';
import type { GuideMood } from './types';

const CONTROLS =
  'button,[role="button"],[role="slider"],input,select,a[href],[draggable="true"],.ni-draggable';

/**
 * The guide at the stage corner during feedback (05 §1, §4): over the stage's bottom-left corner,
 * 104 px tall, unless that covers a control (a widget's button or drop area can reach the
 * corner). Then the first place 4 px clear of every control: smaller in the same corner (down to
 * 55%), then the bottom-right corner, then standing under the stage; with none it is not drawn.
 * Measured once, before it is painted. It takes no room and no touch.
 */
function CornerGuide({
  guide,
  mood,
  testId,
}: {
  guide: string | null | undefined;
  mood: GuideMood;
  testId: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<CSSProperties & { k: number }>({ k: 1 });
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    const place = () => {
      const area = parent.getBoundingClientRect();
      const boxes = [...document.querySelectorAll(CONTROLS)]
        .filter((c) => !c.closest('[aria-hidden="true"],[inert]'))
        .map((c) => c.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0);
      for (const [right, below, k] of [
        ...[false, true].flatMap((r) => [1, 0.85, 0.7, 0.55].map((s) => [r, false, s] as const)),
        [false, true, Math.min(1, (innerHeight - area.bottom - 8) / h)] as const,
      ]) {
        const left = right ? area.right + 14 - w * k : area.left - 14;
        const bottom = below ? area.bottom + 4 + h * k : area.bottom + 18;
        if (
          k >= 0.5 &&
          boxes.every(
            (r) =>
              r.right + 4 <= left ||
              r.left - 4 >= left + w * k ||
              r.bottom + 4 <= bottom - h * k ||
              r.top - 4 >= bottom,
          )
        ) {
          setSpot({ k, left: left - area.left, right: 'auto', bottom: area.bottom - bottom });
          return;
        }
      }
      setSpot({ k: 1, display: 'none' });
    };
    place();
    // A feedback line can make the header taller: the widget lays itself out again, so look again
    // a frame after the stage's box changes.
    if (typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    });
    ro.observe(parent);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  const { k, ...style } = spot;
  return (
    <div
      ref={ref}
      className={`ni-guide-cheer${mood === 'think' ? ' ni-guide-think' : ''}`}
      style={style}
      aria-hidden="true"
      data-testid={testId}
    >
      <Guide guide={guide} mood={mood} height={Math.round(104 * k)} />
    </div>
  );
}

/**
 * The child's guide cheering at the stage corner on a right answer (05 §1): about a second, then
 * gone. An overlay that takes no layout room (placed absolutely in the stage's own box), never
 * takes a touch, and is hidden from screen readers (the right-answer cue already speaks). Under
 * reduced motion it only fades.
 */
export function GuideCheer({ guide }: { guide: string | null | undefined }) {
  return <CornerGuide guide={guide} mood="cheer" testId="guide-cheer" />;
}

/**
 * The guide noticing a wrong try (05 §4, #34): in the same corner as the cheer, the guide's
 * `think` mood for about 1.2 s, then gone. Kind and quiet: no sound, no head-shake, nothing red
 * (05 "hard nos"). It leans in gently rather than rising like the cheer. Like the cheer, it takes
 * no room and no touch, is hidden from screen readers (the look-again cue speaks), and only fades
 * under reduced motion.
 */
export function GuideThink({ guide }: { guide: string | null | undefined }) {
  return <CornerGuide guide={guide} mood="think" testId="guide-think" />;
}

import { useLayoutEffect, useRef, useState } from 'react';
import { Guide } from './Guide';
import type { GuideSpot } from './guideSpot';
import type { GuideMood } from './types';

/**
 * The guide at the stage corner during feedback (05 §1, §4): over the stage's bottom-left corner,
 * 104 px tall, unless that covers a control (a widget's button or drop area can reach the
 * corner); then where `guideSpot` finds room. It takes no room and no touch.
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
  // Hidden (still measured) until guideSpot has placed it: never painted over a control while the
  // placement module loads. Each placement replaces the style, so it shows from the first one on;
  // if the module never loads the guide stays hidden (the look-again cue still speaks).
  const [spot, setSpot] = useState<GuideSpot>({ k: 1, visibility: 'hidden' });
  useLayoutEffect(() => {
    let live = true;
    let stop = () => {};
    import('./guideSpot')
      .then((m) => {
        if (live && ref.current) stop = m.guideSpot(ref.current, setSpot);
      })
      .catch(() => {});
    return () => {
      live = false;
      stop();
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
      // No clear spot anywhere (guideSpot): not drawn rather than over a control.
      data-spot={style.display === 'none' ? 'none' : undefined}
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

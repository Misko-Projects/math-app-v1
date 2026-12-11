import { Guide } from './Guide';

/**
 * The child's guide cheering at the stage corner on a right answer (05 §1): about a second, then
 * gone. An overlay that takes no layout room (placed absolutely in the stage's own box), never
 * takes a touch, and is hidden from screen readers (the right-answer cue already speaks). Under
 * reduced motion it only fades.
 */
export function GuideCheer({ guide }: { guide: string | null | undefined }) {
  return (
    <div className="ni-guide-cheer" aria-hidden="true" data-testid="guide-cheer">
      <Guide guide={guide} mood="cheer" height={104} />
    </div>
  );
}

/**
 * The guide noticing a wrong try (05 §4, #34): in the same corner as the cheer, the guide's
 * `think` mood for about 1.2 s, then gone. Kind and quiet: no sound, no head-shake, nothing red
 * (05 "hard nos"). It leans in gently rather than rising like the cheer. Like the cheer, it takes
 * no room and no touch, is hidden from screen readers (the look-again cue speaks), and only fades
 * under reduced motion.
 */
export function GuideThink({ guide }: { guide: string | null | undefined }) {
  return (
    <div className="ni-guide-cheer ni-guide-think" aria-hidden="true" data-testid="guide-think">
      <Guide guide={guide} mood="think" height={104} />
    </div>
  );
}

// The request-complete parade (05 §4 rule 3) and the fuller picture of the tower: on the summary,
// a felt day panel (sky over the heather hill). The tower stands at the left (0.8 s); then the
// closed star becomes the piece the request really pays (`reward.decor`, drawn with the kit's own
// art for it, large enough to see), which goes to the island's decorations (about 2 s in all).
// Nothing earned (the request was left before its end): the tower and the star as far as it was
// stitched, and no piece; no words of loss. Decorative: the summary's buttons work throughout.
// Reduced motion: a still (the piece). Nothing moves past where it rests.

import { decorArtFor, useNarrationText, useReducedMotion } from '@number-island/ui';
import { PuzzleTowerArt, StitchedStar } from './PuzzleScene';

/** The piece's art box on the summary. */
export const PIECE_ART = 84;
/** The star's box on the summary. */
const STAR_ART = 56;

export function PuzzleParade({
  piece,
  done,
  total,
}: {
  /** The kit art id of the piece earned (`decor/<id>`), or null when nothing was earned. */
  piece: string | null;
  /** The finished puzzles of the request, for the star when nothing was earned. */
  done: number;
  total: number;
}) {
  const t = useNarrationText();
  const reduced = useReducedMotion();
  const Piece = piece ? decorArtFor(piece) : undefined;
  return (
    <div
      className="ni-ptower-panel relative w-full max-w-[52rem] overflow-hidden rounded-card border-[3px] border-[#8fb0c4]"
      data-testid="tower-parade"
      data-piece={Piece ? piece : 'none'}
    >
      <div className="ni-ptower-panel__hill absolute inset-x-0 top-[62%] bottom-0" />
      <div className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end gap-3 ps-6 pe-4 pb-2">
        <div
          aria-hidden="true"
          className={`flex flex-none items-end ${reduced ? '' : 'ni-ptower-arrive'}`}
          data-testid="tower-parade-building"
        >
          <PuzzleTowerArt size={42} />
        </div>
        <div
          role="img"
          aria-label={Piece ? t('ui.puzzle.done') : t('ui.puzzle.star')}
          className="relative flex min-w-0 flex-1 items-end justify-center"
          data-testid="tower-parade-made"
        >
          {Piece ? (
            <>
              {reduced ? null : (
                <span
                  className="ni-ptower-star-out absolute bottom-[14px] leading-[0]"
                  data-part="parade-star"
                >
                  <StitchedStar done={1} total={1} size={STAR_ART} />
                </span>
              )}
              <span
                className={`relative leading-[0] ${reduced ? '' : 'ni-ptower-piece-in'}`}
                data-parade-piece={piece}
              >
                <Piece size={PIECE_ART} />
              </span>
            </>
          ) : (
            <span className="leading-[0] pb-1" data-part="parade-star">
              <StitchedStar done={done} total={total} size={STAR_ART} needle={false} />
            </span>
          )}
        </div>
        <span className="w-[42px] flex-none" aria-hidden="true" />
      </div>
    </div>
  );
}

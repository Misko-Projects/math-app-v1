// The request-complete parade (05 §4 rule 3) and the fuller picture of the tower: on the summary,
// a felt day panel (sky over the heather hill). The tower stands at the left from the first
// frame and never moves; the closed star becomes the piece the request really pays (`reward.decor`, drawn with the kit's own
// art for it, large enough to see), which goes to the island's decorations (about 2 s in all).
// Nothing earned (the request was left before its end): the tower and the star as far as it was
// stitched, and no piece; no words of loss. Decorative: the summary's buttons work throughout.
// Reduced motion: a still (the piece). Nothing moves past where it rests.

import { decorArtFor, inkBox, useNarrationText, useReducedMotion } from '@number-island/ui';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { PuzzleTowerArt, StitchedStar } from './PuzzleScene';

/**
 * Stands a picture on the row's ground line: each picture (the tower, a piece of the kit's decor,
 * the star) leaves a different margin under what it draws (a telescope's feet, a statue's plinth),
 * so what is drawn is measured and the picture moved down by what is left under it. A picture
 * drawn taller than the row holds (`fit`; the kit's thin pieces reach past their box) is made
 * smaller, from its foot, so it is never cut. Measured as fractions of the drawn box, so the entry
 * motion's scale changes nothing.
 *
 * `onLine`: the picture's lowest drawn point (its stroke included) rests on the hill's line
 * itself. The star needs it: its points would otherwise reach through the line into the hill,
 * where the tower's and the pieces' broad feet stand.
 */
function OnGround({
  children,
  fit = false,
  onLine = false,
}: {
  children: ReactNode;
  fit?: boolean;
  onLine?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [place, setPlace] = useState({ drop: 0, scale: 1 });
  useLayoutEffect(() => {
    const svg = ref.current?.querySelector('svg');
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const shapes = [...svg.querySelectorAll('path, ellipse, circle, rect, polygon, line')]
      .map((n) => n.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0);
    if (shapes.length === 0 || box.height === 0) return;
    // From screen px (any scale above) to the picture's own layout px.
    const k = svg.clientHeight / box.height;
    const foot = Math.max(...shapes.map((r) => r.bottom));
    const top = Math.min(...shapes.map((r) => r.top));
    const under = (box.bottom - foot) * k;
    const tall = (foot - top) * k;
    const row = ref.current?.closest<HTMLElement>('[data-ground-row]');
    const room = row
      ? row.clientHeight - Number.parseFloat(getComputedStyle(row).paddingBottom)
      : 0;
    const scale = fit && room > 0 && tall > room - 2 ? (room - 2) / tall : 1;
    if (onLine && row) {
      // From the row's floor up to the hill's line, and the foot measured with its stroke.
      const hill = row.parentElement?.querySelector('.ni-ptower-panel__hill');
      const ink = inkBox(svg);
      if (hill && ink) {
        const floor = row.getBoundingClientRect().bottom;
        const pad = Number.parseFloat(getComputedStyle(row).paddingBottom) / k;
        const lift = (floor - pad - hill.getBoundingClientRect().top) * k;
        setPlace({ drop: (box.bottom - ink.bottom) * k - lift, scale: 1 });
        return;
      }
    }
    setPlace({ drop: under * scale, scale });
  }, [fit, onLine]);
  return (
    <span
      ref={ref}
      className="block leading-[0]"
      style={{
        transform: `translateY(${place.drop.toFixed(2)}px) scale(${place.scale.toFixed(4)})`,
        transformOrigin: '50% 100%',
      }}
    >
      {children}
    </span>
  );
}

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
      <div className="ni-ptower-panel__hill absolute inset-x-0 bottom-0 h-[22px]" />
      <div
        className="relative flex h-[clamp(6rem,calc(100dvh-31.25rem),12rem)] items-end gap-3 ps-6 pe-4 pb-[14px]"
        data-ground-row
      >
        <div
          aria-hidden="true"
          className="flex flex-none items-end"
          data-testid="tower-parade-building"
        >
          <OnGround>
            <PuzzleTowerArt size={42} />
          </OnGround>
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
                  className="ni-ptower-star-out absolute bottom-0 leading-[0]"
                  data-part="parade-star"
                >
                  <OnGround onLine>
                    <StitchedStar done={1} total={1} size={STAR_ART} />
                  </OnGround>
                </span>
              )}
              <span
                className={`relative leading-[0] ${reduced ? '' : 'ni-ptower-piece-in'}`}
                data-parade-piece={piece}
              >
                <OnGround fit>
                  <Piece size={PIECE_ART} />
                </OnGround>
              </span>
            </>
          ) : (
            <span className="leading-[0]" data-part="parade-star">
              <OnGround onLine>
                <StitchedStar done={done} total={total} size={STAR_ART} needle={false} />
              </OnGround>
            </span>
          )}
        </div>
        <span className="w-[42px] flex-none" aria-hidden="true" />
      </div>
    </div>
  );
}

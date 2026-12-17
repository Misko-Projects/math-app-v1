import type { ReactNode } from 'react';
import './k-pictures.css';
import './spoken-card.css';

/**
 * Kindergarten mode's pictures for words a child cannot read (06 §3, #36): each stands where a
 * word stood when text labels are off, one object a five-year-old can name at the size it is
 * drawn. Felt & Stitch: flat felt fills and a darker felt edge in the kit's colours, every line at
 * least 2.5 px at 40 px. The word stays the control's accessible name (the caller keeps it in
 * `aria-label` or visually hidden text); the picture itself is decorative.
 *
 * - flag: the time to make (clock-set's target card);
 * - thumb-up / thumb-down: yes and no (never a tick: the tick is Check);
 * - rock / balloon: heavy (a faceted boulder on the ground) and light; stick-long / stick-short: long and short;
 * - bucket / cup: holds more and holds less; sun / moon: morning and night;
 * - arrow-in / arrow-out: what goes into the machine and what comes out;
 * - corner: the spoken card's two felt sticks meeting at a corner, centred in the box, a round dot
 *   on the corner itself (no square-corner mark: a triangle's corners are not square);
 */
export type KPic =
  | 'flag'
  | 'thumb-up'
  | 'thumb-down'
  | 'rock'
  | 'balloon'
  | 'stick-long'
  | 'stick-short'
  | 'bucket'
  | 'cup'
  | 'sun'
  | 'moon'
  | 'arrow-in'
  | 'arrow-out'
  | 'corner';

const THUMB = (
  <>
    <rect x="4.5" y="19" width="8" height="17" rx="2" className="ni-kpic__cuff" />
    <rect x="12.5" y="17.5" width="23" height="18.5" rx="5.5" className="ni-kpic__skin" />
    <rect x="13.5" y="4" width="9" height="20" rx="4.5" className="ni-kpic__skin" />
    <path d="M27 23.5H35.5M27 29.5H35.5" className="ni-kpic__crease" />
  </>
);

const ARROW_DOWN = 'M15 3H25V15H32L20 27 8 15H15Z';

const PICS: Record<KPic, ReactNode> = {
  corner: (
    <>
      <path d="M9 9V31H31" className="ni-spoken__stick-edge" />
      <path d="M9 9V31H31" className="ni-spoken__stick" />
      <circle cx="9" cy="31" r="4" className="ni-kpic__dot" />
    </>
  ),
  flag: (
    <>
      <rect x="6.5" y="3" width="4" height="34" rx="2" className="ni-kpic__pole" />
      <path d="M10.5 5 33.5 12.5 10.5 20Z" className="ni-kpic__pennant" />
    </>
  ),
  'thumb-up': THUMB,
  'thumb-down': <g transform="matrix(1 0 0 -1 0 40)">{THUMB}</g>,
  rock: (
    <>
      <path d="M6 30 4 21 9 11 17 6 27 7 34 13 37 23 34 30Z" className="ni-kpic__rock" />
      <path d="M17 6 20 17 9 11M20 17 34 13M20 17 22 30" className="ni-kpic__facet" />
      <path d="M2 34H38" className="ni-kpic__ground" />
    </>
  ),
  balloon: (
    <>
      <path d="M20 28.5C19 31 22 33 20 37" className="ni-kpic__string" />
      <ellipse cx="20" cy="15.5" rx="10.5" ry="12.5" className="ni-kpic__balloon" />
      <path d="M17.5 30H22.5L20 27.5Z" className="ni-kpic__balloon" />
    </>
  ),
  'stick-long': <rect x="2.5" y="16" width="35" height="8" rx="3" className="ni-kpic__stick" />,
  'stick-short': <rect x="12" y="16" width="16" height="8" rx="3" className="ni-kpic__stick" />,
  bucket: (
    <>
      <path d="M5 10H35L31 37H9Z" className="ni-kpic__pail" />
      <path d="M7.2 17H32.8L31 30.5H9Z" className="ni-kpic__water" />
      <path d="M5 10H35L31 37H9Z" className="ni-kpic__pail-edge" />
      <path d="M5 10C5 0.5 35 0.5 35 10" className="ni-kpic__handle" />
    </>
  ),
  cup: (
    <>
      <path d="M13 13.5H27L25.5 26.5H14.5Z" className="ni-kpic__pail" />
      <path d="M13.6 18.5H26.4L25.8 23.5H14.2Z" className="ni-kpic__water" />
      <path d="M13 13.5H27L25.5 26.5H14.5Z" className="ni-kpic__pail-edge" />
    </>
  ),
  sun: (
    <>
      <path
        d="M20 2.5V8M20 32V37.5M2.5 20H8M32 20H37.5M7.6 7.6 11.5 11.5M28.5 28.5 32.4 32.4M7.6 32.4 11.5 28.5M28.5 11.5 32.4 7.6"
        className="ni-kpic__ray"
      />
      <circle cx="20" cy="20" r="9" className="ni-kpic__sun" />
    </>
  ),
  moon: (
    <path
      d="M28 4.5C18.5 5.5 12 12.5 12 20.5S18.5 35.5 28 35.5C22.5 32 20 26.5 20 20.5S22.5 8 28 4.5Z"
      className="ni-kpic__moon"
    />
  ),
  'arrow-in': (
    <>
      <path d="M5 26V36H35V26" className="ni-kpic__slot" />
      <path d={ARROW_DOWN} className="ni-kpic__arrow" />
    </>
  ),
  'arrow-out': (
    <>
      <path d="M5 26V36H35V26" className="ni-kpic__slot" />
      <path d={ARROW_DOWN} transform="matrix(1 0 0 -1 0 30)" className="ni-kpic__arrow" />
    </>
  ),
};

/** One kindergarten picture, `size` px square (decorative: the caller keeps the word). */
export function KPicture({ pic, size = 40 }: { pic: KPic; size?: number }) {
  return (
    <svg
      className="ni-kpic"
      viewBox="0 0 40 40"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-kpic={pic}
    >
      {PICS[pic]}
    </svg>
  );
}

export const K_PICS = Object.keys(PICS) as KPic[];

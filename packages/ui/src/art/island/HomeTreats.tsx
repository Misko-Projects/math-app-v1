import type { ArtProps } from '../core/ArtSvg';
import { ArtSvg } from '../core/ArtSvg';
import { paint } from '../core/paint';

/*
 * Two things a grown-up leaves on the child's home (05 §7, #25 slice 4), in felt: a wrapped
 * parcel (a surprise gift) and a treasure chest (a real-world milestone). Each has a closed and an
 * open drawing. Neither shows coins, gems or anything that reads as a prize for answers: the
 * parcel holds a decoration, the chest a warm glow (the treat itself is in the grown-up's words).
 * Design size 80 × 80; edges are each felt's own deeper shade, seams are running stitches.
 */

export const TREAT_DESIGN = { width: 80, height: 80 } as const;

/**
 * How far down the closed drawings sit in their 80 × 80 design (art units): the home button shows
 * them with their ink centred in the box (#36); the open drawings fill their cards as drawn.
 */
const CLOSED_LIFT = { gift: 5.45, chest: 4.9 } as const;

const stitch = { fill: 'none', strokeDasharray: '3 2.4', strokeLinecap: 'round' } as const;

export interface GiftParcelArtProps extends ArtProps {
  open?: boolean;
}

/** A felt parcel tied with a ribbon and a bow; open, its lid lies beside it and the ribbon is loose. */
export function GiftParcelArt({ open = false, ...art }: GiftParcelArtProps) {
  return (
    <ArtSvg
      width={TREAT_DESIGN.width}
      height={TREAT_DESIGN.height}
      originY={open ? 0 : CLOSED_LIFT.gift}
      {...art}
      className={art.className ? `ni-felt-art ${art.className}` : 'ni-felt-art'}
      rootProps={{ 'data-art': 'gift-parcel', 'data-open': String(open) }}
    >
      <g strokeLinejoin="round">
        {/* The box. */}
        <path
          d="M13 36H67V71C67 74 65 76 62 76H18C15 76 13 74 13 71Z"
          fill={paint('coral')}
          stroke={paint('coral-deep')}
          strokeWidth={2}
        />
        <path d="M17 41V70" stroke={paint('sun')} strokeWidth={1.4} {...stitch} />
        <path d="M63 41V70" stroke={paint('sun')} strokeWidth={1.4} {...stitch} />
        {open ? (
          <>
            {/* The inside, shaded, and the lid set down at a tilt on the left. */}
            <path d="M15 36H65L61 42H19Z" fill={paint('coral-deep')} opacity={0.35} />
            <path d="M36 36V76M44 36V76" stroke={paint('sunshine')} strokeWidth={3} fill="none" />
            <g transform="rotate(-24 8 30)">
              <path
                d="M-2 22H40C42 22 43 23 43 25V31C43 33 42 34 40 34H-2C-4 34 -5 33 -5 31V25C-5 23 -4 22 -2 22Z"
                fill={paint('coral')}
                stroke={paint('coral-deep')}
                strokeWidth={2}
              />
              <path d="M0 28H38" stroke={paint('sun')} strokeWidth={1.3} {...stitch} />
            </g>
            {/* The ribbon, untied: two loose ends over the rim. */}
            <path
              d="M40 36C46 27 58 30 62 22M40 36C50 33 60 40 72 34"
              fill="none"
              stroke={paint('sunshine')}
              strokeWidth={4}
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            {/* The lid. */}
            <path
              d="M11 26H69C71 26 72 27 72 29V35C72 37 71 38 69 38H11C9 38 8 37 8 35V29C8 27 9 26 11 26Z"
              fill={paint('coral')}
              stroke={paint('coral-deep')}
              strokeWidth={2}
            />
            <path d="M12 32H68" stroke={paint('sun')} strokeWidth={1.3} {...stitch} />
            {/* The ribbon round the box and over the lid. */}
            <path
              d="M35 26H45V76H35Z"
              fill={paint('sunshine')}
              stroke={paint('sunshine-deep')}
              strokeWidth={1.4}
            />
            <path d="M40 40V74" stroke={paint('sunshine-deep')} strokeWidth={1.1} {...stitch} />
            <path
              d="M13 52H67V60H13Z"
              fill={paint('sunshine')}
              stroke={paint('sunshine-deep')}
              strokeWidth={1.4}
            />
            {/* The bow. */}
            <path
              d="M40 25C31 11 18 13 21 21C24 28 34 27 40 25ZM40 25C49 11 62 13 59 21C56 28 46 27 40 25Z"
              fill={paint('sunshine')}
              stroke={paint('sunshine-deep')}
              strokeWidth={1.6}
            />
            <path
              d="M40 25L33 33M40 25L47 33"
              stroke={paint('sunshine-deep')}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            <circle
              cx={40}
              cy={24}
              r={4.2}
              fill={paint('sunshine')}
              stroke={paint('sunshine-deep')}
              strokeWidth={1.6}
            />
          </>
        )}
      </g>
    </ArtSvg>
  );
}

export interface TreasureChestArtProps extends ArtProps {
  open?: boolean;
}

/** A felt wooden chest with a stitched band and a clasp; open, its lid stands up over a warm glow. */
export function TreasureChestArt({ open = false, ...art }: TreasureChestArtProps) {
  return (
    <ArtSvg
      width={TREAT_DESIGN.width}
      height={TREAT_DESIGN.height}
      originY={open ? 0 : CLOSED_LIFT.chest}
      {...art}
      className={art.className ? `ni-felt-art ${art.className}` : 'ni-felt-art'}
      rootProps={{ 'data-art': 'treasure-chest', 'data-open': String(open) }}
    >
      <g strokeLinejoin="round">
        {open ? (
          <>
            {/* The lid, thrown back. */}
            <path
              d="M12 16C12 8 22 4 40 4C58 4 68 8 68 16V30H12Z"
              fill={paint('wood')}
              stroke={paint('wood-deep')}
              strokeWidth={2}
            />
            <path d="M16 24H64" stroke={paint('sun')} strokeWidth={1.4} {...stitch} />
            {/* The glow inside: no coins, no gems. */}
            <ellipse cx={40} cy={40} rx={30} ry={11} fill={paint('sunshine-light')} />
            <path
              d="M40 22V30M28 25L31 32M52 25L49 32"
              stroke={paint('sunshine')}
              strokeWidth={3}
              strokeLinecap="round"
            />
          </>
        ) : null}
        {/* The body. */}
        <path
          d="M10 40H70V71C70 74 68 76 65 76H15C12 76 10 74 10 71Z"
          fill={paint('wood')}
          stroke={paint('wood-deep')}
          strokeWidth={2}
        />
        <path d="M14 46V70M66 46V70" stroke={paint('sun')} strokeWidth={1.4} {...stitch} />
        <path d="M10 54H70V60H10Z" fill={paint('sun-deep')} opacity={0.55} />
        {open ? (
          <path d="M10 40H70" stroke={paint('wood-deep')} strokeWidth={3} strokeLinecap="round" />
        ) : (
          <>
            {/* The lid, closed: a rounded top. */}
            <path
              d="M10 40V30C10 20 22 14 40 14C58 14 70 20 70 30V40Z"
              fill={paint('wood')}
              stroke={paint('wood-deep')}
              strokeWidth={2}
            />
            <path
              d="M14 34C16 24 26 19 40 19C54 19 64 24 66 34"
              stroke={paint('sun')}
              strokeWidth={1.4}
              {...stitch}
            />
            <path
              d="M34 14.5V40M46 14.5V40"
              stroke={paint('sun-deep')}
              strokeWidth={3}
              opacity={0.55}
            />
          </>
        )}
        {/* The clasp. */}
        <path
          d="M34 36H46V50C46 52 44 54 40 54C36 54 34 52 34 50Z"
          fill={paint('sunshine')}
          stroke={paint('sunshine-deep')}
          strokeWidth={1.6}
        />
        <circle cx={40} cy={45} r={2.6} fill={paint('wood-deep')} />
      </g>
    </ArtSvg>
  );
}

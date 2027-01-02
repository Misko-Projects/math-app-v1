// What the request just finished brought to the island (#364; 02 §5.6 "Coming back"), out of the
// corner's row and above its start. Each kind of thing is its own group, named for where it is:
// goods beside the Storehouse they are in, the stone laid on the road (never counted with the
// stored ones), and a piece of decor, drawn as itself, for the island. Nothing is drawn that the
// request did not write, and a group with nothing in it is not there.
//
// The box is a room of its own (`data-room`), so the land is drawn above it and it covers nothing.
// Its height is taken from the land's, so it is wide and low: the groups side by side, goods in fives.
// While the requests step aside or a moment's card shows it is hidden and its room kept, so the
// map does not move.

import type { DecorId, GameData, NarrationKey } from '@number-island/shared';
import {
  ArtSvg,
  decorArtFor,
  inkBox,
  materialArtFor,
  RoadStoneMark,
  stoneExtent,
  useNarrationText,
} from '@number-island/ui';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { StorehouseIcon } from './building/BuildIcons';

const PIECE = 36;
const HOUSE = 40;
const DECOR = 52;
/** The laid stone's scale: its numeral is 23 px whatever its number (a long one widens the stone). */
const STONE = 0.85;
const FIVE = 5;

/** The stone laid, cropped to what it draws (`RoadStone` keeps room for a ring this one never has). */
function LaidStone({ n }: { n: number }) {
  const { left, right, top, bottom } = stoneExtent(n, 'laid');
  const width = right - left;
  return (
    <ArtSvg width={width} height={bottom - top} originX={left} originY={top} size={width * STONE}>
      <RoadStoneMark n={n} />
    </ArtSvg>
  );
}

/**
 * A piece of decor, centred on what it draws (strokes too), as a request card's lone piece is: the
 * kit's pieces lean in their own box (the moon hangs to the right of the lamp's post). A twinkle
 * fades in and out, so the middle is taken between the picture with it and without.
 */
function DecorPicture({ art, label }: { art: string; label: string }) {
  const Art = decorArtFor(art);
  const cell = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = cell.current;
    const svg = el?.querySelector('svg');
    const ink = svg && inkBox(svg);
    const still = svg && (inkBox(svg, '.art-glint') ?? ink);
    const c = el?.getBoundingClientRect();
    if (!el || !ink || !still || !c || c.width === 0) return;
    const k = el.offsetWidth / c.width;
    setShift({
      x: (c.left + c.width / 2 - (ink.left + ink.right + still.left + still.right) / 4) * k,
      y: (c.top + c.height / 2 - (ink.top + ink.bottom + still.top + still.bottom) / 4) * k,
    });
  }, []);
  if (!Art) return null;
  return (
    <span ref={cell} role="img" aria-label={label} className="flex">
      <Art
        size={DECOR}
        style={shift ? { transform: `translate(${shift.x}px, ${shift.y}px)` } : undefined}
      />
    </span>
  );
}

/**
 * What the guide says of it, in order: goods are in the Storehouse, what they help with (#369, when
 * they do), and decor is for the island.
 */
export function arrivedLines(stored: number, decor: number, helps?: NarrationKey): NarrationKey[] {
  return [
    ...(stored > 0 ? (['ui.island.made'] as const) : []),
    ...(helps ? [helps] : []),
    ...(decor > 0 ? (['ui.puzzle.card'] as const) : []),
  ];
}

export function ArrivedThings({
  stored,
  laid,
  decor,
  gameData,
  hidden,
  plan,
}: {
  /** What reached the Storehouse: a material's id, once per unit. */
  stored: readonly string[];
  /** The number of the road stone the request laid. */
  laid: number | undefined;
  decor: readonly DecorId[];
  gameData: Pick<GameData, 'materials' | 'decor'>;
  hidden: boolean;
  /** What the goods help to build, beside them (#369, `lighthouse/`). */
  plan?: ReactNode;
}) {
  const t = useNarrationText();
  if (stored.length === 0 && decor.length === 0 && laid === undefined) return null;
  const counts = [...new Set(stored)].map((id) => {
    const name = gameData.materials.find((m) => m.id === id)?.name;
    return `${name ? t(name as NarrationKey) : id}: ${stored.filter((s) => s === id).length}`;
  });
  return (
    <div
      // Above the family's own line when it has one (styles.css, `.ni-home-family`).
      // With a plan it is wider where the requests leave it room, so it stays as low; upright each
      // group has its own row, and the box is as wide as the widest.
      className={`absolute bottom-full left-0 mb-3 flex w-max max-w-[26rem] flex-wrap items-center gap-x-3 gap-y-1 rounded-[20px] bg-paper/95 px-3 py-2 shadow-soft ring-4 ring-sunshine data-[hidden=true]:invisible ${plan ? 'landscape:max-w-[38rem] portrait:max-w-min' : ''}`}
      aria-hidden={hidden || undefined}
      data-hidden={String(hidden)}
      data-room="bottom"
      data-testid="arrived"
      data-count={stored.length}
      data-decor={decor.join(' ')}
      data-road={laid}
    >
      {stored.length > 0 ? (
        <div
          role="img"
          aria-label={`${t('ui.island.made')} ${counts.join(', ')}`}
          className="flex items-center gap-2"
          data-arrived="stored"
        >
          <span className="flex-none leading-[0]" data-part="storehouse">
            <StorehouseIcon size={HOUSE} />
          </span>
          <span
            className="grid flex-none gap-1 leading-[0]"
            style={{ gridTemplateColumns: `repeat(${Math.min(FIVE, stored.length)}, ${PIECE}px)` }}
          >
            {stored.map((id, i) => {
              const Art = materialArtFor(gameData.materials.find((m) => m.id === id)?.art ?? '');
              // biome-ignore lint/suspicious/noArrayIndexKey: units have no identity beyond their place
              return Art ? <Art key={`${id}-${i}`} size={PIECE} /> : null;
            })}
          </span>
        </div>
      ) : null}
      {plan}
      {laid !== undefined ? (
        <div
          role="img"
          aria-label={t('ui.roadcrew.laid', { n: laid })}
          className="flex items-center"
          data-arrived="road"
        >
          <LaidStone n={laid} />
        </div>
      ) : null}
      {decor.length > 0 ? (
        <div className="flex items-center gap-1" data-arrived="decor">
          {/* Decor has no spoken name, so each piece is one new thing: two are heard as two. */}
          {decor.map((id, i) => (
            <DecorPicture
              // biome-ignore lint/suspicious/noArrayIndexKey: the same decor can be earned twice
              key={`${id}-${i}`}
              art={gameData.decor.find((d) => d.id === id)?.art ?? ''}
              label={t('ui.puzzle.card')}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

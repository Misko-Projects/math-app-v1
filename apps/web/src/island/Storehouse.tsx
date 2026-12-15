// The Storehouse (05 §3): each material the family has as countable piles, never a bare number
// for K. Kindergarten sees ten-frames: one frame per ten, the last one part-filled. From grade 1
// the piles are base-ten: a bundle for every ten, the ones loose, and the numeral beside them.
// The family shares one Storehouse (`foldInventory`), so both children see the same piles, each
// tagged with the avatar badges of the children who made some of it (never a count per child).

import type { GameData, InventoryState, MaterialId } from '@number-island/shared';
import {
  type ItemArt,
  materialArtFor,
  Sheet,
  SheetPager,
  SheetPages,
  useNarrationText,
} from '@number-island/ui';
import { type ReactNode, useEffect, useState } from 'react';
import { type FamilyMember, MakerBadges } from './shared/family';

export type PileMode = 'ten-frames' | 'base-ten';

/** How a count is laid out: full tens and the ones left over. */
export function pileOf(count: number): { tens: number; ones: number } {
  const n = Math.max(0, Math.floor(count));
  return { tens: Math.floor(n / 10), ones: n % 10 };
}

/** The materials the family has, in GameData order, with their counts. */
export function storedMaterials(
  gameData: Pick<GameData, 'materials'>,
  inventory: Pick<InventoryState, 'materials'>,
): { id: MaterialId; name: GameData['materials'][number]['name']; art: string; count: number }[] {
  return gameData.materials
    .map((m) => ({ ...m, count: inventory.materials[m.id] ?? 0 }))
    .filter((m) => m.count > 0);
}

const CELL = 44;

/** One ten-frame (5 × 2) with `filled` of the material in it, filled row by row. */
function TenFrame({ filled, Icon }: { filled: number; Icon: ItemArt }) {
  return (
    <span
      className="grid grid-cols-5 gap-[2px] rounded-[8px] bg-wood-deep p-[3px]"
      data-pile="ten-frame"
      data-filled={filled}
    >
      {Array.from({ length: 10 }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: ten fixed cells
          key={i}
          className="flex items-center justify-center rounded-[4px] bg-paper"
          style={{ width: CELL, height: CELL }}
        >
          {i < filled ? <Icon size={CELL - 4} /> : null}
        </span>
      ))}
    </span>
  );
}

/** A bundle of ten: the material stacked ten high with a band round it. */
function Bundle({ Icon }: { Icon: ItemArt }) {
  return (
    <span
      className="relative flex flex-col-reverse rounded-[8px] bg-sand-deep/60 px-[3px] py-[2px] ring-2 ring-wood-deep"
      data-pile="ten"
    >
      {Array.from({ length: 10 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: ten fixed units
        <span key={i} className="-my-[3px] flex" style={{ width: 22, height: 14 }}>
          <Icon size={22} style={{ marginTop: -4 }} />
        </span>
      ))}
      <span className="absolute inset-x-0 top-1/2 h-[6px] -translate-y-1/2 bg-coral" />
    </span>
  );
}

function Pile({
  count,
  mode,
  Icon,
  zoom = 1,
}: {
  count: number;
  mode: PileMode;
  Icon: ItemArt;
  zoom?: number;
}) {
  const { tens, ones } = pileOf(count);
  // A pile too big for a Storehouse page is drawn smaller, never cut (#36).
  const style = zoom === 1 ? undefined : { zoom };
  if (mode === 'ten-frames') {
    return (
      <span className="flex flex-wrap items-center gap-2" style={style}>
        {Array.from({ length: tens }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: identical full frames
          <TenFrame key={i} filled={10} Icon={Icon} />
        ))}
        {ones > 0 ? <TenFrame filled={ones} Icon={Icon} /> : null}
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-end gap-2" style={style}>
      {Array.from({ length: tens }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: identical bundles
        <Bundle key={i} Icon={Icon} />
      ))}
      <span className="grid grid-cols-5 gap-[2px]" data-pile="ones" data-count={ones}>
        {Array.from({ length: ones }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: identical loose units
          <Icon key={i} size={CELL} />
        ))}
      </span>
    </span>
  );
}

type Stored = ReturnType<typeof storedMaterials>[number];
type Box = [width: number, height: number];

/** The height of `boxes` laid in rows `width` wide with `gap` between them, as flex-wrap does. */
export function wrappedHeight(boxes: readonly Box[], width: number, gap: number): number {
  let total = 0;
  let rowW = -gap;
  let rowH = 0;
  for (const [w, h] of boxes) {
    if (rowW > 0 && rowW + gap + w > width) {
      total += rowH + gap;
      rowW = -gap;
      rowH = 0;
    }
    rowW += gap + w;
    rowH = Math.max(rowH, h);
  }
  return total + rowH;
}

// A pile's parts at full size: a ten-frame, a bundle of ten, the loose ones five to a row.
const FRAME: Box = [5 * CELL + 14, 2 * CELL + 8];
const BUNDLE: Box = [28, 88];
function pileBoxes(count: number, mode: PileMode): Box[] {
  const { tens, ones } = pileOf(count);
  if (mode === 'ten-frames') return Array.from({ length: tens + (ones > 0 ? 1 : 0) }, () => FRAME);
  // The loose ones' grid is five columns wide however few there are.
  const loose: Box = [ones > 0 ? 5 * CELL + 8 : 0, Math.ceil(ones / 5) * (CELL + 2)];
  return [...Array.from({ length: tens }, () => BUNDLE), loose];
}
/** Beside a pile: the padding, the picture with its badges (86 tall) and the base-ten numeral. */
const rowSides = (mode: PileMode) => 32 + 56 + 16 + (mode === 'base-ten' ? 16 + 88 : 0);
const ZOOMS = [1, 0.8, 0.65, 0.5, 0.4, 0.32, 0.25] as const;

/**
 * The Storehouse's pages for a sheet whose content box is `box` (#36: it never scrolls). Each
 * pile is drawn at the largest size at which it fits a page; then the piles fill pages in order.
 */
export function storehousePages(
  stored: readonly Stored[],
  mode: PileMode,
  [width, height]: Box,
): { m: Stored; zoom: number }[][] {
  const pileW = width - rowSides(mode);
  const rows = stored.map((m) => {
    const boxes = pileBoxes(m.count, mode);
    const tall = (z: number) => Math.max(86, wrappedHeight(boxes, pileW / z, 8) * z) + 24;
    const zoom: number = ZOOMS.find((z) => tall(z) <= height) ?? 0.25;
    const wide = Math.min(pileW, boxes.reduce((sum, [w]) => sum + w + 8, -8) * zoom);
    return { m, zoom, box: [rowSides(mode) + wide, tall(zoom)] as Box };
  });
  const pages: (typeof rows)[] = [];
  for (const row of rows) {
    const page = pages.at(-1);
    if (
      page &&
      wrappedHeight(
        [...page, row].map((r) => r.box),
        width,
        16,
      ) <= height
    )
      page.push(row);
    else pages.push([row]);
  }
  return pages.map((page) => page.map(({ m, zoom }) => ({ m, zoom })));
}

/** The content box of a centred Sheet in this window: less the card's padding, border, header. */
function useSheetBox(mode: PileMode): Box {
  const measure = (): Box => [
    Math.min(920, window.innerWidth - 32) - 70 - 8,
    window.innerHeight - 32 - 62 - ((mode === 'ten-frames' ? 88 : 72) + 16) - 12,
  ];
  const [box, setBox] = useState(measure);
  useEffect(() => {
    const update = () => setBox(measure());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  });
  return box;
}

interface StorehouseProps {
  gameData: Pick<GameData, 'materials'>;
  inventory: Pick<InventoryState, 'materials'>;
  mode: PileMode;
  /** The children who made some of each material: their badges tag the pile (05 §3). */
  makers?: Record<MaterialId, FamilyMember[]>;
  /** Shown when the family has nothing yet. */
  empty: ReactNode;
}

function PileRow(props: { m: Stored; mode: PileMode; madeBy: FamilyMember[]; zoom: number }) {
  const { m, mode, madeBy, zoom } = props;
  const text = useNarrationText();
  const Icon = materialArtFor(m.art);
  if (!Icon) throw new Error(`Storehouse: no art for ${m.art}`);
  const name = text(m.name);
  const who = madeBy.map((c) => c.profile.name).join(', ');
  return (
    <li
      className="flex items-center gap-4 rounded-[20px] bg-paper px-4 py-3 ring-4 ring-sand-deep"
      data-material={m.id}
      data-count={m.count}
      // The picture says how many; the name and the count are the words for it.
      role="img"
      aria-label={who ? `${name}: ${m.count} (${who})` : `${name}: ${m.count}`}
    >
      {/* Under the material's picture, so a pile is no wider for its badges. */}
      <span className="flex flex-col items-center gap-[2px]">
        <Icon size={56} />
        <MakerBadges members={madeBy} />
      </span>
      <Pile count={m.count} mode={mode} Icon={Icon} zoom={zoom} />
      {mode === 'base-ten' ? (
        <span className="font-display text-[2.25rem] font-bold leading-none text-ink">
          {m.count}
        </span>
      ) : null}
    </li>
  );
}

const PILES = 'flex flex-wrap content-start gap-4';

export function Storehouse({ gameData, inventory, mode, makers = {}, empty }: StorehouseProps) {
  const stored = storedMaterials(gameData, inventory);
  if (stored.length === 0) return <>{empty}</>;
  return (
    <ul className={PILES} data-testid="storehouse-piles">
      {stored.map((m) => (
        <PileRow key={m.id} m={m} mode={mode} madeBy={makers[m.id] ?? []} zoom={1} />
      ))}
    </ul>
  );
}

/**
 * The Storehouse in its sheet (#36): paged like the Build sheet, with the same pager and one
 * size for every page, so it never overflows or scrolls.
 */
export default function StorehouseSheet({
  open,
  onClose,
  ...props
}: StorehouseProps & { open: boolean; onClose: () => void }) {
  const box = useSheetBox(props.mode);
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (open) setPage(0);
  }, [open]);
  const stored = storedMaterials(props.gameData, props.inventory);
  const plan = storehousePages(stored, props.mode, box);
  const at = Math.min(page, Math.max(0, plan.length - 1));
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="game.building.storehouse"
      placement="center"
      header={<SheetPager at={at} pages={plan.length} onPage={setPage} testId="storehouse" />}
    >
      {stored.length === 0 ? (
        props.empty
      ) : (
        <SheetPages
          at={at}
          measureKey={`${props.mode} ${plan
            .map((rows) =>
              rows.map(
                ({ m, zoom }) => `${m.id}:${m.count}:${zoom}:${props.makers?.[m.id]?.length}`,
              ),
            )
            .join('/')}`}
          pages={plan.map((rows, p) => (
            <ul
              key={rows[0]?.m.id ?? p}
              className={PILES}
              {...(p === at ? { 'data-testid': 'storehouse-piles', 'data-page': at } : {})}
            >
              {rows.map(({ m, zoom }) => (
                <PileRow
                  key={m.id}
                  m={m}
                  mode={props.mode}
                  madeBy={props.makers?.[m.id] ?? []}
                  zoom={zoom}
                />
              ))}
            </ul>
          ))}
        />
      )}
    </Sheet>
  );
}

// The build sheet (05 §6, 06 §2 "Build"; #22 part 2): recipe cards with countable costs. Each
// card is a building the family may buy, or the next level of one that stands. A recipe line is
// a picture of what it needs: every unit the family already has is drawn in full, every unit
// still missing as a faint outline, so the child counts what is left (05 §6 "reading a recipe is
// itself light math"). Kindergarten sees ten-frames, one per ten; from grade 1 the units stand in
// bundles of ten with the ones loose and the numeral beside them (05 §3).
//
// A unit still missing is a dashed place with a faint picture in it; a level not reached yet is an
// empty star with a whole outline, on the building's own strip (#284): the two never look alike.
//
// The sheet pages (two cards a page) and never scrolls. A card that can be bought says why too
// (#284): a tick, and that what it asks for is there, or that it asks for nothing (in the recipe's
// place, else blank). A card that cannot be bought says why:
// what is short, or the picture of what unlocks it. A building without a place (#357) shows and says
// what makes the island bigger next, when nothing fits until then or its room is needed for others
// (#417), or shows the ground it needs, when no spot that large is left. A card that is short of
// things sends the child to a friend only when a request on the island makes one of them
// (`helpFor.ts`), and closing the sheet tells the island which card that was. Nothing here writes:
// the island does.

import type {
  BuildingId,
  GameData,
  NarrationKey,
  PhrasePart,
  PlannedRequest,
} from '@number-island/shared';
import {
  BigButton,
  BuildingArtView,
  buildingArtFor,
  IconButton,
  type ItemArt,
  icons,
  materialArtFor,
  ReplayButton,
  Sheet,
  SheetPager,
  SheetPages,
  useNarrationText,
  useSpeech,
  useUiPreferences,
} from '@number-island/ui';
import { type ReactNode, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { useIsland } from '@/data/hooks';
import { InkFit } from '../book/InkFit';
import { MoveIcon } from '../move/MoveIcon';
import { useWays } from '../move/survey';
import type { PileMode } from '../Storehouse';
import { FootprintIcon, HammerIcon, StoneChip } from './BuildIcons';
import { cardInQuestion, helpersFor } from './helpFor';
import { type BuildCard, buildingName, type RecipeNeed, type RuleHint } from './rules';

export const CARDS_PER_PAGE = 2;

/**
 * A building whose place is the question (#357) has its reason in writing too where names show:
 * its pictures say what is needed, not why.
 */
const writesWhy = (card: BuildCard) => waitsForLand(card) || card.noRoom === 'blocked';

/** It has a place once the island has grown: its card shows and says what makes it grow (#417). */
const waitsForLand = (card: BuildCard) => card.noRoom === 'later' || card.noRoom === 'held';

/**
 * The sheet's pages, in card order: two cards a page, except that with names shown (grade 1 up) a
 * card with three or more recipe lines has a page to itself. A half-width card's action (Build,
 * Make it bigger, a lock, the speaker) sits under its recipe, at the same place in every card
 * (#36); under three lines it would make the tallest page, and so the sheet, scroll at 960 × 600.
 * Alone, the card has the sheet's width, so its action sits beside the recipe and nothing grows.
 * A card with its reason in writing (`writesWhy`) needs that room too.
 */
export function pagesOf(cards: readonly BuildCard[], textLabels: boolean): BuildCard[][] {
  const alone = (c: BuildCard) => textLabels && (c.needs.length >= 3 || writesWhy(c));
  const pages: BuildCard[][] = [];
  let open: BuildCard[] = [];
  for (const card of cards) {
    if (alone(card)) {
      if (open.length > 0) pages.push(open);
      pages.push([card]);
      open = [];
      continue;
    }
    open.push(card);
    if (open.length === CARDS_PER_PAGE) {
      pages.push(open);
      open = [];
    }
  }
  if (open.length > 0) pages.push(open);
  return pages;
}
/** The side of a card's building picture, which is also a button (06 §4: at least 64 px). */
const ART_BOX = 96;

type ArtId = Parameters<typeof BuildingArtView>[0]['id'];

/** A building's art id, when the kit draws it. */
export function artIdOf(art: string): ArtId | null {
  return buildingArtFor(art) ? (art.replace(/^building\//, '') as ArtId) : null;
}

function LockIcon({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      {/* Felt (slice 9): a navy felt shackle, a mustard felt body over its own same-hue edge with
          a running stitch, a plain navy keyhole. */}
      <path
        d="M15 22v-7a9 9 0 0 1 18 0v7"
        fill="none"
        stroke="var(--color-sea-dark)"
        strokeWidth={5}
      />
      <rect
        x={9}
        y={21}
        width={30}
        height={22}
        rx={6}
        fill="#e2a62a"
        stroke="#a07316"
        strokeWidth={4}
        paintOrder="stroke"
      />
      <rect
        x={12.5}
        y={24.5}
        width={23}
        height={15}
        rx={3.5}
        fill="none"
        stroke="#fbf6ea"
        strokeWidth={1.3}
        strokeDasharray="2.4 2"
      />
      <circle cx={24} cy={32} r={4} fill="var(--color-sea-dark)" />
    </svg>
  );
}

/**
 * The level a card buys, on a strip of the building's own sand (#284): a star per level, whole up
 * to it and an empty star after it. An empty star is a whole outline with nothing in it, never a
 * faint picture in a dashed place: that is a thing the recipe still misses.
 */
function Level({ level }: { level: number }) {
  return (
    <span
      className="flex gap-1 rounded-[12px] bg-sand/60 px-2 py-1"
      role="img"
      aria-label={`${level} / 3`}
      data-levels={level}
    >
      {[1, 2, 3].map((l) =>
        l <= level ? (
          <icons.StarIcon key={l} width={24} height={24} />
        ) : (
          <svg key={l} viewBox="0 -1.64 48 48" width={24} height={24} aria-hidden="true">
            <path
              d="m24 6 5.3 11 12 1.6-8.8 8.3 2.2 11.9L24 33.1l-10.7 5.7 2.2-11.9-8.8-8.3 12-1.6L24 6Z"
              fill="none"
              stroke="var(--color-sunshine-deep)"
              strokeWidth={4}
              strokeLinejoin="round"
              data-level-empty=""
            />
          </svg>
        ),
      )}
    </span>
  );
}

/** One unit of a recipe: in the Storehouse (drawn in full) or still missing (a faint outline). */
function Unit({ Icon, have, size }: { Icon: ItemArt; have: boolean; size: number }) {
  return (
    <span
      className="flex items-center justify-center rounded-[4px]"
      style={{
        width: size,
        height: size,
        ...(have ? {} : { outline: '2px dashed rgb(58 45 41 / 0.5)', outlineOffset: -2 }),
      }}
      data-unit={have ? 'have' : 'missing'}
    >
      <Icon size={size - 4} style={have ? undefined : { opacity: 0.25 }} />
    </span>
  );
}

function TenFrames({ need, Icon, cell }: { need: RecipeNeed; Icon: ItemArt; cell: number }) {
  const frames = Math.ceil(need.need / 10);
  // Wrapped rows of one line's frames stand 4 px apart, closer than two lines (8 px): they read as
  // one amount, and the Festival Stage's last level (three lines of five frames, two rows each on a
  // kindergarten card) still fits 960 × 600 (#36).
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {Array.from({ length: frames }, (_, f) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: frames in order
          key={f}
          className="grid grid-cols-5 gap-[2px] rounded-[6px] bg-wood-deep p-[3px]"
          data-pile="ten-frame"
        >
          {Array.from({ length: 10 }, (_, c) => {
            const i = f * 10 + c;
            return (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: ten fixed cells
                key={c}
                className="flex items-center justify-center rounded-[3px] bg-paper"
                style={{ width: cell, height: cell }}
              >
                {i < need.need ? <Unit Icon={Icon} have={i < need.have} size={cell} /> : null}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}

function BaseTen({ need, Icon }: { need: RecipeNeed; Icon: ItemArt }) {
  const tens = Math.floor(need.need / 10);
  const ones = need.need % 10;
  return (
    <span className="flex items-center gap-2">
      {Array.from({ length: tens }, (_, t) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: bundles in order
          key={t}
          className="flex flex-col-reverse gap-px rounded-[6px] bg-sand-deep/60 p-[2px] ring-2 ring-wood-deep"
          data-pile="ten"
        >
          {Array.from({ length: 10 }, (_, u) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: ten fixed units
            <span key={u} className="flex h-[7px] items-center overflow-hidden">
              <Unit Icon={Icon} have={t * 10 + u < need.have} size={20} />
            </span>
          ))}
        </span>
      ))}
      {ones > 0 ? (
        // One row while the line has room; wrapped only where it has not.
        <span className="flex flex-wrap gap-[2px]" data-pile="ones">
          {Array.from({ length: ones }, (_, u) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: loose units in order
            <Unit key={u} Icon={Icon} have={tens * 10 + u < need.have} size={26} />
          ))}
        </span>
      ) : null}
    </span>
  );
}

function RecipeLine({
  need,
  gameData,
  mode,
  cell,
}: {
  need: RecipeNeed;
  gameData: Pick<GameData, 'materials'>;
  mode: PileMode;
  cell: number;
}) {
  const text = useNarrationText();
  const material = gameData.materials.find((m) => m.id === need.materialId);
  const Icon = material ? materialArtFor(material.art) : undefined;
  if (!material || !Icon) throw new Error(`BuildSheet: no art for material ${need.materialId}`);
  // A line of the card's grid (`RECIPE_GRID`): picture, drawing, numeral, tick, each in its own
  // column and on the line's centre line.
  return (
    <li
      className="col-span-full grid grid-cols-subgrid items-center"
      role="img"
      aria-label={`${text(material.name)}: ${need.have} / ${need.need}`}
      data-material={need.materialId}
      data-need={need.need}
      data-missing={need.missing}
    >
      <Icon size={40} />
      {mode === 'ten-frames' ? (
        <TenFrames need={need} Icon={Icon} cell={cell} />
      ) : (
        <BaseTen need={need} Icon={Icon} />
      )}
      {mode === 'base-ten' ? (
        <span className="justify-self-end font-display text-[2rem] font-bold leading-none text-ink">
          {need.need}
        </span>
      ) : (
        <span />
      )}
      {need.missing === 0 ? <icons.CheckIcon width={28} height={28} /> : <span />}
    </li>
  );
}

/** Every recipe line of a card on one grid: picture | drawing | numeral | tick (#36). A line is
 * at least 44 px tall, so the numerals of two short lines never touch. */
const RECIPE_GRID =
  'grid grid-cols-[40px_minmax(0,1fr)_auto_28px] auto-rows-[minmax(44px,auto)] items-center gap-x-2 gap-y-2';

const HINT_LINE: Record<RuleHint['kind'], NarrationKey> = {
  building: 'ui.build.locked.building',
  road: 'ui.build.locked.road',
  residents: 'ui.build.locked.residents',
  practice: 'ui.build.locked.practice',
};

function Hint({ hint, gameData }: { hint: RuleHint; gameData: Pick<GameData, 'buildings'> }) {
  if (hint.kind === 'building') {
    const def = gameData.buildings.find((b) => b.id === hint.buildingId);
    const id = def ? artIdOf(def.art) : null;
    return id ? (
      <BuildingArtView id={id} stage={hint.level} style={{ width: 64, height: 64 }} />
    ) : null;
  }
  if (hint.kind === 'road') return <StoneChip n={hint.length} />;
  return <icons.StarIcon width={56} height={56} />;
}

/** What the picture of a step says, and which one it is: the stone's number, the building's name. */
function stepPhrases(step: RuleHint): PhrasePart[] {
  const line = { id: HINT_LINE[step.kind] };
  if (step.kind === 'road') return [line, { number: step.length }];
  if (step.kind === 'building') return [line, { id: buildingName(step.buildingId) }];
  return [line];
}

/** Why a building has no place now. Not settled (`unknown`) says no more than "not now". */
const NO_ROOM_LINE: Record<NonNullable<BuildCard['noRoom']>, NarrationKey> = {
  later: 'ui.build.later',
  unknown: 'ui.build.noroom',
  held: 'ui.build.held',
  blocked: 'ui.build.blocked',
};

function Card({
  card,
  growth,
  gameData,
  mode,
  onBuy,
  highlighted = false,
  alone,
  helped,
  onAsk,
  onMove,
  several,
}: {
  card: BuildCard;
  /** What makes the island bigger next. */
  growth: RuleHint | null;
  gameData: Pick<GameData, 'materials' | 'buildings'>;
  mode: PileMode;
  onBuy: (card: BuildCard) => void;
  /** The card has its page to itself (the sheet's width): its action stands beside the recipe. */
  alone: boolean;
  /** A request on the island makes something this card is short of. */
  helped: boolean;
  /** The child asked about this card: its picture or its speaker. */
  onAsk: (card: BuildCard) => void;
  /** It has no place, and moving buildings gives it one (#358): null when that is not so. */
  onMove: (() => void) | null;
  /** It takes moving several at once (#359). */
  several: boolean;
  /** The first run points here: a sunshine ring around the card's build key (still under reduced motion). */
  highlighted?: boolean;
}) {
  const text = useNarrationText();
  const { say } = useSpeech();
  const { audio } = useAppServices();
  const { textLabels } = useUiPreferences();
  /** One line of several parts, said now, as a request's speaker does. */
  const sayNow = (parts: PhrasePart[]) => {
    audio.cancelSpeech();
    void audio.sayPhrases(parts).catch(() => {});
  };
  const { building } = card;
  const id = artIdOf(building.art);
  const name = buildingName(building.id);
  const cell = card.needs.every((n) => n.need <= 10) ? 28 : 16;
  // A card alone on its page (names shown, three or more lines or a written reason) has the
  // sheet's width: its picture, name and action stand in a column beside the recipe, so four
  // recipe lines still fit 960 × 600 (#36).
  const side = textLabels && alone;
  const hint = card.hints[0];
  // What makes the island bigger next, on a card that waits for that (#417).
  const step = waitsForLand(card) ? growth : null;
  // Ready with nothing to pay (#284): the reason stands in the recipe's place, else blank.
  const free = card.state === 'ready' && card.needs.length === 0;
  const why: NarrationKey | null =
    card.state === 'ready'
      ? free
        ? 'ui.build.ready.free'
        : 'ui.build.ready'
      : card.state === 'short'
        ? helped
          ? 'ui.build.short'
          : 'ui.build.short.wait'
        : card.noRoom
          ? onMove
            ? several
              ? 'ui.build.blocked.all'
              : 'ui.build.blocked.move'
            : card.noRoom === 'later' && !step
              ? 'ui.build.noroom'
              : NO_ROOM_LINE[card.noRoom]
          : hint
            ? HINT_LINE[hint.kind]
            : null;
  // The card's action: Build / Make it bigger, or why not yet (what unlocks it, and the speaker
  // that says why).
  const key =
    card.state === 'ready' ? (
      <BigButton
        label={card.instanceId === null ? 'ui.build.build' : 'ui.build.upgrade'}
        icon={<HammerIcon size={40} />}
        tone="leaf"
        onPress={() => onBuy(card)}
      />
    ) : null;
  const buy =
    key && highlighted ? (
      <span
        className="motion-loop inline-flex rounded-full ring-4 ring-sunshine ring-offset-4 ring-offset-paper"
        style={{ animation: 'var(--animate-pulse-soft)' }}
        data-testid="build-pointed"
      >
        {key}
      </span>
    ) : (
      key
    );
  const unlocks =
    card.state === 'locked' ? (
      <>
        <LockIcon />
        {card.hints.map((h) => (
          <Hint key={JSON.stringify(h)} hint={h} gameData={gameData} />
        ))}
      </>
    ) : step ? (
      <Hint hint={step} gameData={gameData} />
    ) : onMove ? null : card.noRoom === 'blocked' ? (
      <FootprintIcon footprint={building.footprint} />
    ) : null;
  const makeRoom = onMove ? (
    <IconButton
      label="ui.move.open"
      icon={<MoveIcon />}
      onPress={onMove}
      data={{ 'data-testid': 'move-for' }}
    />
  ) : null;
  const speaker = why ? (
    <ReplayButton
      caption={false}
      onPress={() => {
        onAsk(card);
        if (step) sayNow([{ id: why }, ...stepPhrases(step)]);
        else say(why);
      }}
    />
  ) : null;
  // In writing over the pictures, on the column's width (such a card is alone: `pagesOf`).
  const written = side && why && writesWhy(card);
  const whyNot = (parts: ReactNode) => (
    <span
      className={`flex ${onMove ? 'items-start' : 'items-center'} ${written ? 'flex-wrap gap-x-3 gap-y-3' : onMove ? 'gap-3' : 'gap-2'}`}
      data-testid="card-why"
    >
      {written ? (
        <span
          className="w-full text-balance font-body text-[1.25rem] font-bold leading-tight text-ink"
          data-why=""
        >
          {text(why)}
        </span>
      ) : null}
      {parts}
    </span>
  );
  // The card's action as one group: Build / Make it bigger, or what unlocks it and the speaker
  // that says why. Without names (kindergarten) it stands beside the picture. With names (grade 1
  // up) it is wide, so it stands at the card's bottom right (beside the recipe on a card alone),
  // and the name keeps the row: in both cards of a page at the same place (#36).
  //
  // A card that can be built has its speaker beside the key where names show; kindergarten's row
  // has no room for it, so there the picture says the reason after the name (below).
  const action = buy ? (
    textLabels ? (
      <span className="flex flex-wrap items-center gap-3">
        {speaker}
        {buy}
      </span>
    ) : (
      buy
    )
  ) : unlocks || speaker ? (
    whyNot(
      <>
        {unlocks}
        {speaker}
        {makeRoom}
      </>,
    )
  ) : null;
  const tick = (size: number) =>
    card.state === 'ready' && why ? (
      <span className="flex shrink-0" role="img" aria-label={text(why)} data-testid="card-ready">
        <icons.CheckIcon width={size} height={size} />
      </span>
    ) : null;
  const recipe = free ? (
    // Nothing to gather: one tick for the whole card where the lines and their ticks would be.
    <div className="flex h-full min-h-[112px] items-center justify-center gap-4 rounded-[16px] bg-sand/60 p-3">
      {tick(64)}
      {textLabels ? (
        <span
          className="max-w-[18rem] text-balance font-body text-[1.25rem] font-bold leading-tight text-ink"
          aria-hidden="true"
          data-why=""
        >
          {why ? text(why) : null}
        </span>
      ) : (
        speaker
      )}
    </div>
  ) : (
    <ul className={RECIPE_GRID}>
      {card.needs.map((need) => (
        <RecipeLine key={need.materialId} need={need} gameData={gameData} mode={mode} cell={cell} />
      ))}
    </ul>
  );
  // Without names, a card alone keeps the left card's width on a page of two (half the row, less
  // half its 16 px gap), so each tick stays as near its frames as on every other page.
  const half = !textLabels && alone ? 'max-w-[calc(50%-8px)]' : '';
  // On a narrow card (kindergarten in portrait) the action goes under the picture, at the right,
  // rather than past the card's edge. Kindergarten's lock stands 8 px from the picture (neither
  // is beside another target there), so its group fits beside it. A card with a Move key has two
  // targets, 12 px apart: the stars, which are none, stand 6 px from their neighbours there.
  const nameRow = (
    <div
      className={`flex flex-wrap items-center ${textLabels ? 'gap-3' : onMove ? 'gap-x-1.5 gap-y-3' : 'gap-x-2 gap-y-3'}`}
    >
      <button
        type="button"
        className="flex shrink-0 cursor-pointer items-center justify-center rounded-[16px] bg-sand/60 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
        style={{ width: ART_BOX, height: ART_BOX }}
        aria-label={text(name)}
        onClick={() => {
          onAsk(card);
          if (card.state === 'ready' && why && !textLabels) sayNow([{ id: name }, { id: why }]);
          else say(name);
        }}
      >
        {/* Every building in the same box, whatever its shape: the drawing is cropped to what it
            draws and scaled to fill the box, centred (#36). */}
        {id ? (
          <span style={{ width: ART_BOX - 8, height: ART_BOX - 8 }}>
            <InkFit className="h-full w-full" fitKey={`${id}-${card.level}`}>
              <BuildingArtView
                id={id}
                stage={card.level}
                style={{ width: ART_BOX - 8, height: ART_BOX - 8 }}
              />
            </InkFit>
          </span>
        ) : null}
      </button>
      {textLabels || card.state !== 'locked' ? (
        // Without names the stars keep their width, so what does not fit beside them goes below.
        <div
          className={`flex flex-col items-start gap-2 ${textLabels ? 'min-w-0 flex-1' : 'shrink-0'}`}
        >
          {textLabels ? (
            // The whole name, wrapped to a second line when it is long: never cut short.
            <span
              className="max-w-full text-balance break-words font-body text-[1.5rem] font-bold leading-tight text-ink"
              data-name=""
            >
              {text(name)}
            </span>
          ) : null}
          {/* The level this card buys: one star per level. A locked card keeps the room for
              what unlocks it. */}
          {card.state === 'locked' ? null : (
            <span className="flex items-center gap-2">
              <Level level={card.level} />
              {free ? null : tick(36)}
            </span>
          )}
        </div>
      ) : null}
      {textLabels || !action ? null : <span className="ml-auto">{action}</span>}
    </div>
  );
  return (
    <li
      className={`flex min-w-0 flex-1 ${half} ${side ? 'flex-row gap-4' : 'flex-col gap-3'} rounded-[24px] bg-paper p-3 ring-4 ring-sand-deep`}
      data-card={building.id}
      data-state={card.state}
      data-level={card.level}
    >
      {side ? (
        <>
          <div
            className="flex w-[18rem] shrink-0 flex-col justify-between gap-3"
            data-testid="card-body"
          >
            {nameRow}
            <span className="self-start">{action}</span>
          </div>
          <div className="min-w-0 flex-1 self-center">{recipe}</div>
        </>
      ) : (
        <>
          {nameRow}
          {textLabels && action ? (
            <div className="flex flex-1 flex-col justify-between gap-3" data-testid="card-body">
              <div className="flex-1">{recipe}</div>
              <span className="self-end">{action}</span>
            </div>
          ) : (
            <div className="flex-1">{recipe}</div>
          )}
        </>
      )}
    </li>
  );
}

export default function BuildSheet({
  open,
  onClose,
  cards,
  growth,
  gameData,
  mode,
  onBuy,
  onMove,
  highlight,
  requests,
  recommended,
}: {
  open: boolean;
  /**
   * The child closed the sheet, building nothing: with the short card they had in mind
   * (`cardInQuestion`), or null.
   */
  onClose: (from: BuildCard | null) => void;
  cards: readonly BuildCard[];
  /** What makes the island bigger next: shown on a card that waits for it. */
  growth: RuleHint | null;
  gameData: Pick<GameData, 'materials' | 'buildings'>;
  mode: PileMode;
  /** The child chose a card that can be bought now. */
  onBuy: (card: BuildCard) => void;
  /**
   * The child wants to move a building that stands: any, or what makes room for this one (`all`:
   * several at once).
   */
  onMove: (forBuilding: BuildingId | null, all: boolean) => void;
  /** The building the first run points at (05 §10 step 5): the sheet opens on its page. */
  highlight?: string;
  /** The requests the island offers now, in the planner's order. */
  requests: readonly PlannedRequest[] | null;
  /** The index of the recommended one. */
  recommended: number;
}) {
  const { textLabels } = useUiPreferences();
  const { content } = useAppServices();
  const island = useIsland();
  // The first run has one thing to do here, and nothing stands before the first building.
  const canMove = highlight === undefined && Object.keys(island?.buildings ?? {}).length > 0;
  const plan = pagesOf(cards, textLabels);
  const pointed = Math.max(
    0,
    plan.findIndex((p) => p.some((c) => c.building.id === highlight)),
  );
  const [page, setPage] = useState(pointed);
  /** The building the child last asked about in this opening. */
  const [asked, setAsked] = useState<string | null>(null);
  // Every opening starts on the first page (what can be bought now), or on the pointed card's.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setPage(pointed);
    setAsked(null);
  }
  const pages = Math.max(1, plan.length);
  const at = Math.min(page, pages - 1);
  const blocked = (shown: readonly BuildCard[]) => shown.filter((c) => c.noRoom === 'blocked');
  const wayFor = useWays(
    content.store.gameData,
    island,
    open && canMove && blocked(cards).length > 0,
    blocked(plan[at] ?? []).map((c) => c.building.id),
  );
  const way = (c: BuildCard) => (c.noRoom === 'blocked' ? wayFor(c.building.id) : null);
  // The pager sits in the header row, over the cards, so the cards keep the sheet's whole height.
  // Every page is laid out at once in one cell (`SheetPages`): the sheet keeps the tallest page's
  // size on every page, and the cards of a page share its height.
  return (
    <Sheet
      open={open}
      onClose={() => onClose(cardInQuestion(cards, plan[at] ?? [], asked))}
      label="ui.build.open"
      placement="center"
      lead={
        canMove ? (
          <IconButton
            label="ui.move.open"
            icon={<MoveIcon />}
            onPress={() => onMove(null, false)}
            data={{ 'data-testid': 'move-open' }}
          />
        ) : undefined
      }
      header={<SheetPager at={at} pages={pages} onPage={setPage} testId="build" />}
    >
      {open ? (
        <SheetPages
          at={at}
          measureKey={`${mode} ${textLabels} ${JSON.stringify(growth)} ${cards
            .map(
              (c) =>
                `${c.building.id}:${c.state}:${c.noRoom}:${way(c)}:${c.level}:${c.needs.map((n) => `${n.need}-${n.missing}`)}`,
            )
            .join(' ')}`}
          pages={plan.map((shown, p) => (
            <ul
              key={shown[0]?.building.id ?? p}
              className="flex gap-4"
              {...(p === at
                ? { 'data-testid': 'build-sheet', 'data-page': at, 'data-pages': pages }
                : {})}
            >
              {shown.map((card) => (
                <Card
                  key={card.building.id}
                  card={card}
                  growth={growth}
                  gameData={gameData}
                  mode={mode}
                  onBuy={onBuy}
                  highlighted={card.building.id === highlight}
                  alone={shown.length === 1}
                  helped={helpersFor(card, requests, recommended).length > 0}
                  onAsk={(c) => setAsked(c.building.id)}
                  onMove={way(card) ? () => onMove(card.building.id, way(card) === 'all') : null}
                  several={way(card) === 'all'}
                />
              ))}
            </ul>
          ))}
        />
      ) : null}
    </Sheet>
  );
}

import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Pebbling } from '../art/characters/Pebbling';
import { effectiveFamily, type PebblingSpec } from '../art/characters/pebbling';
import { materialArtFor } from '../art/registry';
import { useNarrationText } from '../preferences/UiProvider';
import { BigButton } from '../primitives/BigButton';
import { ArrowIcon, CrateIcon } from '../primitives/icons';
import { ReplayButton } from '../primitives/presets';
import { SpeechBubble } from '../primitives/SpeechBubble';

/** One friend asking, as the island's request column shows it. */
export interface RequestCardInfo {
  id: string;
  /** The card's accessible name: who asks, what they say, what they want. */
  label: string;
  /** The friend who asks, drawn as on the island; null draws no one. */
  resident: PebblingSpec | null;
  /** Material art ids, one per thing the request makes ("how many" is how many pictures). */
  pictures: string[];
}

export interface RequestColumnProps {
  /** The requests in the planner's order (the first is recommended); null while none is offered. */
  requests: readonly RequestCardInfo[] | null;
  onPick: (id: string) => void;
  onHear: (id: string) => void;
  /** A picture's size in px: at least 22 (a counted thing, 06 §4); see `requestPicture`. */
  picture?: number;
}

/** Px between cards, and between the cards and the button that shows the others (06 §4). */
const GAP = 12;
/** The parent gate's corner button beside the column's foot, in px (it is 64 in every mode). */
const GATE = 64;
/**
 * A single friend's drawing width on a card, in px (about 73 tall): small enough that two cards
 * stand whole in the column at 960 × 600 and three at 1280 × 800.
 */
const RESIDENT = 80;
/** The least a counted picture is drawn at, in px (06 §4). */
export const REQUEST_PICTURE_MIN = 22;

/** A request's pictures for a screen `height` px tall: 22 px at 600, 26 at 800, at most 32. */
export const requestPicture = (height: number) =>
  Math.round(Math.min(32, Math.max(REQUEST_PICTURE_MIN, height * 0.033)));
/**
 * A Ten Turtle family on a card, in px: each turtle at least 22 px across (it is 18 at 112), so
 * every one of them can be seen; how many the family is stands on its tag.
 */
const FAMILY = 140;

/** A Ten Turtle family (Ten Turtles, and a friend for the ones): its number is its name. */
export function familyNumber(resident: PebblingSpec | null): number | null {
  if (!resident || resident.number === null) return null;
  return effectiveFamily(resident) === 'tens' && resident.number >= 10 ? resident.number : null;
}

/**
 * The island's request column (05 §2, 06 §4): a card for each friend asking, the recommended one
 * first, as many whole cards as the column holds. The others wait behind a button that says how
 * many ("1 more") and turns to them; it never scrolls. With no request it says so in a line.
 *
 * A card is one button (pick the request) with its speaker in the free corner: the bubble shows
 * what the request makes, one picture each, at least 22 px and 12 px apart; under it the friend
 * who asks. A Ten Turtle family wears its number on a plain tag.
 */
export function RequestColumn({
  requests,
  onPick,
  onHear,
  picture = REQUEST_PICTURE_MIN,
}: RequestColumnProps) {
  const sizes = { picture: Math.max(REQUEST_PICTURE_MIN, picture), resident: RESIDENT };
  const text = useNarrationText();
  const list = useRef<HTMLUListElement>(null);
  const all = requests ?? [];
  const [fits, setFits] = useState(all.length);
  const [first, setFirst] = useState(0);
  const ids = all.map((r) => r.id).join(' ');
  // A new plan: all of it shown again, from the recommended one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `ids` is the plan
  useLayoutEffect(() => {
    setFits(all.length);
    setFirst(0);
  }, [ids]);
  const shown = Math.max(1, Math.min(fits, all.length));
  const waiting = all.length - shown;
  // As many whole cards as the list's height holds (at least one): one fewer while the last
  // reaches past it, one more while another as tall as the tallest would still fit.
  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again when the shown cards change
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const measure = () => {
      const cards = Array.from(el.children) as HTMLElement[];
      if (cards.length === 0) return;
      const room = el.clientHeight;
      if (room === 0) return;
      const used = cards.reduce((sum, c) => sum + c.offsetHeight, 0) + GAP * (cards.length - 1);
      const tallest = Math.max(...cards.map((c) => c.offsetHeight));
      if (used > room + 0.5 && cards.length > 1) setFits(cards.length - 1);
      else if (cards.length < all.length && used + GAP + tallest <= room) setFits(cards.length + 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [shown, first, ids]);

  if (all.length === 0)
    return (
      <div className="flex min-h-0 flex-1 flex-col" data-testid="requests-none">
        <SpeechBubble say="ui.island.none" tail="none" showText />
      </div>
    );
  const order = Array.from({ length: shown }, (_, i) => (first + i) % all.length);
  return (
    <div className="flex min-h-0 flex-1 flex-col" style={{ gap: GAP }}>
      <ul
        ref={list}
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
        style={{ gap: GAP }}
        aria-label={text('ui.island.requests')}
        data-testid="requests"
        data-shown={shown}
        data-waiting={waiting}
      >
        {order.map((i) => {
          const request = all[i] as RequestCardInfo;
          return (
            <RequestCard
              key={request.id}
              request={request}
              recommended={i === 0}
              sizes={sizes}
              onPick={() => onPick(request.id)}
              onHear={() => onHear(request.id)}
            />
          );
        })}
      </ul>
      {/* The foot: the button that shows the others, clear of the parent gate in the corner. */}
      <div
        className="flex shrink-0 items-end"
        style={{ minHeight: GATE, paddingRight: GATE + GAP }}
      >
        {waiting > 0 ? (
          <span className="flex" data-testid="requests-more" data-waiting={waiting}>
            <BigButton
              label="ui.island.more"
              labelVars={{ n: waiting }}
              icon={<ArrowIcon />}
              tone="cloud"
              showLabel
              speak="always"
              onPress={() => setFirst((f) => (f + shown) % all.length)}
            />
          </span>
        ) : null}
      </div>
    </div>
  );
}

function Picture({ art, size }: { art: string; size: number }) {
  const Icon = materialArtFor(art);
  return (
    <span
      className="flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      data-picture={art}
    >
      {Icon ? <Icon size={size} /> : null}
    </span>
  );
}

function RequestCard({
  request,
  recommended,
  sizes,
  onPick,
  onHear,
}: {
  request: RequestCardInfo;
  recommended: boolean;
  sizes: { picture: number; resident: number };
  onPick: () => void;
  onHear: () => void;
}) {
  const family = familyNumber(request.resident);
  const pictures: ReactNode =
    request.pictures.length > 0 ? (
      request.pictures.map((art, n) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the same material is made many times
        <Picture key={n} art={art} size={sizes.picture} />
      ))
    ) : (
      <CrateIcon width={48} height={48} />
    );
  return (
    <li className="pointer-events-auto relative shrink-0">
      <button
        type="button"
        className="flex w-full cursor-pointer items-stretch rounded-[28px] focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
        style={{ gap: GAP }}
        aria-label={request.label}
        data-request={request.id}
        data-recommended={recommended ? 'true' : undefined}
        data-family={family ?? undefined}
        onClick={onPick}
      >
        <span className="flex min-w-0 flex-1 flex-col items-stretch gap-2">
          <SpeechBubble recommended={recommended} tail="bottom-left">
            <span
              className="flex flex-wrap items-center justify-center"
              style={{ gap: GAP, minHeight: sizes.picture }}
            >
              {pictures}
            </span>
          </SpeechBubble>
          {/* The friend who asks; a Ten Turtle family with its number on a plain tag. */}
          <span className="flex items-end gap-2">
            {request.resident ? (
              <Pebbling
                {...request.resident}
                pose={recommended ? 'wave' : 'idle'}
                size={family === null ? sizes.resident : FAMILY}
              />
            ) : null}
            {family !== null ? (
              <span
                className="rounded-[12px] bg-paper px-2 font-display text-[2rem] leading-[1.2] font-bold text-ink"
                data-family-tag={family}
              >
                {family}
              </span>
            ) : null}
          </span>
        </span>
        {/* The speaker's place, at the card's right beside the bubble and the friend: the speaker
            stands in it, so it never lies over the bubble or the friend. */}
        <span
          aria-hidden="true"
          className="shrink-0 self-end"
          data-speaker-place=""
          style={{ width: 'var(--target-icon)', height: 'var(--target-icon)' }}
        />
      </button>
      <span className="absolute right-0 bottom-0">
        <ReplayButton caption={false} onPress={onHear} />
      </span>
    </li>
  );
}

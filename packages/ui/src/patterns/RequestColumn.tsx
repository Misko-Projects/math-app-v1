import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { PlaceTag, placeEmblemId } from '../art/buildings/placeTag';
import { Pebbling } from '../art/characters/Pebbling';
import { effectiveFamily, type PebblingSpec } from '../art/characters/pebbling';
import { inkBox } from '../art/core/inkBox';
import { decorArtFor, materialArtFor } from '../art/registry';
import { useNarrationText, useUiPreferences } from '../preferences/UiProvider';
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
  /**
   * Art ids, one per thing the request makes ("how many" is how many pictures): materials, or
   * for a request that pays only decor (the Puzzle Tower) the piece of decor it pays.
   */
  pictures: string[];
  /**
   * Where the request is played (#34): that workshop's building art id and level, drawn small on
   * a felt disc beside the friend. A request a workshop does not play is played on the Practice
   * Pier and still makes that workshop's material, so the place is what tells the child.
   * `name` is the place's narration key: its caption under the disc when captions show (the
   * card's own name already says it).
   */
  place?: { art: string; stage: 1 | 2 | 3; name?: string } | null;
  /**
   * What the request has the child do (#363): its picture, on the place's tag before the place,
   * and its narration key, the caption over the place's when captions show (the card's own name
   * already says it). A request whose activity is not known yet has none.
   */
  activity?: { picture: ReactNode; name: string } | null;
}

export interface RequestColumnProps {
  /** The requests in the planner's order; null while none is offered. */
  requests: readonly RequestCardInfo[] | null;
  /**
   * The index of the recommended request, which pulses (default the first). The island passes
   * the first one not bound to the optional Puzzle Tower; the order is the planner's either way.
   */
  recommended?: number;
  onPick: (id: string) => void;
  onHear: (id: string) => void;
  /** The screen's height in px: the cards' pictures and friends are sized for it. */
  screenHeight?: number;
  /**
   * Says the "more" button's label when it is pressed, from recorded clips (the number, then
   * "more"); without it the button speaks its label. Either only when speakOnTap is on (off by
   * default, owner's decision of 2026-12-04): the press pages the cards, so it is no tap to hear.
   */
  sayMore?: (waiting: number) => void;
  /**
   * Shown above the cards, never paged (the weekly event's sign, #25): the cards fill the room
   * left under it, and "more" reaches the rest.
   */
  lead?: ReactNode;
}

/** Px between cards, and between the cards and the button that shows the others (06 §4). */
const GAP = 12;
/**
 * More room over the recommended card when a card with a place's caption stands above it: the
 * caption stays 6 px clear of the glow's ring (`.ni-card + .ni-card` in primitives.css). Without a
 * caption (kindergarten, or no place) the 12 px gap is room enough.
 */
const GLOW_ROOM = 5;
/** The parent gate's corner button beside the column's foot, in px (it is 64 in every mode). */
const GATE = 64;
/** The least a counted picture is drawn at, in px (06 §4). */
export const REQUEST_PICTURE_MIN = 22;

/**
 * The material pictures leave part of their box empty (a jar draws about 0.77 of it on its longer
 * side, a plank about 0.95): drawn at this many times their cell, a picture's longer side is
 * about its cell, and a wide one reaches only a little past it, so the gaps are set to keep
 * every drawn picture at least 8 px from the next.
 */
export const PICTURE_ART_SCALE = 1.15;

/** A closer set card's pictures: the 960 × 600 tablet's, seven of them in one row of any column. */
const DENSE_PICTURES = { picture: 28, gap: 11 };
/**
 * A card of more pictures than that takes two rows, and one of a lone piece of decor is as tall:
 * with two captions they are taller than they were with one. Set tight (`.ni-card[data-tight]`)
 * they are not: kindergarten's 25 px for many pictures, their rows 8 px apart, and 52 px for the
 * piece. Every other card stays as the closer setting has it, no taller than it was: whatever
 * cards ask together, none loses its place to a caption.
 */
const TIGHT_PICTURES = { ...DENSE_PICTURES, oneRow: 7, rowGap: 8, piece: 52 };

/** How close a captioned column's cards are set, the loosest first. */
type Setting = 'roomy' | 'dense' | 'tight';
/**
 * The materials that need another scale than `PICTURE_ART_SCALE` in a closer set card's smaller
 * cells. A coin and a fruit leave the most of their box empty and would be drawn under 22 px;
 * produce fills its box, and its two rows would come within 8 px. `TwoRowsSetTight` measures all.
 */
const CLOSE_ART_SCALE: Record<string, { [at in Setting]?: number }> = {
  'material/coin': { dense: 1.35, tight: 1.35 },
  'material/fruit': { tight: 1.25 },
  'material/produce': { tight: 1 },
};

/**
 * A request's picture cells, the gaps between them and the friend's size for a screen `height`
 * px tall, measured so that the cards stand whole in the column: on the 960 × 600 tablet two
 * cards and "more" (from grade 1 seven 28 px pictures in a row, 11 px apart; a kindergarten card
 * four 32 px pictures in a row, or two rows of 25 px for more), at 1280 × 800 all three, 32 px
 * (28 px where the cards are set closer).
 * The drawn pictures (not their cells) are at least 22 px and 8 px apart.
 */
export function requestSizes(height: number, kindergarten: boolean) {
  const large = height >= 700;
  return {
    picture: large ? 32 : kindergarten ? 32 : 28,
    /** A card with more pictures than `oneRow` draws them in two rows of this size. */
    many: 25,
    oneRow: !large && kindergarten ? 4 : Number.POSITIVE_INFINITY,
    gap: large ? 12 : kindergarten ? 12 : 11,
    resident: large ? 96 : 88,
    /**
     * On a small screen captioned cards are always set closer (`.ni-card[data-dense]`): two show
     * at 960 × 600 (one without it, #363). On a larger one the column measures whether it helps.
     */
    dense: !kindergarten && !large,
  };
}
/**
 * A Ten Turtle family on a card, in px: each turtle at least 22 px across (it is 18 at 112), so
 * every one of them can be seen; how many the family is stands on its tag.
 */
const FAMILY = 140;

/** A request that pays one piece of decor and no material (a Puzzle Tower request). */
const isLonePiece = ({ pictures }: RequestCardInfo) =>
  pictures.length === 1 && pictures[0]?.startsWith('decor/') === true;

/** A box's height with its fraction of a px, whatever transform stands over it. */
const exactHeight = (el: Element) => Number.parseFloat(getComputedStyle(el).height);

/** A Ten Turtle family (Ten Turtles, and a friend for the ones): its number is its name. */
export function familyNumber(resident: PebblingSpec | null): number | null {
  if (!resident || resident.number === null) return null;
  return effectiveFamily(resident) === 'tens' && resident.number >= 10 ? resident.number : null;
}

/**
 * The island's request column (05 §2, 06 §4): a card for each friend asking, in the planner's
 * order (the recommended one pulses), as many whole cards as the column holds. The others wait behind a button that says how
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
  screenHeight = 800,
  sayMore,
  recommended: pulse = 0,
  lead,
}: RequestColumnProps) {
  const { ageMode, speakOnTap, textLabels } = useUiPreferences();
  const roomy = requestSizes(screenHeight, ageMode === 'k');
  const text = useNarrationText();
  const list = useRef<HTMLUListElement>(null);
  const ghosts = useRef<HTMLDivElement>(null);
  const all = requests ?? [];
  // Captions make a card taller; set closer, one more of them may stand whole (#363). Every setting
  // the cards may take is measured, and a closer one is used only where it shows a card more.
  const captions =
    ageMode !== 'k' &&
    textLabels &&
    all.some((r) => r.place && placeEmblemId(r.place.art) !== null);
  const settings: Setting[] = !captions ? ['roomy'] : roomy.dense ? ['dense'] : ['roomy', 'dense'];
  if (captions && all.some((r) => r.pictures.length > TIGHT_PICTURES.oneRow || isLonePiece(r)))
    settings.push('tight');
  const loosest = settings[0] as Setting;
  const [view, setView] = useState({ fits: all.length, setting: loosest });
  const { fits } = view;
  const setting = settings.includes(view.setting) ? view.setting : loosest;
  const [first, setFirst] = useState(0);
  // After "more", the first card it shows takes the focus, so it is read out and Tab goes on
  // through the cards it revealed.
  const paged = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the page turns
  useLayoutEffect(() => {
    if (!paged.current) return;
    paged.current = false;
    list.current?.querySelector<HTMLElement>('button[data-request]')?.focus();
  }, [first]);
  const ids = all.map((r) => r.id).join(' ');
  // A new plan: shown from the recommended one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `ids` is the plan
  useLayoutEffect(() => setFirst(0), [ids]);
  const shown = Math.max(1, Math.min(fits, all.length));
  const waiting = all.length - shown;
  // As many whole cards as the list holds, from the first shown (at least one). Every card is
  // measured as an unseen copy in each setting it may take, and the foot always keeps the "more"
  // button's room, so the count and the setting depend only on the cards and the column: never on
  // the setting in use, the page shown, or the button having come or gone.
  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again for a new plan or page
  useLayoutEffect(() => {
    const el = list.current;
    const copies = ghosts.current;
    if (!el || !copies) return;
    const measure = () => {
      const room = el.clientHeight;
      if (all.length === 0) return;
      // Not laid out (no layout engine, or not yet): every card shows.
      if (room === 0) {
        setView({ fits: all.length, setting: loosest });
        return;
      }
      const height = new Map<string, number>();
      const captioned = new Set<string>();
      for (const c of copies.children) {
        const id = c.getAttribute('data-ghost') as string;
        const at = (c.getAttribute('data-setting') ?? 'roomy') as Setting;
        height.set(
          `${at} ${id}`,
          at === 'roomy' ? (c as HTMLElement).offsetHeight : exactHeight(c),
        );
        if (c.querySelector('[data-place-caption]')) captioned.add(id);
      }
      // A closer setting is there to gain a card, so that card must really end in the column:
      // whole px would round each card down and let the last one past the foot.
      const exact = exactHeight(el);
      /** The whole cards from the one at `from`, in one setting (none, if even that is too tall). */
      const whole = (setting: Setting, from: number) => {
        const limit = setting === 'roomy' ? room + 0.5 : exact;
        let used = 0;
        let n = 0;
        let above: string | null = null;
        for (let i = 0; i < all.length; i += 1) {
          const at = (from + i) % all.length;
          const id = (all[at] as RequestCardInfo).id;
          const glow = at === pulse && above !== null && captioned.has(above);
          const gap = n > 0 ? GAP + (glow ? GLOW_ROOM : 0) : 0;
          const next = used + gap + (height.get(`${setting} ${id}`) ?? 0);
          if (next > limit) break;
          used = next;
          n += 1;
          above = id;
        }
        return n;
      };
      // Whichever card a page starts with, so the cards keep one setting as "more" turns them.
      // A card taller than the column shows all the same (one always does): as close as it can be.
      const best = settings.reduce((held, closer) =>
        all.some((_, from) => whole(closer, from) > whole(held, from) || whole(held, from) === 0)
          ? closer
          : held,
      );
      const next = { fits: whole(best, first), setting: best };
      setView((v) => (v.fits === next.fits && v.setting === next.setting ? v : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    // Drawn before the frame is painted: when the room changes (a turned tablet, the event's sign
    // coming in), no frame shows the old cards in the new room.
    const observer = new ResizeObserver(() => flushSync(measure));
    observer.observe(el);
    for (const c of copies.children) observer.observe(c);
    return () => observer.disconnect();
  }, [first, ids, pulse, settings.join()]);

  if (all.length === 0)
    return (
      <div
        className="flex min-h-0 flex-1 flex-col"
        style={{ gap: GAP }}
        data-testid="requests-none"
      >
        {lead}
        <SpeechBubble say="ui.island.none" tail="none" showText />
      </div>
    );
  const order = Array.from({ length: shown }, (_, i) => (first + i) % all.length);
  // Every card of the column alike, so a speaker's air is as wide on the card under it.
  const sizesOf = (at: Setting) =>
    at === 'roomy' ? roomy : { ...roomy, ...(at === 'dense' ? DENSE_PICTURES : TIGHT_PICTURES) };
  return (
    <div className="relative flex min-h-0 flex-1 flex-col" style={{ gap: GAP }}>
      {/* Unseen copies of every card, for their heights: never read, focused or pressed. */}
      <div
        ref={ghosts}
        className="pointer-events-none invisible absolute inset-x-0 top-0 flex flex-col"
        aria-hidden="true"
        inert
      >
        {settings.flatMap((at) =>
          all.map((request, i) => (
            <RequestCard
              key={`${request.id} ${at}`}
              request={request}
              recommended={i === pulse}
              sizes={sizesOf(at)}
              setting={at}
              ghost
            />
          )),
        )}
      </div>
      {lead}
      <ul
        ref={list}
        className="flex min-h-0 flex-1 flex-col"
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
              recommended={i === pulse}
              sizes={sizesOf(setting)}
              setting={setting}
              onPick={() => onPick(request.id)}
              onHear={() => onHear(request.id)}
            />
          );
        })}
      </ul>
      {/* The foot: the button that shows the others, clear of the parent gate in the corner. Its
          room is kept while every card shows (the button is then unseen and inert). */}
      {/* On a screen that sets a foot line (the island's `--foot-band` over `--foot-caption`), the
          button stands centred on it, level with the gate and the corner's buttons (#36). */}
      <div
        className="ni-request-foot flex shrink-0 items-end"
        style={{ minHeight: GATE, paddingRight: GATE + GAP }}
      >
        <span
          className={waiting > 0 ? 'ni-row-slot' : 'ni-row-slot invisible'}
          data-testid={waiting > 0 ? 'requests-more' : undefined}
          data-waiting={waiting}
          aria-hidden={waiting > 0 ? undefined : true}
          inert={waiting === 0}
        >
          <BigButton
            label="ui.island.more"
            labelVars={{ n: Math.max(1, waiting) }}
            icon={<ArrowIcon />}
            tone="cloud"
            showLabel
            speak={sayMore || !speakOnTap ? 'never' : 'always'}
            onPress={() => {
              if (speakOnTap) sayMore?.(waiting);
              paged.current = true;
              setFirst((f) => (f + shown) % all.length);
            }}
          />
        </span>
      </div>
    </div>
  );
}

function Picture({ art, size, setting }: { art: string; size: number; setting: Setting }) {
  const Icon = materialArtFor(art) ?? decorArtFor(art);
  // The art is drawn larger than its cell and centred on it, so what is drawn fills the cell.
  const drawn = Math.round(size * (CLOSE_ART_SCALE[art]?.[setting] ?? PICTURE_ART_SCALE));
  return (
    <span
      className="flex shrink-0 items-center justify-center"
      style={{ width: size, height: size, overflow: 'visible' }}
      data-picture={art}
    >
      {Icon ? <Icon size={drawn} style={{ flex: 'none' }} /> : null}
    </span>
  );
}

/**
 * How far inside its cell a lone piece's drawing stays, in px. The card's bubble pads 8 px; its
 * stitch lies 5 + 2 px in from the outline, so 3 px in the cell keeps the drawing 4 px clear of
 * the stitch on every side. The story `LonePieceClearsTheStitch` asserts it against the CSS.
 */
export const LONE_PIECE_CLEAR = 3;

/**
 * A request's lone piece of decor (a Puzzle Tower request pays one): as large as its cell holds.
 * The kit's pieces draw past their own box (the crystal tower's tips, the moon lamp's post), so
 * what is drawn (strokes too) is measured and the picture made smaller and centred until it
 * stays `LONE_PIECE_CLEAR` px inside the cell. Hidden until measured, so it never shows too big.
 */
function LonePiece({ art, size }: { art: string; size: number }) {
  const Icon = decorArtFor(art);
  const cell = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState<{ scale: number; x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = cell.current;
    const svg = el?.querySelector('svg');
    if (!el || !svg) return;
    const c = el.getBoundingClientRect();
    const ink = inkBox(svg);
    if (!ink || c.width === 0) return;
    // Screen px to the cell's own px (the pulse may scale the card).
    const k = el.offsetWidth / c.width;
    const room = size - 2 * LONE_PIECE_CLEAR;
    const scale = Math.min(
      1,
      room / ((ink.right - ink.left) * k),
      room / ((ink.bottom - ink.top) * k),
    );
    setFit({
      scale,
      x: (c.left + c.width / 2 - (ink.left + ink.right) / 2) * k,
      y: (c.top + c.height / 2 - (ink.top + ink.bottom) / 2) * k,
    });
  }, [size]);
  return (
    <span
      ref={cell}
      className="flex shrink-0 items-center justify-center"
      style={{ width: size, height: size, overflow: 'visible' }}
      data-picture={art}
    >
      <span
        className="block leading-[0]"
        style={{
          transform: fit
            ? `scale(${fit.scale.toFixed(4)}) translate(${fit.x.toFixed(2)}px, ${fit.y.toFixed(2)}px)`
            : undefined,
          visibility: fit ? undefined : 'hidden',
        }}
      >
        {Icon ? <Icon size={size} style={{ flex: 'none' }} /> : null}
      </span>
    </span>
  );
}

function RequestCard({
  request,
  recommended,
  sizes,
  setting,
  onPick,
  onHear,
  ghost = false,
}: {
  request: RequestCardInfo;
  recommended: boolean;
  /** `rowGap`: between two rows of pictures, where it is not `gap`. `piece`: a lone piece's cell. */
  sizes: ReturnType<typeof requestSizes> & { rowGap?: number; piece?: number };
  /** How close it is set, as every card of its column. */
  setting: Setting;
  onPick?: () => void;
  onHear?: () => void;
  /** An unseen copy for measuring: no name, no data, no presses. */
  ghost?: boolean;
}) {
  const family = familyNumber(request.resident);
  // A lone piece of decor (a Puzzle Tower request pays one) is drawn at the height of two rows of
  // pictures, so the thin pieces (the crystal tower, the moon lamp) read; materials are unchanged.
  const lonePiece = isLonePiece(request);
  const size = lonePiece
    ? (sizes.piece ?? 2 * sizes.many + sizes.gap)
    : request.pictures.length > sizes.oneRow
      ? sizes.many
      : sizes.picture;
  const tight = setting === 'tight' && (lonePiece || request.pictures.length > sizes.oneRow);
  const drawnAs = setting === 'tight' && !tight ? 'dense' : setting;
  const { ageMode, textLabels } = useUiPreferences();
  const beside = ageMode === 'k';
  const say = useNarrationText();
  const pictures: ReactNode = lonePiece ? (
    // Measured once per piece: a new piece is a new picture.
    // Keyed by size too: a new cell size (a rotated tablet) measures the art afresh,
    // untransformed, not through the old fit.
    <LonePiece
      key={`${request.pictures[0]}@${size}`}
      art={request.pictures[0] as string}
      size={size}
    />
  ) : request.pictures.length > 0 ? (
    request.pictures.map((art, n) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: the same material is made many times
      <Picture key={n} art={art} size={size} setting={drawnAs} />
    ))
  ) : (
    <CrateIcon width={48} height={48} />
  );
  const bubble = (
    <SpeechBubble recommended={recommended} tail="bottom-left" className="ni-bubble--card">
      <span
        className="flex flex-wrap items-center justify-center"
        style={{ gap: `${sizes.rowGap ?? sizes.gap}px ${sizes.gap}px`, minHeight: size }}
      >
        {pictures}
      </span>
    </SpeechBubble>
  );
  // The friend who asks; a Ten Turtle family with its number on a plain tag.
  const friend = (
    <>
      {request.resident ? (
        <Pebbling
          {...request.resident}
          pose={recommended ? 'wave' : 'idle'}
          size={family === null ? sizes.resident : FAMILY}
        />
      ) : null}
      {family !== null ? (
        <span
          className="bg-paper font-display text-[2rem] font-bold text-ink"
          style={{ borderRadius: 12, paddingInline: 8, lineHeight: 1.2 }}
          data-family-tag={family}
        >
          {family}
        </span>
      ) : null}
    </>
  );
  // Where it is played: the place's emblem on a felt tag, beside the friend (under the bubble,
  // so it never lies over a picture); its name under it when captions show (as the buttons'). The
  // caption is not read out: the card's name ends with it.
  const disc =
    request.place && placeEmblemId(request.place.art) ? (
      <PlaceTag
        art={request.place.art}
        activity={request.activity?.picture}
        data-place={request.place.art}
      />
    ) : null;
  // The row under the bubble is one band (#36, `.ni-card` in primitives.css): the friend, the
  // place's disc and the speaker each stand centred in it, so their centres share one line; the
  // place's caption hangs under the disc and never moves it, however many lines it takes.
  // The activity's caption is over the place's, in the order the card's name says them.
  const captions = textLabels && disc !== null;
  const place = disc ? (
    <span className="ni-card__place">
      <span className="ni-card__band">{disc}</span>
      {captions && request.activity ? (
        <span className="ni-caption" aria-hidden="true" data-activity-caption="">
          {` ${say(request.activity.name)}`}
        </span>
      ) : null}
      {captions && request.place?.name ? (
        <span className="ni-caption" aria-hidden="true" data-place-caption="">
          {/* A space first (not drawn: a line's leading space collapses) keeps its words apart
              from the family's number in the card's visible text, which its name must contain. */}
          {` ${say(request.place.name)}`}
        </span>
      ) : null}
    </span>
  ) : null;
  // The friend at the start, the speaker's place at the end (the row keeps the speaker's room at
  // its end), and the place centred between them: the three stand at the same x on every card.
  // A Ten Turtle family and its number may take the band alone, the place then starting a line
  // under it (#34). The friend and its number stay together. In every mode the bubble spans the
  // card (#36); kindergarten's 88 px speaker stands at the row's end, as from grade 1.
  return (
    <li
      className="ni-card pointer-events-auto relative shrink-0"
      data-beside={beside || undefined}
      data-turtles={family ?? undefined}
      data-dense={setting !== 'roomy' || undefined}
      data-tight={tight || undefined}
      style={{ '--friend': `${sizes.resident}px` } as CSSProperties}
      data-ghost={ghost ? request.id : undefined}
      data-setting={ghost && setting !== 'roomy' ? setting : undefined}
    >
      <button
        type="button"
        className="ni-card__pick w-full cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
        aria-label={ghost ? undefined : request.label}
        data-request={ghost ? undefined : request.id}
        data-recommended={recommended && !ghost ? 'true' : undefined}
        data-family={ghost ? undefined : (family ?? undefined)}
        onClick={onPick}
      >
        {bubble}
        <span className="ni-card__row" data-card-row="">
          <span className="ni-card__band">{friend}</span>
          {place}
          <span aria-hidden="true" data-speaker-place="" />
        </span>
      </button>
      <span className="ni-btn-row ni-card__speaker">
        <ReplayButton caption={false} onPress={() => onHear?.()} />
      </span>
    </li>
  );
}

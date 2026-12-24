import {
  type FormatModel,
  formatModel,
  ruleMatches,
  type ShapeSortState,
  sortCardProps,
} from '@number-island/engine';
import {
  QUAD_GEOMETRY,
  quadMarks,
  type ShapeCard,
  type ShapeKind,
  type SortRule,
  type WidgetAction,
} from '@number-island/shared';
import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useInteractionTrace } from '../../interaction/trace';
import { useDragToTarget } from '../../interaction/useDragToTarget';
import { useNarrationText, useSpeech, useUiPreferences } from '../../preferences/UiProvider';
import { MIN_TARGET_PX } from '../../tokens/tokens';
import { useWidgetDemo } from '../demo';
import {
  CheckButton,
  markFor,
  ObjectSprite,
  type ShapeMark,
  ShapeView,
  shapeBox,
  shapeExtent,
  shapeSetFelt,
  spriteNameKey,
  useAlive,
  useDemoPause,
  useSubmitGuard,
} from '../kit';
import { useInviteHand } from '../kit/inviteHand';
import { type KPic, KPicture } from '../kit/KPictures';
import '../kit/spoken-card.css';
import { useAvailableSize } from '../kit/useAvailableSize';
import { useFlip } from '../kit/useFlip';
import type { ConfigFor, WidgetProps } from '../types';
import {
  binHeadHeight,
  boxWide,
  CARD_GAP,
  COMPACT_BIN_MIN_W,
  checkWidth,
  columnsIn,
  SORT_MAX_WIDTH,
  sortLayout,
  sortPlan,
  WORD_SIZES,
  wordSize,
} from './sortPlan';
import './shape-sort.css';

export { COMPACT_BIN_MIN_W, SORT_MAX_WIDTH, sortLayout };

/**
 * `shape-sort` (03 §5.5): a card sorter for shapes, solids, real objects, numbers, coins and
 * daily events. Cards are `c0`, `c1`, … (K01).
 * - `sort`: drag each card (or tap it, then tap a bin) into the bin it fits; a card that fits no
 *   bin stays in the tray. Check answers `{ bins }` (`sort.byRule`).
 * - `find-all`: tap every card that fits (tap again to let it go). Check answers `{ ids }`.
 * - `odd-one-out`: tap the card that does not belong. Check answers `choice`.
 * The concrete tier draws the cards as raised blocks, the pictorial tier as flat drawings. Every
 * response comes from the engine model (`formatModel('shape-sort')`).
 *
 * Demo ops: `drag-card {id, bin}`, `highlight-attribute {id, prop}` (sides, corners, square
 * corners or equal sides are marked and the count shown), `count-sides {id}` (counted aloud one by
 * one), plus `answer {id}`.
 */

const OPS = ['drag-card', 'highlight-attribute', 'count-sides', 'answer'] as const;
const TRAY = 'tray';

type Config = ConfigFor<'shape-sort'>;
type Card = Config['cards'][number];

const isShape = (c: Card['card']): c is ShapeCard => !('kind' in c);

/** The narration key that names a card (spoken on tap). */
export function cardNameKey(c: Card['card']): string | null {
  if (isShape(c)) return `shape.${c.shape}.one`;
  if (c.kind === 'object') return spriteNameKey(c.sprite);
  if (c.kind === 'coin') return `coin.${c.coin}.one`;
  // An event card is named by its picture's name (PR #132 review: the bare id has no clip).
  if (c.kind === 'event') return `ui.sprite.event-${c.event}`;
  return null;
}

/**
 * What a card says on tap (`spoken`) and carries as its accessible name, by rule (never by
 * template). A number or word card reads its face, aloud too. A picture card (shape, object,
 * coin) says its name aloud only when the config marks names as given (`namesGiven`: the ask is
 * a side count, a colour, a weight …). Otherwise its name may be the answer (a kind sort or
 * find), so a tap says nothing, and the accessible name (what a screen reader reads on focus,
 * standing in for the picture) describes what a sighted child sees:
 * - a flat shape among flat shapes: its place and counts, "Shape 3, 6 sides, 6 corners", never
 *   its name, unless another kind in the set has the same counts (a square and a trapezoid);
 * - that card, a solid, any card among solids (a flat-or-solid ask), an object or a coin: its
 *   name, as the picture shows it (no description says "cone" without saying it rolls, or
 *   tells a square from a kite without saying which has equal sides).
 */
export type CardSpeech =
  | { number: number }
  | { key: string; vars?: Record<string, string | number>; spoken: boolean };

export function cardSpeech(config: Config, c: Card): CardSpeech {
  if (!isShape(c.card) && c.card.kind === 'number') return { number: c.card.value };
  if (!isShape(c.card) && c.card.kind === 'event') {
    return { key: `ui.sprite.event-${c.card.event}`, spoken: true };
  }
  // A grade 3 form (quads3) is named by what its marks show, never by its kind: "Shape 2: 4 sides,
  // all the same length, no square corners". The position tells two alike cards apart.
  if (isShape(c.card) && c.card.form) {
    const m = quadMarks(QUAD_GEOMETRY[c.card.form].points);
    const corners = m.squareCorners.length === 4 ? 'square' : 'none';
    const n = config.cards.findIndex((x) => x.id === c.id) + 1;
    return { key: `ui.ssort.quad.${m.pattern}.${corners}`, vars: { n }, spoken: false };
  }
  const key = cardNameKey(c.card) ?? c.id;
  if (config.namesGiven) return { key, spoken: true };
  const flatAmongFlat =
    isShape(c.card) &&
    config.cards.every((x) => !isShape(x.card) || !x.card.props.solid) &&
    !c.card.props.solid;
  if (isShape(c.card) && flatAmongFlat) {
    const card = c.card;
    const { sides, corners } = card.props;
    // Counts that another kind in the set shares (a square and a trapezoid, a circle and an
    // oval) cannot tell the pictures apart: such a card keeps its name for a screen reader, as a
    // solid does, so no item is impossible to answer by ear (review round 1).
    const ambiguous = config.cards.some(
      (x) =>
        isShape(x.card) &&
        x.card.shape !== card.shape &&
        x.card.props.sides === sides &&
        x.card.props.corners === corners,
    );
    if (!ambiguous) {
      const n = config.cards.findIndex((x) => x.id === c.id) + 1;
      return { key: 'ui.ssort.shape', vars: { n, sides, corners }, spoken: false };
    }
  }
  return { key, spoken: false };
}

/**
 * The card a bin shows as its picture: one it takes, only when the config marks bin pictures as
 * given (`binPicturesGiven`, a data sort into categories the child sees). Otherwise the bin shows
 * its name alone: a card in the picture would show which card goes in it.
 */
export function binPictureCard(config: Config, bin: { rule: SortRule }): Card | null {
  if (!config.binPicturesGiven) return null;
  return config.cards.find((x) => ruleMatches(bin.rule, sortCardProps(x.card))) ?? null;
}

/**
 * What a bin shows in kindergarten mode, where its name is not drawn (#36: a kindergartner reads no
 * words; the name is still the bin's accessible name and is said when the bin is tapped):
 * - `shapes`: shapes of the bin's family, drawn upright in the kit's plain felt. A bin for one kind
 *   shows that kind; a bin for a property (flat, solid, rolls) shows two kinds that have it, ones
 *   not on the item's cards where the family has them (the picture is the name, not a card);
 * - `count`: a numeral and the spoken card's corner picture ("3 corners");
 * - `pic`: a kindergarten picture for a word (heavy, light, long, short, holds more or less,
 *   morning, night);
 * - `sign`: a unit's symbol, written as signs are ("in", "kg", "< 1 L").
 * Null: the bin keeps its name (no picture says it).
 */
export type KBinPicture =
  | { kind: 'shapes'; shapes: ShapeKind[]; motion?: 'rolls' | 'still' }
  | { kind: 'count'; n: number }
  | { kind: 'pic'; pic: KPic }
  | { kind: 'sign'; text: string };

const FLAT_KINDS: readonly ShapeKind[] = ['circle', 'triangle', 'square', 'hexagon', 'rectangle'];
// No pyramid: drawn alone, its ink sits 2 px off its box's centre.
const SOLID_KINDS: readonly ShapeKind[] = ['cube', 'sphere', 'cone', 'cylinder', 'rect-prism'];
const CURVED_KINDS: readonly ShapeKind[] = ['circle', 'oval', 'sphere', 'cylinder', 'cone'];
const WORD_PICS: Readonly<Record<string, KPic>> = {
  'word.heavy': 'rock',
  'word.heavier': 'rock',
  'word.light': 'balloon',
  'word.lighter': 'balloon',
  'word.long': 'stick-long',
  'word.short': 'stick-short',
  'word.holds-more': 'bucket',
  'word.holds-less': 'cup',
  'word.morning': 'sun',
  'word.night': 'moon',
};
const UNIT_SIGNS: Readonly<Record<string, string>> = {
  in: 'in',
  ft: 'ft',
  g: 'g',
  kg: 'kg',
  less: '< 1 L',
  more: '> 1 L',
};

/** A plain prop test of a rule (`prop == value`), or null for any other rule. */
const isTest = (r: SortRule): r is Extract<SortRule, { prop: string }> =>
  'prop' in r && r.op === '==';

export function kBinPicture(
  config: Config,
  bin: { rule: SortRule; label: string },
): KBinPicture | null {
  const word = WORD_PICS[bin.label];
  if (word) return { kind: 'pic', pic: word };
  const r = bin.rule;
  if ('all' in r) {
    // Grade 3 forms: "only a rectangle", "only a rhombus", "both" (four square corners, sides
    // equal or not). "Both" shows the rectangle and the rhombus, never the square it means.
    const at = (prop: string) =>
      r.all.find((x) => isTest(x) && x.prop === prop) as { value: unknown } | undefined;
    const square = at('rightAngles')?.value === 4;
    const equal = at('equalSides')?.value === true;
    if (square && !equal) return { kind: 'shapes', shapes: ['rectangle'] };
    if (!square && equal) return { kind: 'shapes', shapes: ['rhombus'] };
    if (square && equal) return { kind: 'shapes', shapes: ['rectangle', 'rhombus'] };
    return null;
  }
  if (!isTest(r)) return null;
  if (r.prop === 'shape') return { kind: 'shapes', shapes: [r.value as ShapeKind] };
  if (r.prop === 'corners' && typeof r.value === 'number') return { kind: 'count', n: r.value };
  if (r.prop === 'unit' && UNIT_SIGNS[String(r.value)])
    return { kind: 'sign', text: UNIT_SIGNS[String(r.value)] as string };
  if (r.prop === 'solid' || r.prop === 'curved') {
    const shapes = config.cards.flatMap((c) => (isShape(c.card) ? [c.card] : []));
    const solids = shapes.some((s) => s.props.solid);
    const flats = shapes.some((s) => !s.props.solid);
    // The family: flat or solid kinds (as the cards are), with the property or without it.
    const pool =
      r.prop === 'solid'
        ? r.value === true
          ? SOLID_KINDS
          : FLAT_KINDS
        : (solids && !flats ? SOLID_KINDS : FLAT_KINDS).filter(
            (k) => CURVED_KINDS.includes(k) === (r.value === true),
          );
    const onCards = new Set(shapes.map((s) => s.shape));
    const fresh = pool.filter((k) => !onCards.has(k));
    // Kinds not on the cards where there are any (one or two), else two of the family.
    const pick = (fresh.length > 0 ? fresh : pool).slice(0, 2);
    if (pick.length === 0) return null;
    if (r.prop !== 'curved') return { kind: 'shapes', shapes: pick };
    // Rolls: motion dashes behind the first shape (a sphere where the family has one); does not
    // roll: a ground line under the shapes.
    const rolls = r.value === true;
    const ordered = rolls
      ? [...pick].sort((a, b) => Number(b === 'sphere') - Number(a === 'sphere'))
      : pick;
    return { kind: 'shapes', shapes: ordered, motion: rolls ? 'rolls' : 'still' };
  }
  return null;
}

/** The width of the longest of `words` on a card at each of `WORD_SIZES`, as `host` draws it, px. */
function wordWidths(host: HTMLElement, words: readonly string[]): number[] {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
  for (const px of WORD_SIZES) {
    const size = probe.appendChild(document.createElement('div'));
    size.className = 'ni-ssort__word';
    size.style.cssText = `width:max-content;font-size:${px}px`;
    for (const word of words) size.appendChild(document.createElement('div')).textContent = word;
  }
  host.appendChild(probe);
  const widths = [...probe.children].map((e) => Math.ceil(e.getBoundingClientRect().width));
  probe.remove();
  return widths;
}

/** Draws a `KBinPicture` in a bin's header, its pictures `BIN_ICON_PX` tall. */
export function KBinIcon({ picture: k }: { picture: KBinPicture }): ReactNode {
  if (k.kind === 'shapes') {
    // Each kind in its own tight box, upright, in the kit's plain felt: as tall as the header's
    // picture allows, a long shape up to half as wide again (a pair a little smaller each).
    const pair = k.shapes.length > 1;
    const maxH = pair ? BIN_ICON_PX - 6 : BIN_ICON_PX;
    const maxW = pair ? BIN_ICON_PX + 10 : BIN_ICON_PX * 1.5;
    return (
      <span className="ni-ssort__kshapes" data-ground={k.motion === 'still' ? 'true' : undefined}>
        {k.motion === 'rolls' ? (
          <svg className="ni-kpic ni-ssort__kdash" viewBox="0 0 16 28" aria-hidden="true">
            <path d="M3 5H13M6 14H13M3 23H13" className="ni-kpic__ground" />
          </svg>
        ) : null}
        {k.shapes.map((shape) => {
          const card = { shape, rotationDeg: 0, scale: 1, color: 'tan' };
          const box = shapeBox(card);
          // A solid's box keeps room round its drawing (its ink about 65-75 % of it): drawn 1.3
          // times larger in a slot of the flat size, so its ink is as big as a flat shape's. Not
          // the cone: its drawing sits 2 % off its box's centre, under 1 px only at this size.
          const grow = SOLID_KINDS.includes(shape) && shape !== 'cone' ? 1.3 : 1;
          const unitPx = Math.min(maxW / box.width, maxH / box.height);
          return (
            <span
              key={shape}
              className="ni-ssort__kslot"
              style={{ width: box.width * unitPx, height: box.height * unitPx }}
            >
              <ShapeView card={card} unitPx={unitPx * grow} />
            </span>
          );
        })}
      </span>
    );
  }
  if (k.kind === 'count')
    return (
      <span className="ni-ssort__kcount">
        <span className="ni-ssort__numeral">{k.n}</span>
        <KPicture pic="corner" size={BIN_ICON_PX} />
      </span>
    );
  if (k.kind === 'pic') return <KPicture pic={k.pic} size={BIN_ICON_PX} />;
  return <span className="ni-ssort__numeral ni-ssort__ksign">{k.text}</span>;
}

/** How many of a marked attribute a shape card has (shown as a numeral beside it). */
function markCount(card: Card['card'], mark: ShapeMark): number | null {
  if (!isShape(card) || card.props.solid) return null;
  if (mark === 'sides') return card.props.sides;
  if (mark === 'corners') return card.props.corners;
  if (mark === 'rightAngles') return card.props.rightAngles;
  return null;
}

interface Highlight {
  id: string;
  mark: ShapeMark;
  /** Counting one by one: how far the count has got. */
  upto?: number;
}

export function ShapeSortWidget({
  config,
  tier,
  disabled,
  onResponse,
  onInteract,
  demo,
}: WidgetProps<Config>) {
  const model = formatModel('shape-sort') as FormatModel<'shape-sort', ShapeSortState> | undefined;
  if (!model) throw new Error('shape-sort has no engine model');
  const t = useNarrationText();
  const { say, sayNumber } = useSpeech();
  const { speakOnTap, ageMode, textLabels } = useUiPreferences();
  const trace = useInteractionTrace(onInteract);
  const alive = useAlive();
  const pause = useDemoPause();
  const root = useRef<HTMLDivElement>(null);
  const flip = useFlip(root);
  // The smallest landscape area (≈ 906 × 373) gets the compact spacing so nothing scrolls.
  const avail = useAvailableSize(root);
  const compact = avail !== null && avail.height < 400;
  const minT = MIN_TARGET_PX[ageMode];
  // Find-all and odd-one-out have no tray or bins to keep room for: the cards use the area, in
  // the rows that make them biggest (evidence review: six small cards sat in an empty panel).
  const pick = pickLayout({
    width: avail?.width ?? 1100,
    height: avail?.height ?? 640,
    cards: config.cards.length,
    kMode: ageMode === 'k',
    minT,
  });
  const pickSize = pick.size;
  const [state, setState] = useState<ShapeSortState>(() => model.initialState(config));
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const [invite, setInvite] = useState<{ id: string | null; bin: string | null } | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const interactive = !disabled && !demoBusy;

  const apply = (action: WidgetAction, glide = false) => {
    if (glide) flip();
    setState((s) => model.apply(s, action));
  };

  const cardById = useMemo(() => new Map(config.cards.map((c) => [c.id, c])), [config.cards]);
  // One scale for every shape card, so a card at scale 1.5 really is half as big again.
  const extent = Math.max(
    1,
    ...config.cards.map((c) => (isShape(c.card) ? shapeExtent(c.card) : 0)),
  );

  /** A card's accessible name (`cardSpeech`: never its name where the name is the answer). */
  const name = (c: Card) => {
    const s = cardSpeech(config, c);
    return 'number' in s ? String(s.number) : t(s.key, s.vars);
  };
  /** A child's tap: the card says what `cardSpeech` allows, and nothing when its name is held. */
  const speak = (c: Card) => {
    const s = cardSpeech(config, c);
    if ('number' in s) sayNumber(s.number);
    else if (s.spoken) say(s.key, s.vars);
  };
  /** A demo (a worked example the child watches) names the card it moves. */
  const speakName = (c: Card) => {
    if (!isShape(c.card) && c.card.kind === 'number') sayNumber(c.card.value);
    // A grade 3 form's worked line already says why it goes there; its name is what is asked.
    else if (isShape(c.card) && c.card.form) return;
    else {
      const key = cardNameKey(c.card);
      if (key) say(key);
    }
  };

  const binOf = (id: string): string =>
    Object.entries(state.bins).find(([, ids]) => ids.includes(id))?.[0] ?? TRAY;

  const dnd = useDragToTarget<string, string>({
    disabled: !interactive || config.mode !== 'sort',
    trace,
    canPlace: (item, target) => binOf(item) !== target,
    // A bin is its head and its frame, to a drop as to a tap (its head forwards taps to the pad).
    dropArea: (pad) => pad.parentElement ?? pad,
    // The bins start 16 px under the tray and 20 px apart, less than half a card: the place under
    // the finger takes the card, wherever the card is held, and in its own place it stays.
    homeOf: binOf,
    onSelect: (id) => {
      const c = id ? cardById.get(id) : undefined;
      if (c && speakOnTap) speak(c);
      if (id) setInvite(null);
    },
    onPlace: ({ item, target, via }) => {
      setInvite(null);
      apply({ op: 'drag-card', args: { id: item, bin: target } }, via !== 'drag');
    },
  });

  const tapCard = (c: Card) => {
    if (!interactive) return;
    trace('tap', c.id);
    if (speakOnTap) speak(c);
    setInvite(null);
    if (config.mode === 'find-all') {
      const picked = state.picked.includes(c.id);
      apply({ op: 'drag-card', args: picked ? { id: c.id, remove: true } : { id: c.id } });
    } else {
      apply({ op: 'answer', args: { id: c.id } });
    }
  };

  const response = model.toResponse(state);
  const submit = useSubmitGuard(() => {
    if (!interactive || !response) return false;
    onResponse(response);
    return true;
  });

  const idOf = (a: WidgetAction | null) => (typeof a?.args?.id === 'string' ? a.args.id : null);

  useWidgetDemo(demo, {
    ops: OPS,
    play: async (action) => {
      const id = idOf(action);
      const card = id ? cardById.get(id) : undefined;
      setInvite(null);
      if (!card) {
        if (action.op === 'answer' || action.op === 'drag-card') apply(action);
        return;
      }
      setDemoBusy(true);
      try {
        if (action.op === 'count-sides' || action.op === 'highlight-attribute') {
          const prop = action.op === 'count-sides' ? 'sides' : String(action.args?.prop ?? 'shape');
          const mark = markFor(prop);
          const total = markCount(card.card, mark);
          apply(action);
          if (action.op === 'count-sides' && total !== null) {
            for (let i = 1; i <= total; i += 1) {
              setHighlight({ id: card.id, mark, upto: i });
              sayNumber(i);
              await pause(650);
              if (!alive.current) return;
            }
          } else {
            setHighlight({ id: card.id, mark });
            if (total !== null) sayNumber(total);
            else speakName(card);
          }
          await pause(1300);
          if (!alive.current) return;
          setHighlight(null);
          return;
        }
        // drag-card and answer: point at the card, then move or pick it.
        setHighlight({ id: card.id, mark: 'shape' });
        speakName(card);
        await pause(500);
        if (!alive.current) return;
        setHighlight(null);
        apply(action, true);
        await pause(500);
      } finally {
        if (alive.current) setDemoBusy(false);
      }
    },
    invite: (action) => {
      const id = idOf(action);
      setInvite(
        id ? { id, bin: typeof action?.args?.bin === 'string' ? action.args.bin : null } : null,
      );
    },
  });

  // Felt (slice 4b): every shape card on the screen is dressed the same, decided by the smallest
  // shape among ALL the cards at the smallest size any card is drawn (tray or bin, set below once
  // the sort layout is known), so grain or a stitch never singles out a card (review R1).
  const shapeCards = config.cards.flatMap((c) => (isShape(c.card) ? [c.card] : []));
  let feltUnit: number | null = null;
  /** The word that is a card's face (a coin's, an event's), or null. */
  const faceWord = (c: Card): string | null => {
    if (isShape(c.card) || c.card.kind === 'object' || c.card.kind === 'number') return null;
    const key = cardNameKey(c.card);
    return key ? t(key) : c.id;
  };
  // The longest of those words, measured as drawn, sets the size of them all (wordSize, #332).
  const [cardWordPx, setCardWordPx] = useState<number[]>([]);
  const cardWords = config.cards
    .map((c) => faceWord(c) ?? '')
    .join(' ')
    .trim();
  useLayoutEffect(() => {
    if (!cardWords) return;
    let live = true;
    const measure = () => {
      if (!live || !root.current) return;
      const px = wordWidths(root.current, cardWords.split(/\s+/));
      setCardWordPx((prev) => (prev.join() === px.join() ? prev : px));
    };
    measure();
    void document.fonts?.ready.then(measure);
    return () => {
      live = false;
    };
  }, [cardWords]);
  /** A card's face, `size` px across, on a card `cardOuter` px wide. */
  const face = (c: Card, size: number, cardOuter = size + 16) => {
    const h = highlight?.id === c.id ? highlight : null;
    if (isShape(c.card)) {
      return (
        <ShapeView
          card={c.card}
          extent={extent}
          size={size}
          mark={h?.mark ?? null}
          upto={h?.upto}
          setFelt={shapeSetFelt(shapeCards, feltUnit ?? size / (2 * extent))}
        />
      );
    }
    switch (c.card.kind) {
      case 'object':
        return (
          <span className="ni-ssort__sprite" style={{ width: size * 0.92, height: size * 0.92 }}>
            <ObjectSprite sprite={c.card.sprite} />
          </span>
        );
      case 'number':
        return <span className="ni-ssort__numeral">{c.card.value}</span>;
      default:
        return (
          <span
            className="ni-ssort__word"
            style={{ fontSize: `${wordSize(cardOuter, cardWordPx)}px` }}
          >
            {faceWord(c)}
          </span>
        );
    }
  };

  const countBadge = (c: Card) => {
    const h = highlight?.id === c.id ? highlight : null;
    if (!h) return null;
    const total = markCount(c.card, h.mark);
    const n = h.upto ?? total;
    return n === null || n === undefined ? null : (
      <span className="ni-ssort__count" data-count={n} aria-hidden="true">
        {n}
      </span>
    );
  };

  // The guide's hand under the invited card (kit useInviteHand); the bin it goes in pulses too.
  const { hand, rootStyle: handStyle } = useInviteHand(
    root,
    (r) =>
      invite?.id ? r.querySelector<HTMLElement>(`.ni-ssort__card[data-id="${invite.id}"]`) : null,
    invite?.id ? `${invite.id}:${invite.bin ?? ''}` : '',
  );

  // The big-card sort keeps each bin as wide as the longest word of its name, measured as drawn
  // (32 px bold): an estimate cut "rhombus" short (PR #161 evidence review).
  const [wordPx, setWordPx] = useState<number[] | null>(null);
  const binLabels = (config.bins ?? []).map((b) => t(b.label)).join('|');
  useLayoutEffect(() => {
    if (config.bigCards !== true || !binLabels) return;
    let live = true;
    const measure = () => {
      const labels = [...(root.current?.querySelectorAll<HTMLElement>('.ni-ssort__label') ?? [])];
      if (!live || labels.length !== binLabels.split('|').length) return;
      const px = labels.map((l) => {
        const probe = document.createElement('span');
        probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
        l.appendChild(probe);
        let w = 0;
        for (const word of (l.textContent ?? '').split(/\s+/)) {
          probe.textContent = word;
          w = Math.max(w, probe.getBoundingClientRect().width);
        }
        probe.remove();
        return Math.ceil(w);
      });
      setWordPx((prev) => (prev && prev.join() === px.join() ? prev : px));
    };
    measure();
    void document.fonts?.ready.then(measure);
    return () => {
      live = false;
    };
  }, [config.bigCards, binLabels]);

  // ---------- find-all and odd-one-out: tap cards ----------
  if (config.mode !== 'sort') {
    const picked = (id: string) =>
      config.mode === 'find-all' ? state.picked.includes(id) : state.choice === id;
    return (
      <div
        ref={root}
        className="ni-ssort"
        data-mode={config.mode}
        data-tier={tier}
        data-compact={compact ? 'true' : undefined}
        data-disabled={disabled ? 'true' : undefined}
        style={
          { '--n': config.cards.length, '--size': `${pickSize}px`, ...handStyle } as CSSProperties
        }
      >
        <fieldset
          className="ni-ssort__cards"
          aria-label={t(config.mode === 'find-all' ? 'ui.ssort.find' : 'ui.widget.choices')}
          disabled={!interactive}
          style={{ width: pick.width, gap: PICK_GAP }}
        >
          {config.cards.map((c) => (
            <span key={c.id} className="ni-ssort__slot">
              <button
                type="button"
                className={[
                  'ni-ssort__card',
                  invite?.id === c.id ? 'ni-invite' : '',
                  highlight?.id === c.id ? 'ni-ssort__card--lit' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                data-id={c.id}
                data-flip={c.id}
                aria-label={name(c)}
                aria-pressed={picked(c.id)}
                onClick={() => tapCard(c)}
              >
                {face(c, pickSize)}
                {picked(c.id) ? (
                  <span className="ni-ssort__tick" aria-hidden="true">
                    <TickIcon />
                  </span>
                ) : null}
              </button>
              {countBadge(c)}
            </span>
          ))}
        </fieldset>
        <div className="ni-ssort__check">
          <CheckButton onPress={submit} disabled={!interactive || !response} />
        </div>
        {hand}
      </div>
    );
  }

  // ---------- sort: tray and bins ----------
  const bins = config.bins ?? [];
  const trayCards = config.cards.filter((c) => binOf(c.id) === TRAY);
  // A tray card invited: room over and under the tray's cards for the guide's hand (it hangs about
  // 46 px below the card), 8+ px clear of the tray's border; only while invited, where it fits.
  const trayInvited = invite?.id ? binOf(invite.id) === TRAY : false;
  const big = config.bigCards === true;
  const L = big ? bigSortLayout(compact) : sortLayout(compact);
  const wrapNames = shapeCards.some((x) => x.form);
  /** Kindergarten: the bin's picture in place of its name (kBinPicture). */
  const kPictures = bins.map((b) =>
    textLabels || binPictureCard(config, b) ? null : kBinPicture(config, b),
  );
  const area = {
    width: avail?.width ?? 1100,
    height: avail?.height ?? 640,
    compact,
    kMode: ageMode === 'k',
    minT,
    tray: trayCards.length,
    bins: bins.map((b) => (state.bins[b.id] ?? []).length),
    // Grade 3 forms' bins ("only a rectangle"): names wrap to two lines (the head keeps room for
    // both in every state), and a bin is never narrower than its longest word.
    ...(wrapNames
      ? {
          headLines: 2,
          binMins: bins.map((b, i) =>
            Math.max(
              COMPACT_BIN_MIN_W,
              // The measured word and the head's sides (2 px each on the big-card layout, plus a
              // first capital's 2 px), or the estimate until it is measured.
              big && wordPx?.[i] !== undefined ? wordPx[i] + 6 : binWordWidth(t(b.label)),
            ),
          ),
        }
      : {}),
  };
  // Every card a full target 12 px from the next, however they are piled (sortPlan, #332), each bin
  // as wide as its picture or its whole name. A room that holds no such layout with the names whole
  // may cut them; one that holds none at all draws a crowded tray or bin smaller (sortSizes).
  const plan = big
    ? null
    : (sortPlan({
        ...area,
        binMins:
          area.binMins ??
          bins.map((b, i) => {
            if (binPictureCard(config, b)) return BIN_PICTURE_MIN_W;
            const k = kPictures[i];
            return k ? kPictureWidth(k) : Math.max(COMPACT_BIN_MIN_W, binNameWidth(t(b.label)));
          }),
      }) ?? sortPlan(area));
  const handFits =
    trayInvited && !big && (!plan || plan.height + 2 * TRAY_HAND_ROOM <= area.height);
  const sizes = plan
    ? { full: plan.card, tray: plan.card, bin: plan.card, binWidths: plan.binWidths }
    : (big ? bigSortSizes : sortSizes)({ ...area, handRoom: handFits ? TRAY_HAND_ROOM : 0 });
  const head = big ? L.head : binHeadHeight(L, wrapNames ? 2 : 1, compact);
  const outer = sizes.full;
  // The smallest card face this layout draws (cardButton's sizes), for the one felt treatment.
  const faceOf = (cardOuter: number) =>
    cardOuter < outer ? cardOuter - SMALL_CARD_FRAME : cardOuter - 16;
  feltUnit = Math.min(faceOf(sizes.tray), faceOf(sizes.bin), faceOf(outer)) / (2 * extent);
  /**
   * A bin's picture (05: K content must not rely on reading), where the config gives it
   * (`binPictureCard`); otherwise the bin shows its name, and says it when tapped.
   */
  const binIcon = (b: (typeof bins)[number]) => {
    const c = binPictureCard(config, b);
    if (!c) return null;
    if (isShape(c.card)) {
      // Its own tight box (not the cards' shared scale), upright, about 40 px across.
      const card = { ...c.card, rotationDeg: 0, scale: 1 };
      const box = shapeBox(card);
      return <ShapeView card={card} unitPx={BIN_ICON_PX / Math.max(box.width, box.height)} />;
    }
    return face(c, BIN_ICON_PX);
  };
  const binIcons = bins.map((b, i) => {
    const k = kPictures[i];
    return k ? <KBinIcon key={b.id} picture={k} /> : binIcon(b);
  });
  /** The width that lays `n` cards out in even rows in a box `w` px wide. */
  const cardsWidth = (n: number, w: number) =>
    plan && n > 0
      ? { width: boxWide(columnsIn(n, w, plan.card, L.cardsPad), plan.card, L.cardsPad) }
      : undefined;
  const trayWidth =
    plan?.trayWidth ??
    Math.min(area.width, SORT_MAX_WIDTH) - L.padX - L.topGap - checkWidth(area.kMode);
  /** The height of a box's rows of cards. */
  const rowsTall = (rows: number) => rows * outer + (rows - 1) * CARD_GAP;
  /**
   * A card `outer` px across. Smaller than full size (a crowded tray or bin in the short area) it
   * keeps its shape, drawn smaller, and is picked up from a cell round it: the target's height,
   * and as wide as the card and half the gap to each neighbour, so the nearer card always wins.
   */
  const cardButton = (c: Card, cardOuter: number, gap: number) => {
    const p = dnd.itemProps(c.id, { label: name(c) });
    const small = cardOuter < outer;
    const size = small ? cardOuter - SMALL_CARD_FRAME : cardOuter - 16;
    const reach = Math.max(0, (minT - cardOuter) / 2);
    return (
      <span key={c.id} className="ni-ssort__slot" data-flip={c.id}>
        <span
          {...p}
          className={[
            p.className,
            'ni-ssort__card',
            invite?.id === c.id ? 'ni-invite' : '',
            highlight?.id === c.id ? 'ni-ssort__card--lit' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          data-id={c.id}
          data-small={small ? 'true' : undefined}
          style={{ '--size': `${size}px` } as CSSProperties}
        >
          {small ? (
            <span
              className="ni-ssort__hit"
              style={{ inset: `${-reach - 3}px ${-gap / 2 - 3}px` }}
              aria-hidden="true"
            />
          ) : null}
          {face(c, size, cardOuter)}
        </span>
        {countBadge(c)}
      </span>
    );
  };
  const pad = (id: string, label: string) => {
    const p = dnd.targetProps(id, { label });
    return (
      <button
        type="button"
        {...p}
        // One invited control (the card): the bin shows its drop highlight once the card is picked.
        className={[p.className, 'ni-ssort__pad'].join(' ')}
        onClick={(e) => {
          // With nothing picked up, tapping a bin says its name.
          if (dnd.selected === null && id !== TRAY) say(bins.find((b) => b.id === id)?.label ?? '');
          p.onClick(e);
        }}
      />
    );
  };
  return (
    <div
      ref={root}
      className="ni-ssort"
      data-mode="sort"
      data-tier={tier}
      data-bins={bins.length}
      data-wrap-names={wrapNames ? 'true' : undefined}
      data-big-cards={big ? 'true' : undefined}
      data-compact={compact ? 'true' : undefined}
      data-arrange={plan?.arrange}
      data-small-check={plan?.smallCheck ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      style={{ '--n': config.cards.length, '--bins': bins.length, ...handStyle } as CSSProperties}
    >
      <div
        className="ni-ssort__top"
        style={plan?.trayWidth ? { width: plan.trayWidth } : undefined}
      >
        <div
          className="ni-ssort__tray"
          data-bin={TRAY}
          // An empty tray keeps its rows of room; its cards sit centred in it.
          style={{ minHeight: rowsTall(plan?.trayRows ?? 1) + 2 * L.cardsPad }}
        >
          {pad(TRAY, t('ui.ssort.tray'))}
          <div
            className="ni-ssort__tray-cards"
            // Where there is no hand room (a short room, a big-card sort) the cards keep their size
            // and the hand may overlap.
            style={{
              ...cardsWidth(trayCards.length, trayWidth),
              ...(handFits
                ? {
                    paddingTop: L.cardsPad + TRAY_HAND_ROOM,
                    paddingBottom: L.cardsPad + TRAY_HAND_ROOM,
                  }
                : {}),
            }}
          >
            {trayCards.map((c) => cardButton(c, sizes.tray, 12))}
          </div>
        </div>
        <div className="ni-ssort__check">
          <CheckButton onPress={submit} disabled={!interactive || !response} />
        </div>
      </div>
      <div className="ni-ssort__bins">
        {bins.map((b, bi) => (
          <div
            key={b.id}
            className="ni-ssort__bin"
            data-bin={b.id}
            data-fixed="true"
            // Each bin's width is set outright, so its cards keep to the rows it has room for.
            style={
              {
                flex: `0 0 ${sizes.binWidths[bi]}px`,
                // An empty bin keeps its rows of room: its header, padding, the cards, its lip.
                minHeight: head + L.cardsPad + rowsTall(plan?.binRows ?? 1) + L.binBottom,
                '--bin-head': `${head}px`,
              } as CSSProperties
            }
          >
            {/* The bin's picture and its name, ABOVE its frame: rings inside the frame never
                touch the name (evidence review). */}
            {/* The head is part of the bin's drop target too (a full bin's cards cover its frame):
                a tap there is a tap on the bin's own pad (PR #161 review R3, #332), and a card
                dropped there goes in the bin (`dropArea`). So is a tap beside the frame's rounded
                corners: the head reaches under them, so it comes before the pad. Keyboard and
                screen readers keep the pad alone, named once. */}
            <span
              className="ni-ssort__bin-head"
              aria-hidden="true"
              data-drop-head={b.id}
              onClick={() =>
                root.current
                  ?.querySelector<HTMLElement>(
                    `.ni-ssort__bin[data-bin="${b.id}"] > .ni-ssort__pad`,
                  )
                  ?.click()
              }
            >
              {binIcons[bi] ? (
                <span className="ni-ssort__bin-icon" data-bin-icon={b.id}>
                  {binIcons[bi]}
                </span>
              ) : null}
              {/* A bin squeezed narrower than its name keeps its picture (the name is still the
                  bin's accessible name, and is said when the bin is tapped). A bin with no
                  picture always shows its name. */}
              {binIcons[bi] &&
              (!textLabels || (sizes.binWidths[bi] as number) < binHeadWidth(t(b.label))) ? null : (
                <span className="ni-ssort__label" data-alone={binIcons[bi] ? undefined : 'true'}>
                  {t(b.label)}
                </span>
              )}
            </span>
            {pad(b.id, t(b.label))}
            <div
              className="ni-ssort__bin-cards"
              data-small={sizes.bin < outer ? 'true' : undefined}
              style={
                sizes.bin < outer
                  ? { gap: SMALL_BIN_GAP, flexWrap: 'nowrap' }
                  : cardsWidth(area.bins[bi] as number, sizes.binWidths[bi] as number)
              }
            >
              {(state.bins[b.id] ?? []).map((id) => {
                const c = cardById.get(id);
                return c ? cardButton(c, sizes.bin, sizes.bin < outer ? SMALL_BIN_GAP : 12) : null;
              })}
            </div>
          </div>
        ))}
      </div>
      {hand}
    </div>
  );
}

/**
 * Room for the guide's hand under an invited tray card (8+ px clear of the tray's border), added above
 * the cards too, so they stay centred in the tray (evidence review: top-packed, 14 vs 53 px).
 */
const TRAY_HAND_ROOM = 42;
/** A bin's picture: the face of a card it takes, at least 40 px (8 px clear of the frame). */
const BIN_ICON_PX = 46;

/**
 * The sort layout's card size (outer CSS px): the largest from 120 down to `minT + 4` at which the
 * tray's cards and each bin's cards, wrapped into rows, fit the area's height. Bins share the
 * width in proportion to their cards (`binWeight`). `handRoom` is extra room under the tray's cards
 * while one of them is invited.
 */
export interface SortArea {
  width: number;
  height: number;
  compact: boolean;
  kMode: boolean;
  minT: number;
  tray: number;
  bins: readonly number[];
  handRoom?: number;
  /**
   * The narrowest each bin may be drawn (px). Absent: COMPACT_BIN_MIN_W for every bin (the shipped
   * sorts). Set for grade 3 forms: each bin keeps room for the longest word of its name.
   */
  binMins?: readonly number[];
  /** Lines a bin's name may take (grade 3 forms: 2; the head keeps room for them). Default 1. */
  headLines?: number;
}

export function sortCardSize(area: SortArea): number {
  // The widget is never wider than its own cap, however wide the area (review round 2).
  const a = { ...area, width: Math.min(area.width, SORT_MAX_WIDTH) };
  const gap = 12;
  const L = sortLayout(a.compact);
  const css = { ...L, label: binHeadHeight(L, a.headLines ?? 1, a.compact) };
  const trayBottom = L.cardsPad + (a.handRoom ?? 0);
  const binBottom = L.binBottom;
  const checkW = a.kMode ? 120 : 210;
  const trayW = a.width - css.padX - css.topGap - checkW;
  const binsW = a.width - css.padX - Math.max(0, a.bins.length - 1) * css.binsGap;
  const weights = a.bins.map(binWeight);
  const total = weights.reduce((s, w) => s + w, 0) || 1;
  const perRow = (w: number, c: number) =>
    Math.max(1, Math.floor((w - 2 * css.cardsPad + gap) / (c + gap)));
  const block = (n: number, per: number, c: number, bottom: number) => {
    const rows = Math.max(1, Math.ceil(n / per));
    return rows * c + (rows - 1) * gap + css.cardsPad + bottom;
  };
  const min = a.minT + 4;
  const fitsAt = (c: number) => {
    // The hand room goes above the cards as well as below them (they stay centred).
    const tray = block(a.tray, perRow(trayW, c), c, trayBottom) + (a.handRoom ?? 0);
    const bin = Math.max(
      0,
      ...a.bins.map(
        (n, i) =>
          css.label + block(n, perRow((binsW * (weights[i] ?? 1)) / total, c), c, binBottom) + 6,
      ),
    );
    return css.padY + tray + css.gapY + bin <= a.height;
  };
  for (let c = 120; c > min; c -= 4) if (fitsAt(c)) return c;
  return min;
}

/** The gap between find-all and odd-one-out cards (two target gaps). */
const PICK_GAP = 24;
/** The largest a find-all or odd-one-out card's picture is drawn. */
const PICK_SIZE_MAX = 184;

/**
 * Find-all and odd-one-out: the picture size (a card is 16 px larger) and the card block's width
 * for the number of rows (one to three) that makes the cards biggest in the area, beside the
 * Check button. Never under a touch target.
 */
export function pickLayout(a: {
  width: number;
  height: number;
  cards: number;
  kMode: boolean;
  minT: number;
}): { size: number; perRow: number; width: number } {
  const checkW = a.kMode ? 120 : 210;
  // The widget is never wider than its own cap, however wide the area (review round 2).
  const width = Math.min(a.width, SORT_MAX_WIDTH);
  // Root padding (24), the 40 px between cards and Check, the block's own padding (16).
  const roomW = width - 24 - 40 - checkW - 16;
  const roomH = a.height - 16 - 32;
  let best = { outer: 0, perRow: Math.max(1, a.cards) };
  for (let rows = 1; rows <= Math.min(3, Math.max(1, a.cards)); rows += 1) {
    const perRow = Math.ceil(a.cards / rows);
    const outer = Math.floor(
      Math.min(
        (roomW + PICK_GAP) / perRow - PICK_GAP,
        (roomH + PICK_GAP) / rows - PICK_GAP,
        PICK_SIZE_MAX + 16,
      ),
    );
    if (outer > best.outer) best = { outer, perRow };
  }
  const outer = Math.max(a.minT, best.outer);
  return {
    size: outer - 16,
    perRow: best.perRow,
    width: best.perRow * outer + (best.perRow - 1) * PICK_GAP + 16,
  };
}

/**
 * The room a bin's header needs for its picture and its name (32 px bold: at most about 20 px a
 * letter), with the header's padding.
 */
/** A bin name's longest word at 32 px (Andika bold: "rectangle" draws 147 px, 17 px a letter allowed) and its 8 px sides. */
export const binWordWidth = (label: string) =>
  17 * Math.max(...label.split(/\s+/).map((w) => w.length)) + 16;
export const binHeadWidth = (label: string) => BIN_ICON_PX + 8 + 20 * label.length + 16;
/** The room a name alone needs in its bin's header, on one line. */
export const binNameWidth = (label: string) => 18 * label.length + 16;
/** The narrowest a bin with a picture is drawn: the picture and its 8 px sides, a full target. */
const BIN_PICTURE_MIN_W = 96;
/** The narrowest a kindergarten bin is drawn for its picture: two shapes and their marks are wide. */
const kPictureWidth = (k: KBinPicture) =>
  k.kind === 'shapes' && k.shapes.length > 1
    ? 152
    : k.kind === 'sign'
      ? COMPACT_BIN_MIN_W
      : BIN_PICTURE_MIN_W;

/** A small card's frame: its 3 px border and 3 px padding on each side. */
const SMALL_CARD_FRAME = 12;
/** The gap between small cards in a crowded bin. */
const SMALL_BIN_GAP = 6;
/** The smallest a card is ever drawn (px across): its shape and marks stay readable. */
export const SMALL_CARD_MIN = 48;

/**
 * Card sizes for the sort layout (outer px). `full` is `sortCardSize`. The tray and each bin
 * keep one row: a second row never fits the short area, and a bin that grew a row would push the
 * layout past any area's height. A crowded tray or bin draws its cards smaller instead: `tray`
 * and `bin` (one size for every bin, so the shrink is uniform) are `full` wherever one row holds
 * the cards at that size, which is everywhere the area has room. `binWidths` are the bins'
 * widths: each has `COMPACT_BIN_MIN_W` and shares the rest in proportion to its cards.
 */
export function sortSizes(area: SortArea): {
  full: number;
  tray: number;
  bin: number;
  binWidths: number[];
} {
  const full = sortCardSize(area);
  const a = { ...area, width: Math.min(area.width, SORT_MAX_WIDTH) };
  const L = sortLayout(a.compact);
  const checkW = a.kMode ? 120 : 210;
  const trayW = a.width - L.padX - L.topGap - checkW;
  const binsW = a.width - L.padX - Math.max(0, a.bins.length - 1) * L.binsGap;
  const cards = a.bins.reduce((s, n) => s + n, 0);
  const mins = a.bins.map((_, i) => a.binMins?.[i] ?? COMPACT_BIN_MIN_W);
  const spare = Math.max(0, binsW - mins.reduce((s, m) => s + m, 0));
  const binWidths = a.bins.map((n, i) =>
    Math.floor((mins[i] as number) + (cards > 0 ? (spare * n) / cards : spare / a.bins.length)),
  );
  // Grade 3 forms (binMins set) also count the bin's 4 px border on each side, and a bin that
  // cannot hold its cards at full size draws them smaller in one unwrapped row (PR fit: five
  // cards piled in "both" wrapped a second row out of the area). Shipped sorts are unchanged.
  const edge = a.binMins ? 8 : 0;
  /** The largest card of which `n` fit one row `w` wide, `gap` apart. */
  const oneRow = (w: number, n: number, gap: number) =>
    n === 0 ? full : Math.floor((w - 2 * L.cardsPad - edge + gap) / n) - gap;
  const fit = (size: number) => Math.max(SMALL_CARD_MIN, Math.min(full, size));
  const tray = fit(oneRow(trayW, a.tray, 12));
  const binFull = Math.min(...a.bins.map((n, i) => oneRow(binWidths[i] as number, n, 12)), full);
  const small = fit(
    Math.min(...a.bins.map((n, i) => oneRow(binWidths[i] as number, n, SMALL_BIN_GAP))),
  );
  const bin = binFull >= full ? full : a.binMins ? Math.min(small, full - 4) : small;
  return { full, tray, bin, binWidths };
}

/**
 * The big-card sort's measures (`bigCards`, grade 3 quadrilaterals): 2 px root padding, the
 * tray's cards 2 px from its frame and no hand room under them, a bin's cards 2 px under its
 * frame's top and 12 px over its foot (2 px above the lip and border), and a head with room for a
 * two-line name and 4 px under it. Gaps between cards stay 12 px (24 in the tray), and the tray and
 * bins 12 px apart. Mirrored by shape-sort.css `[data-big-cards]`.
 */
export function bigSortLayout(compact: boolean) {
  const L = sortLayout(compact);
  return { ...L, padY: 4, cardsPad: 2, binBottom: 12, head: 2 * (compact ? 32 : 35) + 4 };
}

/**
 * Card sizes for a big-card sort: ONE size everywhere in every state (tray, every bin, any pile),
 * the largest up to 120 px for which the tray row and the bin row fit the height and every card in
 * one bin still fits its row beside the other bins at their minimum widths. Bins are as wide as
 * their cards need (never under `binMins`: the longest word of their name, with the head's 2 px
 * sides on this layout), sharing what is left.
 */
export function bigSortSizes(area: SortArea): {
  full: number;
  tray: number;
  bin: number;
  binWidths: number[];
} {
  const a = { ...area, width: Math.min(area.width, SORT_MAX_WIDTH) };
  const L = bigSortLayout(a.compact);
  const n = a.tray + a.bins.reduce((x, y) => x + y, 0);
  const binGap = 12;
  const trayGap = 24;
  const checkW = a.kMode ? 120 : 210;
  const trayW = a.width - L.padX - L.topGap - checkW;
  const binsW = a.width - L.padX - Math.max(0, a.bins.length - 1) * L.binsGap;
  const mins = a.bins.map((_, i) => a.binMins?.[i] ?? COMPACT_BIN_MIN_W);
  /** A bin holding `k` cards of `c` px in one row: cards, gaps, 4 px sides and its 4 px border. */
  const binNeed = (k: number, c: number) => (k === 0 ? 0 : k * c + (k - 1) * binGap + 8 + 8);
  const fits = (c: number) => {
    const tall =
      L.padY + (c + 2 * L.cardsPad) + L.gapY + (L.head + L.cardsPad + c + L.binBottom) + 6;
    if (tall > a.height) return false;
    if (n * c + (n - 1) * trayGap + 2 * L.cardsPad + 16 > trayW) return false;
    // The worst pile: every card in one bin, the others at their minimum.
    return a.bins.every((_, i) => {
      const others = mins.reduce((x, m, j) => (j === i ? x : x + m), 0);
      return Math.max(mins[i] as number, binNeed(n, c)) + others <= binsW;
    });
  };
  let full = a.minT + 4;
  for (let c = 120; c > a.minT + 4; c -= 1) {
    if (fits(c)) {
      full = c;
      break;
    }
  }
  const widths = a.bins.map((k, i) => Math.max(mins[i] as number, binNeed(k, full)));
  const spare = Math.max(0, binsW - widths.reduce((x, w) => x + w, 0));
  const binWidths = widths.map((w) => Math.floor(w + spare / Math.max(1, a.bins.length)));
  return { full, tray: full, bin: full, binWidths };
}

/** A bin's share of the row: its cards (at least one card's room, so an empty bin has a place). */
export const binWeight = (cards: number) => Math.max(1, cards);

function TickIcon() {
  return (
    <svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="14" fill="var(--color-ink)" />
      <path
        d="M9 16.5l4.5 4.5L23 11"
        fill="none"
        stroke="var(--color-paper)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default ShapeSortWidget;

import {
  type CompareLengthState,
  type FormatModel,
  formatModel,
  startOf,
} from '@number-island/engine';
import type { WidgetAction } from '@number-island/shared';
import {
  type CSSProperties,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from 'react';
import { scaledReach } from '../../interaction/snap';
import { useInteractionTrace } from '../../interaction/trace';
import { useDragToTarget } from '../../interaction/useDragToTarget';
import {
  useNarrationText,
  useReducedMotion,
  useSpeech,
  useUiPreferences,
} from '../../preferences/UiProvider';
import { MIN_TARGET_PX } from '../../tokens/tokens';
import { useWidgetDemo } from '../demo';
import { CheckButton, spriteNameKey, useAlive, useDemoPause, useSubmitGuard } from '../kit';
import { BoxEntry, enteredValues } from '../kit/BoxEntry';
import { useInviteHand } from '../kit/inviteHand';
import { LengthObject, STRING_H, StringPiece } from '../kit/LengthViews';
import { useAvailableSize } from '../kit/useAvailableSize';
import type { ConfigFor, WidgetProps } from '../types';
import './compare-length.css';

/**
 * `compare-length` (03 §5.5): two to four objects side by side from a start line, all drawn on
 * one scale (an object `length` units long is exactly `length × unit` px; its left end is
 * `offset` units right of the line until it is lined up).
 * - `longer`, `shorter`: tap the object; Check answers `choice` (`obj-<i>`). On the concrete tier
 *   a misaligned object slides: drag it to the start line (or press ← on it) to line it up.
 * - `order`: drag the numbered badges 1, 2, 3… onto the objects (or tap a badge, then an object);
 *   Check answers the lengths in badge order (`numbers`).
 * - `indirect` (MEA.07): the objects cannot move; drag the string onto each (or tap it, then the
 *   object) to lay a string along it. The strings show side by side from one line, then the child
 *   taps the longer (shorter) object.
 * - `how-much-longer`: type the difference on the pad (`number`).
 * Every response comes from the engine model (`formatModel('compare-length')`).
 *
 * Demo ops: `align {id}`, `lay-string {id}`, `highlight-difference`, plus `answer`.
 */

const OPS = ['align', 'lay-string', 'highlight-difference', 'answer'] as const;
const TRAY = 'tray';
const STRING = 'string';

type Config = ConfigFor<'compare-length'>;
type Obj = Config['objects'][number];

/**
 * Room under an invited lane for the guide's hand (it hangs about 45 px below the lane): 8+ px clear of
 * the next lane (evidence review).
 */
const HAND_ROOM = 44;
/**
 * The ring around a picked or invited object (evidence review): 6 px inside its lane, a 5 px
 * stroke, 6 px clear of the drawing on every side, and 4+ px right of the start line (it then
 * leaves the left tip of an object on the line outside). Under it 28 px of lane, so the guide's hand
 * (which starts below the ring, `RING_ZONE` px clear) points inside the object's box with its
 * fingertip 8+ px above the lane's bottom border.
 */
const RING_INSET = 6;
const RING_STROKE = 5;
const RING_PAD = 6;
const RING_BELOW = 28;
/** The ring's least gap to the start line's right edge (the line is 4 px wide). */
const RING_LINE_GAP = 4;
const RING_ZONE = 4;
/** The drawing's top in its lane, and the lane left under it (the ring and the room below). */
const ART_TOP = RING_INSET + RING_STROKE + RING_PAD;
const ART_BELOW = RING_BELOW + RING_STROKE + RING_PAD;
/** The unit tick strip under the lanes (pictorial, how-much-longer): its height and gap. */
const TICKS_H = 14;
const TICKS_GAP = 12;
/** Order: the badge slot's left edge in its lane. Indirect: the tag's. */
const BADGE_LEFT = 8;
/** Order: a badge's drop slot is a badge (the target size) and 4 px round it (evidence review). */
const SLOT_MARGIN = 4;
const TAG_LEFT = 8;
/** The largest unit (px): a short object still reads as an object, not a bar across the screen. */
const UNIT_MAX = 120;
/** Indirect: each object's tag (its colour and mark), on its lane and on its string. */
const TAG_PX = 44;
const TAG_TONES = [
  { fill: 'var(--color-coral)', edge: 'var(--color-coral-deep)', mark: 'circle' },
  { fill: 'var(--color-sea)', edge: 'var(--color-sea-dark)', mark: 'triangle' },
  { fill: 'var(--color-sunshine)', edge: 'var(--color-wood-deep)', mark: 'square' },
  { fill: 'var(--color-leaf)', edge: 'var(--color-leaf-dark)', mark: 'diamond' },
] as const;

const badgeId = (slot: number) => `slot-${slot}`;
const slotOf = (id: string) => Number(id.replace('slot-', ''));

export function CompareLengthWidget({
  config,
  tier,
  disabled,
  onResponse,
  onInteract,
  demo,
}: WidgetProps<Config>) {
  const model = formatModel('compare-length') as
    | FormatModel<'compare-length', CompareLengthState>
    | undefined;
  if (!model) throw new Error('compare-length has no engine model');
  const t = useNarrationText();
  const { say } = useSpeech();
  const { speakOnTap, ageMode, tapOnly, snapRadiusPx } = useUiPreferences();
  // The motor settings as they are now (06 §7): a press can outlive a change synced mid-gesture.
  const motor = useRef({ tapOnly, snapRadiusPx });
  motor.current = { tapOnly, snapRadiusPx };
  const reduced = useReducedMotion();
  const trace = useInteractionTrace(onInteract);
  const alive = useAlive();
  const pause = useDemoPause();
  const root = useRef<HTMLDivElement>(null);
  const avail = useAvailableSize(root);
  const [state, setState] = useState<CompareLengthState>(() => model.initialState(config));
  const [texts, setTexts] = useState<string[]>(['']);
  const [invite, setInvite] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [slide, setSlide] = useState<{ id: string; dx: number } | null>(null);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const interactive = !disabled && !demoBusy;
  const ask = config.ask;
  const apply = (a: WidgetAction) => setState((s) => model.apply(s, a));

  // ---------- layout: one scale for every object ----------
  const compact = avail !== null && avail.height < 400;
  const minTarget = MIN_TARGET_PX[ageMode];
  const typed = ask === 'how-much-longer';
  // Lanes take the height they have (evidence review: thin ribbons in a mostly empty card), from
  // the target size up to 140 px; indirect keeps room for the strings box under them.
  const nObj = config.objects.length;
  const ticks = tier === 'pictorial' || typed;
  const lanesBudget =
    (avail?.height ?? 560) -
    48 -
    (ask === 'indirect' ? nObj * TAG_PX + (nObj - 1) * 12 + 34 : 0) -
    (ticks ? TICKS_H + TICKS_GAP + 4 : 0);
  // Order: a lane holds its badge slot (a badge and 4 px round it) 4 px inside.
  const slotPx = minTarget + 2 * SLOT_MARGIN;
  const rowFloor = Math.max(compact ? minTarget : minTarget + 8, ask === 'order' ? slotPx + 8 : 0);
  const rowH = typed
    ? compact
      ? 46
      : minTarget + 8
    : Math.max(rowFloor, Math.min(140, Math.floor((lanesBudget - (nObj - 1) * 12) / nObj)));
  // The object's drawing: the lane less its ring (6 px in, 5 px stroke, 6 px clear of the
  // drawing) and the room under it. Indirect lays the string along the log, inside the ring.
  // How-much-longer has no ring (nothing is picked): the drawing takes most of the lane.
  const artH = typed ? (compact ? 38 : rowH - 12) : rowH - ART_TOP - ART_BELOW;
  // The side column's real width (Check is 114 px in K, 180 px with its word; the badge tray is
  // two badges, a 12 px gap and 10 px padding): an estimate off by a few px feeds back through
  // the measured area into the scale.
  const checkW = ageMode === 'k' ? 114 : 180;
  const sideW = Math.max(checkW, ask === 'order' ? 2 * minTarget + 32 : minTarget);
  const width = Math.max(320, (avail?.width ?? 1100) - sideW - 48);
  // Left of the start line: the ring's 11 px and 6 px of lane; in order, the badge slot first
  // (8 px in, then 18 px to the line: evidence review); in indirect, the object's tag (the same
  // tag marks its string), 10 px clear of the ring.
  const ringOut = RING_STROKE + RING_PAD;
  const lineX =
    ask === 'order'
      ? BADGE_LEFT + slotPx + 18
      : ask === 'indirect'
        ? TAG_LEFT + TAG_PX + 10 + ringOut
        : RING_INSET + ringOut + 4;
  const maxEnd = Math.max(...config.objects.map((o) => o.offset + o.length));
  // The objects use the width they have (evidence review: the ribbons used a quarter of it),
  // leaving the ring and 6 px of lane past the longest one's end.
  const tail = ringOut + RING_INSET + 8;
  const unit = Math.max(8, Math.min(UNIT_MAX, Math.floor((width - lineX - tail) / maxEnd)));
  const lanesW = Math.min(width, lineX + maxEnd * unit + tail);
  const slidable = tier === 'concrete' && !config.aligned && ask !== 'indirect';

  const nameOf = (o: Obj, i: number) =>
    t('ui.clen.object', { name: t(spriteNameKey(o.sprite)), n: i + 1 });
  const startPx = (o: Obj) => lineX + startOf(state, o.id) * unit;

  // ---------- picking and sliding ----------
  const allStrings = config.objects.every((o) => state.strings.includes(o.id));
  const pick = (o: Obj) => {
    if (!interactive) return;
    trace('tap', o.id);
    if (speakOnTap) say(spriteNameKey(o.sprite));
    setInvite(null);
    // Indirect (03 §5.5): the strings are laid along every object before the child chooses.
    if (ask === 'indirect' && !allStrings) return;
    if (ask === 'longer' || ask === 'shorter' || ask === 'indirect') {
      apply({ op: 'answer', args: { id: o.id } });
    }
  };

  const align = (o: Obj) => {
    setInvite(null);
    apply({ op: 'align', args: { id: o.id } });
  };
  /** An object the child slid to the line goes back to where it started (undo, where it sits). */
  const canSlideBack = (o: Obj) =>
    slidable && !config.aligned && o.offset > 0 && state.aligned.includes(o.id);
  const slideBack = (o: Obj) => {
    trace('undo', o.id);
    setInvite(null);
    if (speakOnTap) say(spriteNameKey(o.sprite));
    apply({ op: 'align', args: { id: o.id, remove: true } });
  };

  const drag = useRef<{ id: string; x: number; moved: boolean; pointer: number } | null>(null);
  const onObjectDown = (o: Obj, e: ReactPointerEvent) => {
    // Tap-only mode (06 §7) has no drags; ← on the keyboard still lines an object up.
    const back = canSlideBack(o);
    if (!interactive || tapOnly || !slidable || (state.aligned.includes(o.id) && !back)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = { id: o.id, x: e.clientX, moved: false, pointer: e.pointerId };
    const offsetPx = startOf(state, o.id) * unit;
    // A lined-up object slides right again, as far as where it started.
    const maxDx = back ? o.offset * unit : unit * 2;
    const move = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d || ev.pointerId !== d.pointer) return;
      // Turned tap-only mid-press: the object moves no further (and lands nowhere, below).
      if (motor.current.tapOnly) {
        setSlide(null);
        return;
      }
      const dx = Math.max(-offsetPx, Math.min(maxDx, ev.clientX - d.x));
      if (!d.moved && Math.abs(ev.clientX - d.x) < 8) return;
      if (!d.moved) {
        d.moved = true;
        trace('drag', o.id);
      }
      ev.preventDefault();
      setSlide({ id: o.id, dx });
    };
    const up = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d || ev.pointerId !== d.pointer) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      drag.current = null;
      if (!d.moved) return;
      // A cancelled gesture (the browser took the pointer back) is no drop: the object stays where
      // it was before the press, lined up or not.
      if (ev.type === 'pointercancel') {
        setSlide(null);
        trace('drop', 'none');
        return;
      }
      const dx = Math.max(-offsetPx, ev.clientX - d.x);
      setSlide(null);
      suppressClick.current = true;
      setTimeout(() => {
        suppressClick.current = false;
      }, 0);
      if (motor.current.tapOnly) {
        trace('drop', 'none');
        return;
      }
      // How near the start line counts as on it: 0.6 of a unit at the default snap distance,
      // scaled with the child's setting (06 §7), whichever way the object is moved.
      const reach = scaledReach(unit * 0.6, motor.current.snapRadiusPx);
      if (back) {
        // Pulled off the line beyond that reach: it goes back to where it started.
        if (dx > reach) {
          trace('drop', 'back');
          slideBack(o);
        } else trace('drop', 'start');
        return;
      }
      // Close to the start line: it lines up. Otherwise it slides back.
      if (Math.abs(offsetPx + dx) <= reach) {
        trace('drop', 'start');
        align(o);
      } else trace('drop', 'none');
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const suppressClick = useRef(false);

  // ---------- badges (order) and the string (indirect): drag or tap onto an object ----------
  const dnd = useDragToTarget<string, string>({
    disabled: !interactive || (ask !== 'order' && ask !== 'indirect'),
    trace,
    canPlace: (item, target) => {
      if (item === STRING) return target !== TRAY && !state.strings.includes(target);
      if (target === TRAY) return badgeHolder(item) !== '';
      return true;
    },
    onSelect: (item) => {
      if (item) setInvite(null);
      if (item && speakOnTap && item.startsWith('slot-')) {
        say('ui.clen.badge', { n: slotOf(item) + 1 });
      }
    },
    onPlace: ({ item, target }) => {
      setInvite(null);
      if (item === STRING) {
        apply({ op: 'lay-string', args: { id: target } });
        return;
      }
      const slot = slotOf(item);
      if (target === TRAY) {
        const holder = state.slots[slot];
        if (holder) apply({ op: 'place', args: { id: holder, slot: -1 } });
        return;
      }
      // A badge on an object: that object takes this place (any badge it had goes back).
      apply({ op: 'place', args: { id: target, slot } });
    },
  });
  /** The object holding a badge ('' when the badge is in the tray). */
  function badgeHolder(item: string): string {
    return state.slots[slotOf(item)] ?? '';
  }

  // ---------- answer ----------
  const values = enteredValues(texts);
  const response = typed
    ? values
      ? model.toResponse(model.apply(state, { op: 'answer', args: { value: values[0] } }))
      : null
    : ask === 'indirect' && !allStrings
      ? null
      : model.toResponse(state);
  const submit = useSubmitGuard(() => {
    if (!interactive || !response) return false;
    onResponse(response);
    return true;
  });

  // ---------- demo ----------
  const idOf = (a: WidgetAction | null) => (typeof a?.args?.id === 'string' ? a.args.id : null);
  useWidgetDemo(demo, {
    ops: OPS,
    play: async (action) => {
      setInvite(null);
      setDemoBusy(true);
      try {
        if (action.op === 'answer' && typed && typeof action.args?.value === 'number') {
          const digits = String(action.args.value);
          let text = '';
          for (const d of digits) {
            setPressedKey(d);
            text += d;
            setTexts([text]);
            await pause(320);
            if (!alive.current) return;
          }
          setPressedKey(null);
        }
        apply(action);
        const o = config.objects.find((x) => x.id === idOf(action));
        if (o && action.op !== 'answer') say(spriteNameKey(o.sprite));
        await pause(action.op === 'highlight-difference' ? 1400 : 800);
      } finally {
        if (alive.current) setDemoBusy(false);
      }
    },
    invite: (action) => {
      if (!action) return setInvite(null);
      if (action.op === 'lay-string') return setInvite(STRING);
      if (action.op === 'answer' && Array.isArray(action.args?.values)) return setInvite('slot-0');
      setInvite(idOf(action) ?? (action.op === 'answer' && typed ? 'entry' : null));
    },
  });

  // ---------- drawing ----------
  const sorted = [...config.objects].sort((a, b) => a.length - b.length);
  const shortest = sorted[0] as Obj;
  const longest = sorted[sorted.length - 1] as Obj;
  const endOf = (o: Obj) => startPx(o) + o.length * unit;

  // The guide's hand under the invited object, badge, string or answer box (kit useInviteHand).
  const { hand, rootStyle: handStyle } = useInviteHand(
    root,
    (r) => {
      if (!invite) return null;
      if (invite === STRING) return r.querySelector<HTMLElement>('.ni-clen__spool');
      if (invite === 'entry') return r.querySelector<HTMLElement>('.ni-boxentry__box');
      if (invite.startsWith('slot-'))
        return r.querySelector<HTMLElement>(`.ni-clen__badge[data-badge="${slotOf(invite)}"]`);
      // An object: its anchor (its box above the lane's bottom border), so the fingertip stays
      // 8+ px above that border (evidence review: it touched it).
      return r.querySelector<HTMLElement>(
        `.ni-clen__obj[data-id="${invite}"] > .ni-clen__hand-anchor`,
      );
    },
    invite ?? '',
  );

  const badge = (slot: number) => {
    const id = badgeId(slot);
    const p = dnd.itemProps(id, { label: t('ui.clen.badge', { n: slot + 1 }) });
    return (
      <span key={id} className="ni-clen__badge-slot">
        <span
          {...p}
          className={[p.className, 'ni-clen__badge', invite === id ? 'ni-invite' : '']
            .filter(Boolean)
            .join(' ')}
          data-badge={slot}
        >
          {/* The numeral is a glyph the guide's hand keeps clear of (kit useInviteHand). */}
          <span className="ni-btn__label">{slot + 1}</span>
        </span>
      </span>
    );
  };

  const lane = (o: Obj, i: number) => {
    const picked = state.choice === o.id;
    const slot = state.slots.indexOf(o.id);
    const left = startPx(o) + (slide?.id === o.id ? slide.dx : 0);
    const objW = o.length * unit;
    const isTarget = ask === 'order' || ask === 'indirect';
    const targetP = isTarget ? dnd.targetProps(o.id, { label: nameOf(o, i) }) : null;
    const pickable = ask === 'longer' || ask === 'shorter' || ask === 'indirect';
    return (
      <div
        key={o.id}
        className="ni-clen__lane"
        data-lane={o.id}
        // Invited: room under the lane for the guide's hand, which hangs below the object, so it never
        // reaches the next lane (evidence review).
        style={{ height: rowH, marginBottom: invite === o.id ? HAND_ROOM : undefined }}
      >
        {ask === 'indirect' ? <ObjectTag i={i} id={o.id} /> : null}
        {picked && invite !== o.id ? (
          // Picked: the ring frames the whole lane, so it encloses the whole object wherever it
          // starts, and runs along the lane's own edge where it meets the start line (evidence
          // review: a ring kept right of the line cut across an object lying on the line).
          <span
            className="ni-clen__ring-zone ni-clen__ring-zone--lane"
            style={{ inset: 6 }}
            aria-hidden="true"
          >
            <span className="ni-clen__ring ni-clen__ring--picked" style={{ inset: 0 }} />
          </span>
        ) : null}
        {targetP ? (
          <button
            type="button"
            {...targetP}
            className={[targetP.className, 'ni-clen__pad'].join(' ')}
          />
        ) : null}
        {ask === 'order' && slot >= 0 ? (
          <span className="ni-clen__placed" style={{ left: BADGE_LEFT, width: slotPx }}>
            {badge(slot)}
          </span>
        ) : null}
        {/* Where this lane's badge goes, until one is there (evidence review). */}
        {ask === 'order' && slot < 0 ? (
          <span
            className="ni-clen__placed"
            style={{ left: BADGE_LEFT, width: slotPx }}
            aria-hidden="true"
          >
            <span className="ni-clen__slot" data-slot-for={o.id} />
          </span>
        ) : null}
        <button
          type="button"
          className={[
            'ni-clen__obj',
            picked ? 'ni-clen__obj--picked' : '',
            invite === o.id ? 'ni-clen__obj--invited' : '',
            slidable && (!state.aligned.includes(o.id) || canSlideBack(o))
              ? 'ni-clen__obj--slides'
              : '',
          ]
            .filter(Boolean)
            .join(' ')}
          data-id={o.id}
          data-start={startOf(state, o.id)}
          data-length={o.length}
          aria-label={nameOf(o, i)}
          aria-pressed={pickable ? picked : undefined}
          aria-disabled={!interactive ? true : undefined}
          style={{
            left,
            width: Math.max(objW, minTarget),
            height: rowH,
            transition:
              slide?.id === o.id || reduced ? 'none' : 'left 600ms cubic-bezier(0.2, 0.8, 0.2, 1)',
          }}
          onPointerDown={(e) => onObjectDown(o, e)}
          onClick={() => {
            if (suppressClick.current) return;
            if (isTarget && dnd.selected !== null) {
              // A badge or the string is picked up: the object is where it goes.
              root.current
                ?.querySelector<HTMLElement>(`[data-lane="${o.id}"] > .ni-clen__pad`)
                ?.click();
              return;
            }
            // Tap-only play (06 §7) has no drags: a tap lines an offset rope up first; a rope on
            // the line is picked (where there is a pick), and a picked or unpickable one tapped
            // again slides back to where it started.
            if (tapOnly && slidable && interactive) {
              if (o.offset > 0 && !state.aligned.includes(o.id)) {
                trace('tap', o.id);
                if (speakOnTap) say(spriteNameKey(o.sprite));
                trace('move', o.id);
                align(o);
                return;
              }
              if (canSlideBack(o) && (!pickable || picked)) {
                trace('tap', o.id);
                slideBack(o);
                return;
              }
            }
            pick(o);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' && slidable && !state.aligned.includes(o.id) && interactive) {
              e.preventDefault();
              trace('move', o.id);
              align(o);
            } else if (e.key === 'ArrowRight' && canSlideBack(o) && interactive) {
              // → slides a lined-up object back to where it started.
              e.preventDefault();
              slideBack(o);
            }
          }}
        >
          <span className="ni-clen__hand-anchor" aria-hidden="true" />
          <span
            className="ni-clen__art"
            style={
              typed ? { width: objW } : { width: objW, alignSelf: 'flex-start', marginTop: ART_TOP }
            }
          >
            <LengthObject sprite={o.sprite} width={objW} height={artH} />
            {invite === o.id ? (
              // The ring encloses the whole drawing. Invited, its zone (the ring and 4 px round
              // it) is the control's glyph, so the guide's hand starts under the ring, never on it.
              <span
                className={['ni-clen__ring-zone', invite === o.id ? 'ni-btn__label' : '']
                  .filter(Boolean)
                  .join(' ')}
                style={{
                  inset: -(ringOut + RING_ZONE),
                  // Its left edge 4+ px right of the start line (evidence review: it crossed it).
                  left: Math.max(
                    -(ringOut + RING_ZONE),
                    lineX + 2 + RING_LINE_GAP - RING_ZONE - startPx(o),
                  ),
                }}
                aria-hidden="true"
              >
                <span
                  className={[
                    'ni-clen__ring',
                    picked ? 'ni-clen__ring--picked' : '',
                    invite === o.id ? 'ni-invite' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{ inset: RING_ZONE }}
                />
              </span>
            ) : null}
          </span>
        </button>
        {state.strings.includes(o.id) ? (
          <span
            className="ni-clen__laid"
            // Along the log, end to end, across its middle (inside its ring when picked).
            style={{ left: startPx(o), top: ART_TOP + (artH - STRING_H) / 2 }}
            data-string={o.id}
          >
            <StringPiece width={objW} />
          </span>
        ) : null}
      </div>
    );
  };

  const difference =
    state.differenceShown && endOf(longest) > endOf(shortest) ? (
      <span
        className="ni-clen__diff"
        data-diff-units={(endOf(longest) - endOf(shortest)) / unit}
        style={{
          left: endOf(shortest),
          width: endOf(longest) - endOf(shortest),
          top: config.objects.indexOf(longest) * (rowH + 12),
          height: rowH,
        }}
        aria-hidden="true"
      />
    ) : null;

  const side = (
    <div className="ni-clen__side">
      {ask === 'order' ? (
        <div className="ni-clen__badges">
          {(() => {
            const p = dnd.targetProps(TRAY, { label: t('ui.clen.badges') });
            return (
              <button type="button" {...p} className={[p.className, 'ni-clen__tray'].join(' ')} />
            );
          })()}
          <div
            className="ni-clen__badge-grid"
            // A badge invited: room under its row for the guide's hand, clear of the badge below.
            style={invite?.startsWith('slot-') ? { rowGap: 12 + HAND_ROOM } : undefined}
          >
            {config.objects.map((_, slot) =>
              state.slots[slot] ? (
                // biome-ignore lint/suspicious/noArrayIndexKey: one spot per badge
                <span key={slot} className="ni-clen__badge-gap" aria-hidden="true">
                  {slot + 1}
                </span>
              ) : (
                badge(slot)
              ),
            )}
          </div>
        </div>
      ) : null}
      {ask === 'indirect' ? (
        <span className="ni-clen__spool-slot">
          {(() => {
            const p = dnd.itemProps(STRING, { label: t('ui.clen.string') });
            return (
              <span
                {...p}
                className={[p.className, 'ni-clen__spool', invite === STRING ? 'ni-invite' : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                <SpoolIcon />
              </span>
            );
          })()}
        </span>
      ) : null}
      <CheckButton
        onPress={submit}
        disabled={!interactive || !response}
        invited={invite === 'check'}
      />
    </div>
  );

  return (
    <div
      ref={root}
      className="ni-clen"
      data-ask={ask}
      data-tier={tier}
      data-compact={compact ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
      style={{ '--unit': `${unit}px`, ...handStyle } as CSSProperties}
    >
      <div className="ni-clen__main">
        <fieldset
          className="ni-clen__lanes"
          aria-label={t('ui.widget.picture')}
          style={{ width: lanesW }}
          data-unit-px={unit}
        >
          <span className="ni-clen__line" style={{ left: lineX }} aria-hidden="true" />
          {config.objects.map(lane)}
          {difference}
          {ticks ? <UnitTicks left={lineX} units={maxEnd} unit={unit} /> : null}
        </fieldset>
        {ask === 'indirect' && state.strings.length > 0 ? (
          <div
            className="ni-clen__strings"
            style={{ width: lanesW }}
            aria-label={t('ui.clen.strings')}
            role="img"
          >
            <span className="ni-clen__line" style={{ left: lineX }} aria-hidden="true" />
            {/* One row per object, in the objects' order, each starting with that object's tag. */}
            {config.objects.map((o, i) => {
              const laid = state.strings.includes(o.id);
              return (
                <span
                  key={o.id}
                  className="ni-clen__string-row"
                  style={{ paddingLeft: lineX, height: TAG_PX }}
                  data-row={o.id}
                  data-string-row={laid ? o.id : undefined}
                >
                  <ObjectTag i={i} id={o.id} />
                  {laid ? <StringPiece width={o.length * unit} /> : null}
                </span>
              );
            })}
          </div>
        ) : null}
        {typed ? (
          <div className="ni-clen__entry">
            <BoxEntry
              texts={texts}
              active={0}
              onActive={() => {}}
              onTexts={(next) => {
                setInvite(null);
                setTexts(next);
              }}
              labels={[t('ui.widget.answer')]}
              disabled={!interactive}
              compact={compact}
              highlightedKey={pressedKey as never}
              invitedBox={invite === 'entry' ? 0 : null}
              onEnter={submit}
              onKeyTrace={(k) => trace('tap', `key-${k}`)}
            />
          </div>
        ) : null}
      </div>
      {side}
      {hand}
    </div>
  );
}

/**
 * An object's tag in `indirect`: its colour and a mark (circle, triangle, square, diamond: never
 * colour alone), at the start of its lane and of its string, so each string says whose it is.
 */
function ObjectTag({ i, id }: { i: number; id: string }) {
  const tone = TAG_TONES[i % TAG_TONES.length] as (typeof TAG_TONES)[number];
  const marks: Record<string, ReactNode> = {
    circle: <circle cx="22" cy="22" r="10" />,
    triangle: <path d="M22 10 34 32H10z" />,
    square: <rect x="12" y="12" width="20" height="20" rx="2" />,
    diamond: <path d="M22 9 35 22 22 35 9 22z" />,
  };
  return (
    <span className="ni-clen__tag" data-tag={id} data-mark={tone.mark} aria-hidden="true">
      <svg viewBox="0 0 44 44" width={TAG_PX} height={TAG_PX} focusable="false" aria-hidden="true">
        <rect
          x="2"
          y="2"
          width="40"
          height="40"
          rx="10"
          fill={tone.fill}
          stroke={tone.edge}
          strokeWidth="3"
        />
        {/* Felt: the tag's own deeper shade edges it and its paper mark (no ink outline). */}
        <g fill="var(--color-paper)" stroke={tone.edge} strokeWidth="2.5">
          {marks[tone.mark]}
        </g>
      </svg>
    </span>
  );
}

/**
 * The unit ticks under the lanes (pictorial, how-much-longer): an ink baseline from the start
 * line with a tick per unit, every fifth one longer and thicker (3 px; the others 2 px). Its own
 * strip, 12 px under the last lane and clear of the keys below (evidence review).
 */
function UnitTicks({ left, units, unit }: { left: number; units: number; unit: number }) {
  const w = units * unit;
  return (
    <span
      className="ni-clen__ticks"
      style={{ marginLeft: left - 1.5, width: w + 3, height: TICKS_H, marginTop: TICKS_GAP - 12 }}
      aria-hidden="true"
    >
      <svg width={w + 3} height={TICKS_H} focusable="false" aria-hidden="true">
        <line className="ni-clen__tick-base" x1={0} x2={w + 3} y1={1.5} y2={1.5} />
        {Array.from({ length: units + 1 }, (_, i) => (
          <line
            // biome-ignore lint/suspicious/noArrayIndexKey: one tick per unit
            key={i}
            className={i % 5 === 0 ? 'ni-clen__tick ni-clen__tick--major' : 'ni-clen__tick'}
            x1={1.5 + i * unit}
            x2={1.5 + i * unit}
            y1={0}
            y2={i % 5 === 0 ? TICKS_H : TICKS_H * 0.65}
          />
        ))}
      </svg>
    </span>
  );
}

function SpoolIcon() {
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" focusable="false">
      <rect
        x="14"
        y="12"
        width="36"
        height="40"
        rx="6"
        fill="var(--color-wood)"
        stroke="var(--color-wood-deep)"
        strokeWidth="3"
      />
      <rect x="10" y="8" width="44" height="8" rx="4" fill="var(--color-wood-deep)" />
      <rect x="10" y="48" width="44" height="8" rx="4" fill="var(--color-wood-deep)" />
      <path
        d="M16 22h32M16 28h32M16 34h32M16 40h32"
        stroke="var(--color-ink-soft)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M48 36c8 2 10 10 4 16"
        fill="none"
        stroke="var(--color-ink-soft)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default CompareLengthWidget;

import {
  type ClockReadState,
  formatModel,
  hourAngle,
  isDaylight,
  minuteAngle,
  readChoiceIds,
} from '@number-island/engine';
import type { WidgetAction } from '@number-island/shared';
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { paint } from '../../art/core/paint';
import { useInteractionTrace } from '../../interaction/trace';
import { useNarrationText, useSpeech, useUiPreferences } from '../../preferences/UiProvider';
import { HandPointerIcon } from '../../primitives/icons';
import { MIN_TARGET_PX, TARGET_GAP_PX } from '../../tokens/tokens';
import { useWidgetDemo } from '../demo';
import {
  CheckButton,
  CLOCK,
  ClockFace,
  faceTime,
  NumberPadKeys,
  ObjectSprite,
  type PadBox,
  PadBoxView,
  type PadKey,
  PickCard,
  polarPoint,
  spriteNameKey,
  useAlive,
  useDemoPause,
  useInviteHand,
  usePadEntry,
  useRoomy,
  useSubmitGuard,
  useWidgetRoom,
} from '../kit';
import { ClockLens, handPositions, LensRing, lensLeader } from '../kit/ClockLens';
import type { ConfigFor, WidgetProps } from '../types';
import './clock-read.css';

/**
 * `clock-read` (03 §5.5, pictorial): what time does the clock show? The face draws both hands
 * from the item's one time (geared: at 3:30 the short hand is halfway between 3 and 4).
 * `digital-pad` types `_ _ : _ _` on the number pad (both minute digits, so 3:05 is never 3:50)
 * and answers `numbers [h, m]`; `pick` taps one of the options (#84's hour picks: `opt-<h>`,
 * spoken as numbers; time options are spoken as times); `ampm` picks a.m. or p.m. Every response
 * is built by the engine model.
 *
 * Demo ops: `point-hour`, `point-minute` (the guide points at the hand, which lights up),
 * `count-fives {to}` (the long hand's way round is counted by fives, each spoken), and `answer`.
 */

const OPS = ['point-hour', 'point-minute', 'count-fives', 'answer'] as const;
const KEY_MS = 340;
/** The face's diameter: 284 px, and larger where the area is roomy (kit `useRoomy`). */
const FACE_PX = 284;
const FACE_ROOMY_PX = 388;
const FACE_LENS_PX = 268;
const HAND_PX = 56;
/**
 * The minute lens (K02 slice 6b, `lens`): its diameter, so a minute tick in it is at least 23 px
 * from the next (`lensTickSpacing`; the face's own are 13 px apart at 284 px).
 */
export const LENS_PX = 164;
export const LENS_ROOMY_PX = 196;

type Config = ConfigFor<'clock-read'>;
type Option = { id: string; label: string; speak?: string };

/**
 * The typed-time pad's height with kindergarten keys: four rows of 80 px keys, each with its 4 px
 * ledge, 12 px apart (kit `ni-padarea--compact`): 372 px. In a landscape area shorter than this
 * (960 × 600's, 366 px) the keys are 78 px, the owner's named exception (06 §4); wherever the area
 * holds this pad (1024 × 768 and up), they stay 80 px.
 */
export const K_PAD_TALL_PX = 4 * (MIN_TARGET_PX.k + 4) + 3 * TARGET_GAP_PX;

const BOXES: PadBox[] = [
  { id: 'hours', maxDigits: 2 },
  { id: 'minutes', maxDigits: 2, exactDigits: true },
];

const isNumber = (s: string) => /^\d+$/.test(s);
const isTimeLabel = (s: string) => /^\d{1,2}:\d{2}$/.test(s);

/**
 * The sky of the a.m. / p.m. clue (TIM.05): the sun over the sea in daylight, the moon and stars
 * in the dark. It stands beside the scene (`ampm.scene`: a daily event such as breakfast or
 * bedtime, drawn and named), which is what tells a child the half of the day; the sky agrees
 * with it. A named picture, with no action.
 */
function SkyClue({ day, label }: { day: boolean; label: string }) {
  return (
    <svg
      className="ni-cread__sky"
      data-sky={day ? 'day' : 'night'}
      role="img"
      aria-label={label}
      viewBox="0 0 160 96"
      width={160}
      height={96}
      focusable="false"
    >
      <rect
        x="1.5"
        y="1.5"
        width="157"
        height="93"
        rx="14"
        fill={paint(day ? 'sky-light' : 'ink')}
        // Felt: the day sky's own deeper blue as its edge; the night sky needs none (no ink outline).
        stroke={day ? paint('sea-deep') : 'none'}
        strokeWidth={3}
      />
      {day ? (
        <g>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return (
              <line
                // biome-ignore lint/suspicious/noArrayIndexKey: the sun's rays are positional
                key={i}
                x1={80 + Math.cos(a) * 26}
                y1={42 + Math.sin(a) * 26}
                x2={80 + Math.cos(a) * 34}
                y2={42 + Math.sin(a) * 34}
                stroke={paint('sun-deep')}
                strokeWidth={4}
                strokeLinecap="round"
              />
            );
          })}
          <circle
            cx="80"
            cy="42"
            r="19"
            fill={paint('sunshine')}
            stroke={paint('sun-deep')}
            strokeWidth={2.5}
          />
          <path
            d="M3 78Q30 70 56 78T108 78T157 78L157 86Q157 93 150 93L10 93Q3 93 3 86Z"
            fill={paint('sea-deep')}
          />
        </g>
      ) : (
        <g>
          <path
            d="M96 22A24 24 0 1 0 110 62A19 19 0 1 1 96 22Z"
            fill={paint('paper')}
            stroke={paint('paper')}
            strokeWidth={1}
            strokeLinejoin="round"
          />
          {[
            [34, 26, 3.2],
            [52, 58, 2.6],
            [128, 30, 2.8],
            [136, 66, 3.2],
            [28, 72, 2.4],
          ].map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={paint('sunshine')} />
          ))}
        </g>
      )}
    </svg>
  );
}

export function ClockReadWidget({
  config,
  tier,
  disabled,
  onResponse,
  onInteract,
  demo,
}: WidgetProps<Config>) {
  const t = useNarrationText();
  const { say, sayNumber } = useSpeech();
  const { speakOnTap } = useUiPreferences();
  const trace = useInteractionTrace(onInteract);
  const [roomy, areaRef] = useRoomy();
  // Beside a lens the small room draws the face at 268 px, the least that keeps its numbers at
  // 32 px (ClockFace): the lens reads the minutes.
  const facePx = roomy ? FACE_ROOMY_PX : config.lens ? FACE_LENS_PX : FACE_PX;
  const alive = useAlive();
  const pause = useDemoPause();
  const model = formatModel('clock-read');
  const pad = usePadEntry(BOXES);
  const [state, setState] = useState<ClockReadState>(
    () => model?.initialState(config) as ClockReadState,
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const [choice, setChoice] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [pressedKey, setPressedKey] = useState<PadKey | null>(null);
  const [invite, setInvite] = useState<WidgetAction | null>(null);
  const interactive = !disabled && !demoBusy;
  const time = faceTime(config.time.h, config.time.m);

  const options: Option[] = config.ampm
    ? [
        { id: 'am', label: t('ui.clock.am') },
        { id: 'pm', label: t('ui.clock.pm') },
      ]
    : (config.options ?? []);
  const isPick = config.input === 'pick';

  const speakOption = (o: Option) => {
    if (o.speak) say(o.speak);
    else if (config.ampm) say(o.id === 'am' ? 'ui.clock.am' : 'ui.clock.pm');
    else if (isNumber(o.label)) sayNumber(Number(o.label));
    else if (isTimeLabel(o.label)) say('ui.clock.time', { time: o.label });
  };

  const pick = (o: Option) => {
    if (!interactive) return;
    trace('tap', o.id);
    if (speakOnTap) speakOption(o);
    setInvite(null);
    setChoice(o.id);
  };

  const onKey = (key: PadKey) => {
    if (!interactive || key === '.') return;
    trace('tap', `key-${key}`);
    setInvite(null);
    pad.type(key);
  };

  const apply = (action: WidgetAction) => {
    const prev = stateRef.current;
    if (!model) return prev;
    const next = model.apply(prev, action) as ClockReadState;
    stateRef.current = next;
    setState(next);
    return next;
  };

  const submit = useSubmitGuard(() => {
    if (!interactive || !model) return false;
    const action: WidgetAction | null = isPick
      ? choice
        ? { op: 'answer', args: { id: choice } }
        : null
      : pad.complete
        ? { op: 'answer', args: { values: pad.values as number[] } }
        : null;
    if (!action) return false;
    const r = model.toResponse(model.apply(model.initialState(config), action));
    if (!r) return false;
    onResponse(r);
    return true;
  });

  // ---------- demo mode (03 §6.3) ----------

  useWidgetDemo(demo, {
    ops: OPS,
    play: async (action) => {
      if (!model) return;
      setDemoBusy(true);
      setInvite(null);
      try {
        if (action.op === 'point-hour' || action.op === 'point-minute') {
          apply(action);
          await pause(1300);
        } else if (action.op === 'count-fives') {
          const next = model.apply(stateRef.current, action) as ClockReadState;
          const to = next.fives;
          if (to === null) return;
          for (let k = 5; k <= to; k += 5) {
            apply({ op: 'count-fives', args: { to: k } });
            sayNumber(k);
            await pause(450);
            if (!alive.current) return;
          }
          await pause(400);
        } else if (action.op === 'answer') {
          const next = apply(action);
          const r = model.toResponse(next);
          if (r?.kind === 'choice') {
            setChoice(r.id);
            await pause(500);
          } else if (r?.kind === 'numbers') {
            pad.setTexts(BOXES.map(() => ''));
            const [h, m] = r.values as [number, number];
            const list: [number, string][] = [
              [0, String(h)],
              [1, String(m).padStart(2, '0')],
            ];
            for (const [i, text] of list) {
              pad.setActive(i);
              let typed = '';
              for (const ch of text.split('') as PadKey[]) {
                setPressedKey(ch);
                await pause(KEY_MS);
                if (!alive.current) return;
                typed += ch;
                const texts = [...pad.textsRef.current];
                texts[i] = typed;
                pad.setTexts(texts);
              }
              setPressedKey(null);
            }
            await pause(KEY_MS);
          }
        }
      } finally {
        if (alive.current) {
          setPressedKey(null);
          setDemoBusy(false);
        }
      }
    },
    invite: (action) => setInvite(action),
  });

  // ---------- render ----------

  const pointed =
    invite?.op === 'point-hour' ? 'hour' : invite?.op === 'point-minute' ? 'minute' : state.pointed;
  // The guide's hand rests on the middle of the hand being pointed at.
  const handAt = (() => {
    if (!pointed) return null;
    const deg = pointed === 'hour' ? hourAngle(time) : minuteAngle(time);
    const len = pointed === 'hour' ? CLOCK.hourLen : CLOCK.minuteLen;
    const p = polarPoint(len * 0.62, deg);
    const k = facePx / 200;
    return { left: facePx / 2 + p.x * k - HAND_PX * 0.42, top: facePx / 2 + p.y * k - 8 };
  })();
  const invitedId =
    invite?.op === 'answer' && typeof invite.args?.id === 'string' ? invite.args.id : null;
  const invitedBox = invite?.op === 'answer' && !isPick ? pad.active : -1;
  // The guide's hand for a child step (kit `useInviteHand`): under the invited choice or typed box. The
  // demo's point-hour / point-minute hand above is different: it rests ON a hand of the clock.
  const rootRef = useRef<HTMLDivElement | null>(null);
  // An area too short for the kindergarten pad (K_PAD_TALL_PX): its keys take the exception.
  const room = useWidgetRoom(rootRef);
  const padTight = room !== null && room.height < K_PAD_TALL_PX;
  const invitedBoxId = invitedBox >= 0 ? (BOXES[invitedBox]?.id ?? '') : '';
  const { hand: inviteHand, rootStyle: handRootStyle } = useInviteHand(
    rootRef,
    (root) =>
      invitedId !== null
        ? ([...root.querySelectorAll<HTMLElement>('.ni-cread__options .ni-pick')].find(
            (el) => el.dataset.id === invitedId,
          ) ?? null)
        : invitedBoxId !== ''
          ? root.querySelector<HTMLElement>(`.ni-padbox[data-box="${invitedBoxId}"]`)
          : null,
    invitedId !== null ? `option:${invitedId}` : invitedBoxId !== '' ? `box:${invitedBoxId}` : '',
  );
  // A face with the lens (TIM.03) says where its hands point, as a child sees them; never the
  // time (review R1: a screen-reader child must be able to read the hands to answer).
  const label = config.lens ? handPositions(time, t) : t('ui.widget.picture');
  const fives = state.fives !== null && state.fives > 0 ? { from: 0, to: state.fives } : null;

  // The lens's leader, from the face and lens as laid out (in the root's own px, whatever scale
  // the page draws the widget at).
  const lensRef = useRef<HTMLDivElement | null>(null);
  const [leaderPath, setLeaderPath] = useState<string | null>(null);
  const placeLeader = () => {
    const root = rootRef.current;
    const lensEl = lensRef.current;
    const dial = root?.querySelector<SVGSVGElement>('.ni-cread__face .ni-clock');
    if (!root || !lensEl || !dial) return;
    const r = root.getBoundingClientRect();
    const k = root.offsetWidth > 0 ? r.width / root.offsetWidth : 1;
    const f = dial.getBoundingClientRect();
    const l = lensEl.getBoundingClientRect();
    const d = lensLeader(
      time,
      {
        fx: (f.left - r.left + f.width / 2) / k,
        fy: (f.top - r.top + f.width / 2) / k,
        scale: f.width / k / 200,
      },
      {
        lx: (l.left - r.left + l.width / 2) / k,
        ly: (l.top - r.top + l.height / 2) / k,
        lr: l.width / k / 2,
      },
    );
    setLeaderPath((old) => (old === d ? old : d));
  };
  useLayoutEffect(() => {
    if (!config.lens) return;
    placeLeader();
    const root = rootRef.current;
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(placeLeader);
    if (root) ro?.observe(root);
    return () => ro?.disconnect();
  });

  const face = (
    <div className="ni-cread__face" style={{ width: facePx } as CSSProperties}>
      <ClockFace
        t={time}
        numerals={config.numerals}
        size={facePx}
        highlight={pointed}
        fives={fives}
        label={label}
      >
        {config.lens ? <LensRing t={time} /> : null}
      </ClockFace>
      {handAt ? (
        <span
          className="ni-hand ni-cread__hand"
          style={handAt}
          data-pointing={pointed ?? undefined}
        >
          <HandPointerIcon />
        </span>
      ) : null}
    </div>
  );
  // The minute lens stands to the right of the face: its own column beside a pick, above the
  // boxes beside the pad (the 960 × 600 room holds no fourth column). The leader is drawn from
  // where the face and the lens are laid out (measured), out from the ring and round the outside
  // of the rim, so it never crosses the face.
  const lensPx = roomy ? LENS_ROOMY_PX : LENS_PX;
  const lens = config.lens ? (
    <div className="ni-cread__lens" ref={lensRef}>
      <ClockLens t={time} size={lensPx} label={t('ui.clock.lens')} />
    </div>
  ) : null;
  const leader = config.lens ? (
    <span className="ni-cread__leader" aria-hidden="true">
      <svg focusable="false" aria-hidden="true">
        {leaderPath ? (
          <path
            d={leaderPath}
            fill="none"
            stroke={paint('wood-deep')}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
      </svg>
    </span>
  ) : null;

  if (isPick) {
    const ids = readChoiceIds(config);
    return (
      <div
        className="ni-cread"
        data-input="pick"
        data-tier={tier}
        data-disabled={disabled ? 'true' : undefined}
        ref={(el) => {
          rootRef.current = el;
          areaRef.current = el;
        }}
        data-roomy={roomy ? 'true' : undefined}
        data-lens={config.lens ? 'true' : undefined}
        style={handRootStyle}
      >
        {face}
        {lens}
        <div className="ni-cread__answer">
          {config.ampm ? (
            <div className="ni-cread__clue">
              <span
                className="ni-cread__scene"
                data-scene={config.ampm.scene}
                role="img"
                aria-label={t(spriteNameKey(`event-${config.ampm.scene}`))}
              >
                <ObjectSprite sprite={`event-${config.ampm.scene}`} />
              </span>
              <SkyClue
                day={isDaylight(config.time.h)}
                label={t(isDaylight(config.time.h) ? 'ui.clock.sky-day' : 'ui.clock.sky-night')}
              />
            </div>
          ) : null}
          <fieldset
            className="ni-cread__options"
            aria-label={t('ui.widget.choices')}
            disabled={!interactive}
            style={{ '--cols': Math.min(options.length, 2) } as CSSProperties}
          >
            {options
              .filter((o) => ids.includes(o.id))
              .map((o) => (
                <span key={o.id} className="ni-cread__slot">
                  <PickCard
                    label={o.label}
                    selected={choice === o.id}
                    highlighted={invitedId === o.id}
                    variant={isNumber(o.label) || isTimeLabel(o.label) ? 'numeral' : 'word'}
                    data-id={o.id}
                    onPress={() => pick(o)}
                  >
                    {isNumber(o.label) || isTimeLabel(o.label) ? (
                      <span className="ni-pick__numeral">{o.label}</span>
                    ) : (
                      <span>{o.label}</span>
                    )}
                  </PickCard>
                </span>
              ))}
          </fieldset>
          <CheckButton onPress={submit} disabled={!interactive || choice === null} />
        </div>
        {leader}
        {inviteHand}
      </div>
    );
  }

  const box = (i: number) => {
    const b = BOXES[i] as PadBox;
    return (
      <PadBoxView
        box={b}
        text={pad.texts[i] ?? ''}
        label={t(b.id === 'hours' ? 'ui.clock.hours' : 'ui.clock.minutes')}
        active={pad.active === i}
        invited={invitedBox === i}
        disabled={!interactive}
        onPress={() => {
          trace('tap', `box-${b.id}`);
          pad.setActive(i);
        }}
      />
    );
  };

  return (
    <div
      className="ni-cread"
      data-input="digital-pad"
      data-tier={tier}
      data-disabled={disabled ? 'true' : undefined}
      ref={(el) => {
        rootRef.current = el;
        areaRef.current = el;
      }}
      data-roomy={roomy ? 'true' : undefined}
      data-pad-tight={padTight ? 'true' : undefined}
      data-lens={config.lens ? 'true' : undefined}
      style={handRootStyle}
    >
      {face}
      <div className="ni-cread__answer">
        {lens}
        <div className="ni-cread__boxes">
          {box(0)}
          <span className="ni-padbox__sep" aria-hidden="true">
            :
          </span>
          {box(1)}
        </div>
        <CheckButton onPress={submit} disabled={!interactive || !pad.complete} />
      </div>
      <div className="ni-padarea ni-padarea--compact">
        <NumberPadKeys
          onKey={onKey}
          onEnter={submit}
          disabled={!interactive}
          highlighted={pressedKey}
        />
      </div>
      {leader}
      {inviteHand}
    </div>
  );
}

export default ClockReadWidget;

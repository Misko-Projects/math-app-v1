// time.elapsed (03 §5.3, K02 slice 6b): elapsed time on a 12-hour clock, in five-minute steps.
// TIM.06 stays within the hour (the end is at most the next o'clock); TIM.07 crosses one hour and
// finds a duration, an end or a start time.
//
// - number-line-jump (`unknown: duration`): a timeline one hour long in minutes after the start's
//   hour (`timelineWindow`): the hour itself within it, a window round the start and end that
//   holds the o'clock across it (so 12 spaces of 5 minutes, ≥ 22 px apart at 960 × 600; durations
//   up to `TIMELINE_ACROSS_MAX` there). `clockHour` labels only the hours ("3:00", "4:00"); the
//   start and end carry dots and the child hops from one to the other, then types the total jump.
//   The answer is never a label: the only labels are o'clock times.
// - clock-set (`unknown: end` or `start`): the hands start at the time told and the child turns
//   them on (`elapsed`) or back (`elapsed.before`) by the minutes told; no digital readout.
// - number-pad (`unknown: duration`): the prompt tells the two times; minutes are typed, the pad
//   prints the unit. The two times are written as an expression (#239) when the bound prompt
//   says them, never the minutes between.
//
// Times are face times, h 1–12: 12:50 and 25 minutes is 1:15 (noon and midnight are never named).

import type { LessonStep, ResponseValue } from '@number-island/shared';
import {
  asNum,
  asStr,
  correctFromAnswer,
  finish,
  type PartialOutput,
  pickVars,
  promptSays,
  sampleAll,
} from '../common';
import type { BuildContext, GeneratorDef, GeneratorOutput } from '../types';
import { timeText } from './face';

const UNKNOWNS = ['duration', 'end', 'start'] as const;
const SPANS = ['within', 'across'] as const;

/** The jumps a timeline offers: five minutes, ten, a quarter hour and a half hour. */
export const ELAPSED_JUMPS: readonly number[] = [5, 10, 15, 30];
/** The longest duration: across the hour the end stays before the second hour after the start's. */
export const ELAPSED_MINUTES_MAX = 115;

/** The longest duration across the hour a one-hour timeline shows with room round its ends. */
export const TIMELINE_ACROSS_MAX = 50;

/**
 * The one-hour stretch of a timeline, in minutes after the start's hour: the hour itself within
 * it; across it, the start less half the spare time (in fives), so the start, the end and the
 * o'clock between them all lie on it.
 */
export function timelineWindow(m: number, minutes: number): { min: number; max: number } {
  if (m + minutes <= 60) return { min: 0, max: 60 };
  const lo = Math.max(0, m - Math.floor((60 - minutes) / 10) * 5);
  return { min: lo, max: lo + 60 };
}

/** The face time `minutes` after (or before, when negative) `h:m`, h 1–12. */
export function addMinutes(h: number, m: number, minutes: number): { h: number; m: number } {
  const t = ((((h % 12) * 60 + m + minutes) % 720) + 720) % 720;
  const hh = Math.floor(t / 60);
  return { h: hh === 0 ? 12 : hh, m: t % 60 };
}

/** Whether a start `m` and duration fit the span (within: end ≤ the next o'clock; across: past it). */
export function spanFits(span: string, m: number, minutes: number): boolean {
  const end = m + minutes;
  if (span === 'within') return end <= 60;
  if (span === 'across') return end > 60 && end < 120;
  return false;
}

/**
 * The hops the worked solution makes from `m` (minutes after the hour) over `minutes`: the
 * biggest offered jump that does not pass the next o'clock, up to it, then the biggest that does
 * not pass the end. Within the hour the first leg is the whole duration.
 */
export function elapsedHops(m: number, minutes: number): number[] {
  const out: number[] = [];
  const legs = m + minutes > 60 ? [60 - m, m + minutes - 60] : [minutes];
  for (const leg of legs) {
    let left = leg;
    while (left > 0) {
      const room = left;
      const j = [...ELAPSED_JUMPS].reverse().find((x) => x <= room) ?? 5;
      out.push(j);
      left -= j;
    }
  }
  return out;
}

/**
 * Where the long hand stops on each step of a worked turn of `minutes` from minute `from`, on
 * (clockwise) or back: steps of at most 30 minutes, so each drag turns exactly its step.
 */
export function minuteTurns(from: number, minutes: number, back = false): number[] {
  const out: number[] = [];
  let at = from;
  for (let left = minutes; left > 0; ) {
    const step = Math.min(30, left);
    at = (((at + (back ? -step : step)) % 60) + 60) % 60;
    out.push(at);
    left -= step;
  }
  return out;
}

/** "Subtracting the clock readings as numbers": 3:50 to 4:10 is 410 − 350 = 60 (MC.elapsed-hundred). */
export function hundredDifference(h: number, m: number, minutes: number): number {
  const end = addMinutes(h, m, minutes);
  const endH = end.h < h ? end.h + 12 : end.h;
  return endH * 100 + end.m - (h * 100 + m);
}

const say = (
  key: string,
  vars: Record<string, string | number>,
  action?: LessonStep['action'],
): LessonStep =>
  action ? { actor: 'demo', say: key, vars, action } : { actor: 'demo', say: key, vars };

export const timeElapsed: GeneratorDef = {
  id: 'time.elapsed',
  formats: ['number-line-jump', 'clock-set', 'number-pad'],
  params: {
    h: { type: 'int', default: { kind: 'int', min: 1, max: 12 }, doc: 'the start hour (1–12)' },
    m: {
      type: 'int',
      default: { kind: 'int', min: 0, max: 55, step: 5 },
      doc: 'the start minute (0–55, a multiple of 5)',
    },
    minutes: {
      type: 'int',
      default: { kind: 'int', min: 5, max: 55, step: 5 },
      doc: `the time that passes (5–${ELAPSED_MINUTES_MAX}, a multiple of 5)`,
    },
    span: {
      type: 'string',
      values: [...SPANS],
      default: { kind: 'const', value: 'within' },
      doc: 'within the hour (the end at most the next o’clock) or across it',
    },
    unknown: {
      type: 'string',
      values: [...UNKNOWNS],
      // Templates always set it; the choice lets every format build from defaults.
      default: { kind: 'choice', values: [...UNKNOWNS] },
      doc: 'duration (number-line-jump, number-pad), end or start (clock-set)',
    },
  },
  derived: ['end'],
  features: {
    crossHour: { weight: 0.6, doc: 'the time passes an o’clock' },
    'unknown.start': { weight: 0.6, doc: 'find the start: count back' },
    'minutes.per15': { weight: 0.2, doc: '(minutes − 5) / 15' },
  },
  narration: [
    'gen.time.elapsed.start',
    'gen.time.elapsed.to-hour',
    'gen.time.elapsed.count-to-hour',
    'gen.time.elapsed.hop-on',
    'gen.time.elapsed.total',
    'gen.time.elapsed.long-hand-on',
    'gen.time.elapsed.long-hand-back',
    'gen.time.elapsed.ends',
    'gen.time.elapsed.starts',
  ],
  sample: (spec, rng) => sampleAll(spec, rng),
  derive(p) {
    const e = addMinutes(asNum(p.h), asNum(p.m), asNum(p.minutes));
    return { end: e.h * 100 + e.m };
  },
  accepts(p, t) {
    const h = asNum(p.h);
    const m = asNum(p.m);
    const minutes = asNum(p.minutes);
    const unknown = asStr(p.unknown);
    if (!Number.isInteger(h) || h < 1 || h > 12) return false;
    if (!Number.isInteger(m) || m < 0 || m > 55 || m % 5 !== 0) return false;
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > ELAPSED_MINUTES_MAX) return false;
    if (minutes % 5 !== 0 || !spanFits(asStr(p.span), m, minutes)) return false;
    if (t.format === 'clock-set') return unknown === 'end' || unknown === 'start';
    if (t.format === 'number-line-jump' && m + minutes > 60 && minutes > TIMELINE_ACROSS_MAX) {
      return false;
    }
    return unknown === 'duration';
  },
  build(ctx: BuildContext): GeneratorOutput {
    const { params, template: t } = ctx;
    const h = asNum(params.h);
    const m = asNum(params.m);
    const minutes = asNum(params.minutes);
    const unknown = asStr(params.unknown);
    const end = addMinutes(h, m, minutes);
    const across = m + minutes > 60;
    const vars = pickVars(t, {
      start: timeText(h, m),
      end: timeText(end.h, end.m),
      minutes,
      hour: h,
    });
    const math = {
      crossHour: across ? 1 : 0,
      'unknown.start': unknown === 'start' ? 1 : 0,
      'minutes.per15': (minutes - 5) / 15,
    };
    let p: PartialOutput;
    if (t.format === 'number-line-jump') {
      const allowedJumps = [...ELAPSED_JUMPS];
      p = {
        params,
        vars,
        math,
        widget: {
          format: 'number-line-jump',
          ...timelineWindow(m, minutes),
          ticksEvery: 5,
          labelsEvery: 60,
          start: m,
          goal: 'difference',
          target: m + minutes,
          allowedJumps,
          path: 'timeline',
          thenAsk: 'total-jump',
          unit: 'min',
          clockHour: h,
        },
        answer: {
          kind: 'state',
          checker: 'jumps.reach',
          target: { start: m, target: m + minutes, allowedJumps, value: minutes },
        },
        nudge: [{ op: 'highlight', args: { at: m } }],
        highlight: [{ op: 'highlight', args: { at: m } }],
      };
    } else if (t.format === 'clock-set') {
      const before = unknown === 'start';
      const from = before ? end : { h, m };
      const target = before ? { h, m } : end;
      p = {
        params,
        vars,
        math,
        widget: {
          format: 'clock-set',
          target,
          start: from,
          precision: 5,
          showDigital: false,
          prompt: 'elapsed',
          elapsed: before ? { from, minutes, before: true } : { from, minutes },
        },
        answer: { kind: 'state', checker: 'clock.time', target },
        nudge: [{ op: 'highlight-hand', args: { hand: 'minute' } }],
      };
    } else if (t.format === 'number-pad') {
      p = {
        params,
        vars,
        math,
        widget: {
          format: 'number-pad',
          // The two times the bound prompt says, as written (#239): never the minutes between.
          stimulus:
            promptSays(t, 'start') && promptSays(t, 'end')
              ? {
                  kind: 'expression',
                  expr: {
                    tokens: [
                      { t: 'time', h, m },
                      { t: 'time', h: end.h, m: end.m },
                    ],
                  },
                }
              : { kind: 'none' },
          blanks: [{ id: 'x', maxDigits: 3 }],
          unit: 'min',
        },
        answer: { kind: 'number', value: minutes },
      };
    } else {
      throw new Error(`time.elapsed cannot build ${t.format}`);
    }
    return finish(timeElapsed, ctx, p);
  },
  exampleCorrect(out): ResponseValue {
    const a = out.answer;
    if (a.kind !== 'state') return correctFromAnswer(a);
    const w = out.widget;
    if (w.format === 'clock-set') return { kind: 'state', value: { h: w.target.h, m: w.target.m } };
    const m = asNum(out.params.m);
    const minutes = asNum(out.params.minutes);
    return { kind: 'state', value: { jumps: elapsedHops(m, minutes), value: minutes } };
  },
  solution(out): LessonStep[] {
    // Steps before the last name no number: the worked-step hint (level 4) plays them, and a hop
    // or a turn can be the whole duration.
    const w = out.widget;
    const m = asNum(out.params.m);
    const minutes = asNum(out.params.minutes);
    const across = m + minutes > 60;
    if (w.format === 'clock-set') {
      const before = w.elapsed?.before === true;
      const { h: th, m: tm } = w.target;
      // The long hand turns the whole way, at most half round a step (a drag turns under a full
      // turn), so an hour or more shows as a full turn and the short hand follows it.
      const dir = before ? 'ccw' : 'cw';
      const turns = minuteTurns(w.start.m, minutes, before);
      return [
        ...turns.map((to) =>
          say(
            before ? 'gen.time.elapsed.long-hand-back' : 'gen.time.elapsed.long-hand-on',
            {},
            { op: 'drag-minute', args: { to, dir } },
          ),
        ),
        say(
          before ? 'gen.time.elapsed.starts' : 'gen.time.elapsed.ends',
          { time: timeText(th, tm) },
          { op: 'drag-hour', args: { to: th } },
        ),
      ];
    }
    if (w.format === 'number-line-jump') {
      const hops = elapsedHops(m, minutes);
      const firstLeg = across ? 60 - m : minutes;
      let at = 0;
      const steps: LessonStep[] = [
        say('gen.time.elapsed.start', {}, { op: 'highlight', args: { at: m } }),
      ];
      for (const by of hops) {
        const reachesHour = across && at + by === firstLeg;
        steps.push(
          say(
            reachesHour ? 'gen.time.elapsed.to-hour' : 'gen.time.elapsed.hop-on',
            {},
            {
              op: 'hop',
              args: { by },
            },
          ),
        );
        at += by;
      }
      return [...steps, say('gen.time.elapsed.total', { minutes }, { op: 'label-landing' })];
    }
    const steps: LessonStep[] = across ? [say('gen.time.elapsed.count-to-hour', {})] : [];
    return [
      ...steps,
      say('gen.time.elapsed.total', { minutes }, { op: 'answer', args: { value: minutes } }),
    ];
  },
};

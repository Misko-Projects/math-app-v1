// The Rhythm Orchard's per-fact pacing (05 §4 W12; 04 §6.5). The waiting fruit sways to a slow
// beat, and the beat meets the child: its period follows this child's own recent pace on the fact
// on screen, else on the skill, else the content's fluency median (× 1.5 for K, 04 §3). It is
// set when a question appears and never changes while it is open. It changes nothing else: not
// what is right, not the fruit, not the words, not what is recorded (latency is measured silently
// by the runner as everywhere). It reads the attempt log; nothing new is stored. Framework-free.

import type { AnyEventEnvelope, AttemptPayload, SkillGraph } from '@number-island/shared';

/** The fastest and slowest beat, ms per sway (there and back): 0.67 Hz to 0.33 Hz. */
export const BEAT_MIN_MS = 1500;
export const BEAT_MAX_MS = 3000;
/** A typical answer spans three sways. */
const SWAYS_PER_ANSWER = 3;
/** The child's last correct first tries on one fact, and on one skill, that set the pace. */
const FACT_WINDOW = 5;
const SKILL_WINDOW = 10;
/** Fewer samples than this is no pace yet. */
const MIN_SAMPLES = 2;
/** A question of a skill without a fluency median (a review in the request): abstract expected latency (04 §7a). */
const FALLBACK_MS = 8000;
const K_FACTOR = 1.5;

type Params = Readonly<Record<string, number | string | boolean>>;

/**
 * The fact a question asks, whatever the skill or template: `3 + 4` and `4 + 3` are one fact (and
 * `3 × 4`, `4 × 3`); a difference or a quotient keeps its order. Null for a question that is not a
 * two-number fact.
 */
export function factKey(params: Params): string | null {
  const { a, b } = params;
  if (typeof a !== 'number' || typeof b !== 'number') return null;
  const op = typeof params.op === 'string' ? params.op : '×';
  const unknown = typeof params.unknown === 'string' ? params.unknown : 'result';
  const turns = op === '+' || op === '×' || op === '*' || op === 'x';
  // A third factor (`c`, as in 2 × 3 × 4) is part of the fact; two-operand keys are unchanged.
  const c = typeof params.c === 'number' && params.c !== 0 ? params.c : null;
  const ops = c === null ? [a, b] : [a, b, c];
  if (turns) ops.sort((p, q) => p - q);
  // Another form of the question (a turn-around, `3 × 4 = 4 × ?`) is another fact to the child.
  const form = typeof params.form === 'string' ? `|${params.form}` : '';
  return `${op}|${ops.join('|')}|${unknown}${form}`;
}

/** One correct first try, as the pace reads it. */
export interface PaceSample {
  skillId: string;
  fact: string | null;
  latencyMs: number;
}

/**
 * This child's correct first tries, oldest first, from the family log: any context but a lesson
 * or placement (the pace a child shows when answering on their own), any workshop.
 */
export function paceSamples(events: readonly AnyEventEnvelope[], childId: string): PaceSample[] {
  const out: PaceSample[] = [];
  for (const e of events) {
    if (e.type !== 'attempt' || e.childId !== childId) continue;
    const p = e.payload as AttemptPayload;
    if (!p.correct || p.attemptNo !== 1 || p.hintsUsed > 0) continue;
    if (p.context === 'lesson' || p.context === 'placement') continue;
    out.push({ skillId: p.skillId, fact: factKey(p.params), latencyMs: p.latencyMs });
  }
  return out;
}

function median(xs: readonly number[]): number {
  const s = [...xs].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}

/** The child's pace on this question (ms), and where it came from. */
export function paceFor(
  samples: readonly PaceSample[],
  question: { skillId: string; params: Params },
  graph: Pick<SkillGraph, 'skills'>,
  isK: boolean,
): { ms: number; from: 'fact' | 'skill' | 'content' } {
  const fact = factKey(question.params);
  const onFact = fact === null ? [] : samples.filter((s) => s.fact === fact).slice(-FACT_WINDOW);
  if (onFact.length >= MIN_SAMPLES)
    return { ms: median(onFact.map((s) => s.latencyMs)), from: 'fact' };
  const onSkill = samples.filter((s) => s.skillId === question.skillId).slice(-SKILL_WINDOW);
  if (onSkill.length >= MIN_SAMPLES)
    return { ms: median(onSkill.map((s) => s.latencyMs)), from: 'skill' };
  const content = graph.skills[question.skillId as never]?.fluency?.medianLatencyMs ?? FALLBACK_MS;
  return { ms: content * (isK ? K_FACTOR : 1), from: 'content' };
}

/**
 * The beat of each question, fixed the first time it is asked for: a question keeps its beat while
 * it is open, whatever the log says later (it never speeds up).
 */
export function createBeatBook(): (key: string | number, beat: () => number) => number {
  const book = new Map<string | number, number>();
  return (key, beat) => {
    const known = book.get(key);
    if (known !== undefined) return known;
    const ms = beat();
    book.set(key, ms);
    return ms;
  };
}

/** The beat: one sway, ms; P = clamp(L / 3, 1500, 3000). */
export function beatMs(paceMs: number): number {
  return Math.round(Math.min(BEAT_MAX_MS, Math.max(BEAT_MIN_MS, paceMs / SWAYS_PER_ANSWER)));
}

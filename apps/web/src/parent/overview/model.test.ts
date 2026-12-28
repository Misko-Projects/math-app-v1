// The Overview's view model (06 §3): the family's Monday week across DST and the Sunday/Monday
// boundary, honest empty states, the accuracy wording against the engine's band, strand grouping,
// one child only, and a part that fails on its own.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import { foldLearnerState, learnerModelFor, PARAMS, skillMap } from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  AttemptPayload,
  ChildId,
  EventPayloads,
  EventType,
  LearnerState,
  SkillId,
  StrandId,
} from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { adventurePlacementId, countedLearnerEvents } from '@/data/placementEvents';
import { fixtureContent } from '@/data/store.test-support';
import { STRAND_IDEAS } from '../summary/ideas';
import {
  GROUP_ABOVE,
  inWeekOf,
  learnedRuleText,
  markedLead,
  NEXT_LIMIT,
  noPlayText,
  type OverviewInput,
  overviewModel,
} from './model';

const compiled = compileContent(readContentFiles()).content;
if (!compiled) throw new Error('the fixture content does not compile');
const { graph } = fixtureContent();
const { misconceptions } = compiled;

const ADA: ChildId = '019c0000-0000-7000-8000-00000000a0a1';
const BEN: ChildId = '019c0000-0000-7000-8000-00000000b0b2';
const TZ = 'America/New_York';
const MIN = 60_000;
// Wednesday, November 4 2026, noon in New York (EST, after the DST change on November 1).
const NOW = Date.parse('2026-11-04T17:00:00Z');

let seq = 0;
function env<T extends EventType>(type: T, payload: EventPayloads[T], ts: number, childId = ADA) {
  return {
    id: `e${String(++seq).padStart(6, '0')}`,
    familyId: 'fam-1',
    childId,
    deviceId: 'dev-1',
    ts,
    type,
    v: 1,
    payload,
    contentVersion: 'test',
  } as AnyEventEnvelope;
}

const SKILL = 'CNT.03' as SkillId;
function attempt(ts: number, over: Partial<AttemptPayload> = {}, childId = ADA): AnyEventEnvelope {
  const correct = over.correct ?? true;
  return env(
    'attempt',
    {
      sessionId: 's1',
      skillId: SKILL,
      templateId: `${SKILL}.t1`,
      seed: 1,
      params: {},
      format: 'tap-count',
      tier: 'pictorial',
      representation: 'objects',
      response: { kind: 'number', value: 1 },
      correct,
      partialCredit: correct ? 1 : 0,
      latencyMs: 3000,
      hintsUsed: 0,
      attemptNo: 1,
      misconceptionIds: [],
      context: 'practice',
      workshopId: null,
      ...over,
    } as AttemptPayload,
    ts,
    childId,
  );
}

function session(ts: number, reason: EventPayloads['session.ended']['reason'], activeMin = 10) {
  const sessionId = `s${ts}`;
  return [
    env('session.started', { sessionId, budgetMinutes: 15, trigger: 'child' }, ts),
    env(
      'session.ended',
      { sessionId, reason, activeMs: activeMin * MIN, mathMs: (activeMin * MIN) / 2, items: 8 },
      ts + activeMin * MIN,
    ),
  ];
}

function input(over: Partial<OverviewInput> = {}): OverviewInput {
  return {
    child: { id: ADA, name: 'Ada', grade: 'K' },
    events: [],
    state: null,
    graph,
    misconceptions,
    timezone: TZ,
    now: NOW,
    rebuild: null,
    ...over,
  };
}

function freshState(): LearnerState {
  return learnerModelFor(graph, { childId: ADA, isK: true }).init(graph, null);
}

describe("the family's week", () => {
  it('starts on Monday at midnight in the family zone, not in UTC', () => {
    // Sunday 23:30 EST is already Monday in UTC; Monday 00:10 EST is this week.
    expect(inWeekOf(Date.parse('2026-11-02T04:30:00Z'), NOW, TZ)).toBe(false);
    expect(inWeekOf(Date.parse('2026-11-02T05:10:00Z'), NOW, TZ)).toBe(true);
  });

  it('holds across the DST change inside the week', () => {
    // The week of Monday, October 26 (EDT) to Sunday, November 1 (EST from 2 a.m.).
    const sundayNight = Date.parse('2026-11-02T01:00:00Z'); // Sunday 20:00 EST
    expect(inWeekOf(Date.parse('2026-10-26T04:30:00Z'), sundayNight, TZ)).toBe(true); // Mon 00:30 EDT
    expect(inWeekOf(Date.parse('2026-10-26T03:30:00Z'), sundayNight, TZ)).toBe(false); // Sun 23:30 EDT
  });
});

describe('empty states', () => {
  it('a child with no play says so plainly', () => {
    const m = overviewModel(input());
    expect(m.noPlay).toBe(true);
    expect(m.alerts).toEqual({ ok: true, value: [] });
    expect(m.week).toEqual({ ok: true, value: null });
    expect(m.accuracy).toEqual({ ok: true, value: { lines: ['No questions answered yet.'] } });
    expect(m.maths).toEqual({ ok: true, value: null });
    expect(m.learned).toEqual({ ok: true, value: { groups: [], marked: [] } });
    expect(noPlayText('Ada')).toBe(
      'Ada has no play on this device yet. After the first session, or the first sync from another tablet, this page fills in.',
    );
  });

  it('a quiet week names the last day played', () => {
    const lastWeek = Date.parse('2026-10-29T15:00:00Z');
    const m = overviewModel(
      input({ events: [attempt(lastWeek), ...session(lastWeek, 'wind-down')] }),
    );
    expect(m.noPlay).toBe(false);
    expect(m.week).toEqual({ ok: true, value: null });
    expect(m.quietWeek).toBe(
      'No play on this device since Monday. Last played on Thursday, October 29.',
    );
  });
});

describe('this week', () => {
  it('counts minutes and sessions since Monday, leaves days to come empty, says how they ended', () => {
    const monday = Date.parse('2026-11-02T15:00:00Z');
    const tuesday = Date.parse('2026-11-03T15:00:00Z');
    const m = overviewModel(
      input({ events: [...session(monday, 'wind-down', 12), ...session(tuesday, 'abandoned', 6)] }),
    );
    if (!m.week.ok || !m.week.value) throw new Error('no week');
    expect(m.week.value.summary).toBe('18 minutes in 2 sessions since Monday.');
    expect(m.week.value.days.map((d) => d.minutes)).toEqual([12, 6, 0, null, null, null, null]);
    expect(m.week.value.endings).toBe(
      'How sessions ended: 1 ended with the goodbye at the end of playtime and 1 stopped partway because the app was closed.',
    );
  });

  it('a Sunday session closed by Monday’s sweep stays on Sunday (review round 1)', () => {
    // Started Sunday, November 1, 20:00 EST; the app was closed, and the next start (Monday
    // afternoon) wrote its end with the saved totals.
    const sunday = Date.parse('2026-11-02T01:00:00Z');
    const mondaySweep = Date.parse('2026-11-02T20:00:00Z');
    const sessionId = 'sun-1';
    const events = [
      env('session.started', { sessionId, budgetMinutes: 15, trigger: 'child' }, sunday),
      attempt(sunday + MIN),
      env(
        'session.ended',
        { sessionId, reason: 'abandoned', activeMs: 8 * MIN, mathMs: 4 * MIN, items: 3 },
        mondaySweep,
      ),
    ];
    const m = overviewModel(input({ events }));
    expect(m.week).toEqual({ ok: true, value: null });
    expect(m.maths).toEqual({ ok: true, value: null });
    expect(m.quietWeek).toBe(
      'No play on this device since Monday. Last played on Sunday, November 1.',
    );
  });

  it('a Sunday session that plays on past midnight keeps its totals on Sunday and owns the Monday play (review round 2)', () => {
    // Started Sunday, November 1, 23:55 EST; a question at Monday 00:01; ended Monday 00:03.
    const sundayLate = Date.parse('2026-11-02T04:55:00Z');
    const sessionId = 'sun-late';
    const events = [
      env('session.started', { sessionId, budgetMinutes: 15, trigger: 'child' }, sundayLate),
      attempt(sundayLate + 6 * MIN),
      env(
        'session.ended',
        { sessionId, reason: 'wind-down', activeMs: 8 * MIN, mathMs: 4 * MIN, items: 3 },
        sundayLate + 8 * MIN,
      ),
    ];
    const m = overviewModel(input({ events }));
    expect(m.week).toEqual({ ok: true, value: null });
    expect(m.quietWeek).toBe(
      'No session has started since Monday. The last one began before Monday and went on until Monday, November 2.',
    );
    expect(m.quietWeek).not.toMatch(/No play/);
  });

  it('a Sunday session whose last question was before midnight and that ended after it played into this week (follow-up of #198)', () => {
    // Started Sunday, November 1, 23:50 EST; last question 23:55; ended normally Monday 00:05.
    const sundayLate = Date.parse('2026-11-02T04:50:00Z');
    const sessionId = 'sun-edge';
    const events = [
      env('session.started', { sessionId, budgetMinutes: 15, trigger: 'child' }, sundayLate),
      attempt(sundayLate + 5 * MIN),
      env(
        'session.ended',
        { sessionId, reason: 'wind-down', activeMs: 14 * MIN, mathMs: 6 * MIN, items: 3 },
        sundayLate + 15 * MIN,
      ),
    ];
    const m = overviewModel(input({ events }));
    expect(m.week).toEqual({ ok: true, value: null });
    expect(m.quietWeek).toBe(
      'No session has started since Monday. The last one began before Monday and went on until Monday, November 2.',
    );
  });
});

const m0 = (m: ReturnType<typeof overviewModel>) => m.accuracy;

describe('how hard it feels', () => {
  const ts = (i: number) => Date.parse('2026-11-03T15:00:00Z') + i * MIN;

  it('before 20 questions it says the tuning has not started', () => {
    const events = Array.from({ length: 8 }, (_, i) => attempt(ts(i)));
    const m = overviewModel(input({ events }));
    expect(m.accuracy).toEqual({
      ok: true,
      value: {
        lines: [
          'Right on the first try: 8 of the last 8 questions.',
          'The game aims for about 18 in 20, so questions feel just hard enough.',
          'After 20 questions the game starts tuning how hard they are.',
        ],
      },
    });
  });

  it('below or above the band it says what the game checks, never that it is stepping now', () => {
    // 21 wrong first tries: the controller stepped at 20 and does not step again at 21 (04 §7a,
    // elo-fire.ts), so the page describes the band and the rule, not a change happening now.
    const wrong = Array.from({ length: 21 }, (_, i) => attempt(ts(i), { correct: false }));
    const below = overviewModel(input({ events: wrong }));
    expect(below.accuracy.ok && below.accuracy.value.lines.at(-1)).toBe(
      'When it stays below that, the game makes the next questions a little easier, and looks again after another 20 questions.',
    );
    const right = Array.from({ length: 20 }, (_, i) => attempt(ts(i)));
    const above = overviewModel(
      input({ child: { id: ADA, name: 'Ada', grade: '2' }, events: right }),
    );
    expect(above.accuracy.ok && above.accuracy.value.lines[1]).toBe(
      'The game aims for about 17 in 20, so questions feel just hard enough.',
    );
    expect(above.accuracy.ok && above.accuracy.value.lines.at(-1)).toBe(
      'When it stays above that, the game makes the next questions a little harder, and looks again after another 20 questions.',
    );
    // The sentence describes the rolling window (every new first try is checked against the last
    // 20), not a check "after every 20 questions" (review follow-up of #198).
    expect(JSON.stringify(m0(below))).not.toMatch(/every 20/);
    for (const m of [below, above])
      expect(JSON.stringify(m.accuracy)).not.toMatch(/is making|step easier|step harder/);
  });

  it('at the controller’s limit it says nothing changes (its floor and cap, elo-fire.ts)', () => {
    const wrong = Array.from({ length: 21 }, (_, i) => attempt(ts(i), { correct: false }));
    const atFloor = { ...freshState(), successOffset: PARAMS.controller.floor };
    const below = overviewModel(input({ events: wrong, state: atFloor }));
    expect(below.accuracy.ok && below.accuracy.value.lines.at(-1)).toBe(
      'The questions are already as easy as the game makes them, so nothing changes.',
    );
    const right = Array.from({ length: 20 }, (_, i) => attempt(ts(i)));
    const atCap = { ...freshState(), successOffset: PARAMS.controller.cap };
    const above = overviewModel(
      input({ child: { id: ADA, name: 'Ada', grade: '2' }, events: right, state: atCap }),
    );
    expect(above.accuracy.ok && above.accuracy.value.lines.at(-1)).toBe(
      'The questions are already as hard as the game makes them, so nothing changes.',
    );
    // One step short of the cap the rule still applies.
    const nearCap = { ...freshState(), successOffset: PARAMS.controller.cap - 0.1 };
    const near = overviewModel(
      input({ child: { id: ADA, name: 'Ada', grade: '2' }, events: right, state: nearCap }),
    );
    expect(near.accuracy.ok && near.accuracy.value.lines.at(-1)).toMatch(/a little harder/);
  });
});

describe('alerts', () => {
  const at = (h: number) => Date.parse('2026-11-03T15:00:00Z') + h * 3_600_000;
  const events = [
    attempt(at(0), { correct: false, misconceptionIds: ['MC.count-start-number'] }),
    attempt(at(1), { correct: false, misconceptionIds: ['MC.count-start-number'] }),
    attempt(at(2), {
      skillId: 'CNT.05' as SkillId,
      correct: false,
      misconceptionIds: ['MC.teen-reversal'],
    }),
    attempt(at(3), {
      skillId: 'CNT.05' as SkillId,
      correct: false,
      misconceptionIds: ['MC.teen-reversal'],
    }),
  ];

  it('are newest first, with how often, when, the tip and plain examples', () => {
    const m = overviewModel(input({ events }));
    if (!m.alerts.ok) throw new Error('alerts failed');
    const [first, second] = m.alerts.value;
    const spec = misconceptions.find((s) => s.id === 'MC.teen-reversal');
    expect(first?.heading).toBe(spec?.name);
    expect(first?.tip).toBe(spec?.parentTip.trim());
    expect(first?.lastSeen).toBe('Last seen yesterday.');
    expect(second?.howOften).toBe('In 2 of Ada’s last 2 tries on this skill.');
    for (const a of m.alerts.value) {
      for (const ex of a.examples) expect(ex).not.toMatch(/[{}[\]]|MC\.|[‒-―]/);
    }
  });

  it('a process rule on right answers says the answers were right (review round 1)', () => {
    const recount = [0, 1].map((h) =>
      attempt(at(h), {
        skillId: 'CNT.04' as SkillId,
        correct: true,
        response: { kind: 'number', value: 4 },
        misconceptionIds: ['MC.recount-from-one'],
      }),
    );
    const m = overviewModel(input({ events: recount }));
    if (!m.alerts.ok) throw new Error('alerts failed');
    expect(m.alerts.value[0]?.rightAnswers).toBe(
      'The answers were right: what the game noticed is how Ada got there.',
    );
    expect(m.alerts.value[0]?.examples.every((ex) => ex.endsWith('which is right.'))).toBe(true);
    // A wrong-answer alert has no such line.
    const wrong = overviewModel(input({ events }));
    expect(wrong.alerts.ok && wrong.alerts.value.every((a) => a.rightAnswers === null)).toBe(true);
  });

  it('right or wrong is told from every match, not only the three examples shown (review round 2)', () => {
    const recount = (h: number, correct: boolean) =>
      attempt(at(h), {
        skillId: 'CNT.04' as SkillId,
        correct,
        response: { kind: 'number', value: correct ? 4 : 5 },
        misconceptionIds: ['MC.recount-from-one'],
      });
    // One wrong, then three right: the examples are the three right ones.
    const wrongFirst = overviewModel(
      input({ events: [recount(0, false), recount(1, true), recount(2, true), recount(3, true)] }),
    );
    if (!wrongFirst.alerts.ok) throw new Error('alerts failed');
    expect(wrongFirst.alerts.value[0]?.howOften).toMatch(/^In 4 of /);
    expect(wrongFirst.alerts.value[0]?.examples).toHaveLength(3);
    expect(wrongFirst.alerts.value[0]?.rightAnswers).toBe(
      'Some answers were right: what the game noticed is how Ada got there.',
    );
    // One right, then three wrong: the only right answer is not among the examples.
    const rightFirst = overviewModel(
      input({
        events: [recount(0, true), recount(1, false), recount(2, false), recount(3, false)],
      }),
    );
    if (!rightFirst.alerts.ok) throw new Error('alerts failed');
    expect(rightFirst.alerts.value[0]?.rightAnswers).toBe(
      'Some answers were right: what the game noticed is how Ada got there.',
    );
  });

  it('never use or name another child', () => {
    const sibling = events.map((e) => ({ ...e, id: `${e.id}b`, childId: BEN }));
    const m = overviewModel(input({ events: [...events.slice(0, 1), ...sibling] }));
    expect(m.alerts).toEqual({ ok: true, value: [] });
    expect(JSON.stringify(m)).not.toMatch(/Ben/);
  });
});

describe('learned this week', () => {
  const thisWeek = Date.parse('2026-11-03T15:00:00Z');

  function masteredIn(ids: readonly SkillId[]): LearnerState {
    const state = freshState();
    for (const id of ids) {
      // Only `masteredAt` is read for this part.
      state.skills[id] = {
        ...state.skills[id],
        masteredAt: thisWeek,
      } as LearnerState['skills'][SkillId];
    }
    return state;
  }

  it('lists a few skills by name, ungrouped', () => {
    const ids = graph.nodes.slice(0, 3);
    const m = overviewModel(input({ state: masteredIn(ids), events: [attempt(thisWeek)] }));
    expect(m.learned.ok && m.learned.value).toEqual({
      groups: [
        {
          title: null,
          skills: ids.map((id) => ({
            id,
            strand: graph.skills[id]?.strand,
            name: graph.skills[id]?.name,
          })),
        },
      ],
      marked: [],
    });
  });

  it(`groups by strand above ${GROUP_ABOVE}`, () => {
    const strands = new Set<string>();
    const ids = graph.nodes
      .filter((id) => {
        const strand = graph.skills[id]?.strand ?? '';
        if (strands.size >= 3 && !strands.has(strand)) return false;
        strands.add(strand);
        return true;
      })
      .slice(0, GROUP_ABOVE + 3);
    const m = overviewModel(input({ state: masteredIn(ids), events: [attempt(thisWeek)] }));
    if (!m.learned.ok) throw new Error('learned failed');
    const { groups } = m.learned.value;
    expect(groups.length).toBeGreaterThan(1);
    expect(groups.every((g) => g.title !== null && !g.title.includes('.'))).toBe(true);
    expect(groups.flatMap((g) => g.skills)).toHaveLength(ids.length);
  });

  it('tells skills a parent marked this week apart from the ones the child earned', () => {
    const [earned, marked, markedBefore] = graph.nodes.slice(0, 3) as [SkillId, SkillId, SkillId];
    const state = masteredIn([earned]);
    const markedTs = thisWeek + 60 * MIN;
    state.skills[marked] = {
      ...state.skills[marked],
      masteredAt: markedTs,
      override: 'mastered',
    } as LearnerState['skills'][SkillId];
    // Marked last week: not this week's news at all.
    const lastWeek = Date.parse('2026-10-28T15:00:00Z');
    state.skills[markedBefore] = {
      ...state.skills[markedBefore],
      masteredAt: lastWeek,
      override: 'mastered',
    } as LearnerState['skills'][SkillId];
    const m = overviewModel(
      input({
        state,
        events: [
          attempt(thisWeek),
          env('skill.override', { skillId: marked, to: 'mastered' }, markedTs),
          env('skill.override', { skillId: markedBefore, to: 'mastered' }, lastWeek),
        ],
      }),
    );
    if (!m.learned.ok) throw new Error('learned failed');
    expect(m.learned.value.groups.flatMap((g) => g.skills).map((s) => s.id)).toEqual([earned]);
    expect(m.learned.value.marked.map((s) => s.id)).toEqual([marked]);
    expect(markedLead(1)).toBe('You marked 1 skill as learned this week:');
    expect(markedLead(2)).toBe('You marked 2 skills as learned this week:');
  });

  it('a skill the parent marked, then the child earned again after a reset, counts as earned', () => {
    const [id] = graph.nodes.slice(0, 1) as [SkillId];
    const state = masteredIn([id]);
    // The override event is older than the mastery: the standing state is the child's own.
    state.skills[id] = { ...state.skills[id], override: null } as LearnerState['skills'][SkillId];
    const m = overviewModel(
      input({
        state,
        events: [
          attempt(thisWeek),
          env('skill.override', { skillId: id, to: 'mastered' }, thisWeek - MIN),
        ],
      }),
    );
    expect(m.learned.ok && m.learned.value.marked).toEqual([]);
  });

  it('states the mastery rule (04 §7a) in plain words', () => {
    expect(learnedRuleText('Ada')).toBe(
      'A skill counts as learned when Ada gets it right again on two later days, the last at least a week after first practising it.',
    );
  });
});

describe('the next step (#295)', () => {
  const monday = Date.parse('2026-11-02T15:00:00Z');
  /** Skills without prerequisites, in the curriculum's order: open to a child from the start. */
  const open = graph.nodes.filter((id) => graph.skills[id]?.prerequisites.length === 0);

  /** One miss on each skill, a minute apart: tried, and still being learned. */
  function played(ids: readonly SkillId[], from: number) {
    const events = ids.map((skillId, i) =>
      attempt(from + i * MIN, { skillId, templateId: `${skillId}.t1`, correct: false }),
    );
    return { events, state: foldLearnerState(events, graph, { childId: ADA, isK: true }) };
  }
  function next(over: Partial<OverviewInput>) {
    const m = overviewModel(input(over));
    if (!m.next.ok) throw new Error('next failed');
    return m.next.value;
  }

  it('is the skill being learned that was practised last, with its strand’s idea', () => {
    const [first, second] = open.slice(0, 2) as [SkillId, SkillId];
    const step = (...ids: SkillId[]) => next(played(ids, monday)).step;
    expect(step(first, second)?.skill.id).toBe(second);
    expect(step(second, first)?.skill.id).toBe(first);
    expect(step(second, first)?.kind).toBe('working');
    const strand = graph.skills[first]?.strand;
    expect(strand && STRAND_IDEAS[strand]).toBeTruthy();
    expect(step(second, first)?.idea).toBe(
      strand && STRAND_IDEAS[strand]?.replace(/your child/g, 'Ada'),
    );
  });

  it(`is found beyond the ${NEXT_LIMIT} skills that Coming next lists`, () => {
    // More skills under way than the list shows; the last in the curriculum's order was played last.
    const many = open.slice(0, NEXT_LIMIT + 1);
    expect(many).toHaveLength(NEXT_LIMIT + 1);
    const last = many.at(-1) as SkillId;
    const n = next(played(many, monday));
    expect(n.working.map((s) => s.id)).not.toContain(last);
    expect(n.step?.skill.id).toBe(last);
  });

  it('with nothing being learned, is the first skill that is ready to start', () => {
    const n = next({ state: freshState(), events: [attempt(monday)] });
    expect(n.step?.kind).toBe('ready');
    expect(n.step?.skill).toEqual(n.ready[0]);
  });

  it('with nothing being learned, a skill practised but not learned yet comes before a new one', () => {
    const [first, second, third] = open.slice(0, 3) as [SkillId, SkillId, SkillId];
    const { events, state } = played([second, first, third], monday);
    const set = (id: SkillId, over: object) => {
      state.skills[id] = { ...state.skills[id], ...over } as LearnerState['skills'][SkillId];
    };
    for (const id of [first, second, third]) set(id, { practicedAt: monday });
    // The last one tried is learned; the one before it is not.
    set(third, { masteredAt: monday });
    const n = next({ events, state });
    expect(n.ready.length).toBeGreaterThan(0);
    expect(n.step?.skill.id).toBe(first);
    expect(n.step?.kind).toBe('practised');
    // Still so when the learned one is due for another look: it keeps the date it was learned.
    const memory = {
      intervalDays: 2,
      lastReviewTs: monday,
      dueTs: monday + 2 * 24 * 60 * MIN,
      reps: 1,
      reviewsPassed: [],
      consecutiveFails: 1,
    };
    set(third, { memory });
    const entries = skillMap(learnerModelFor(graph, { childId: ADA, isK: true }), state, NOW);
    expect(entries.find((e) => e.skillId === third)?.status).toBe('needs-review');
    expect(next({ events, state }).step?.skill.id).toBe(first);
    // One that is due for another look and not learned yet stays in the running.
    set(first, { memory });
    expect(next({ events, state }).step?.skill.id).toBe(first);
    // Learned skills are never the next step: only the new ones are left.
    for (const id of [first, second]) set(id, { masteredAt: monday });
    expect(next({ events, state }).step?.kind).toBe('ready');
  });

  it('a skill that placement took as known counts once the child has practised it', () => {
    const [first, second] = open.slice(0, 2) as [SkillId, SkillId];
    const placed = env(
      'placement.completed',
      {
        placementId: 'p1',
        strand: null,
        posterior: { [first]: 0.9, [second]: 0.9 },
        assumed: [first, second],
        items: 12,
        reason: 'budget',
      },
      monday,
    );
    const on = (skillId: SkillId, at: number, context: AttemptPayload['context']) =>
      attempt(monday + at * MIN, { skillId, templateId: `${skillId}.t1`, context });
    const stepAfter = (...events: AnyEventEnvelope[]) => {
      const state = foldLearnerState(events, graph, { childId: ADA, isK: true });
      for (const id of [first, second]) expect(state.skills[id]?.assumed).toBe(true);
      return next({ events, state }).step;
    };
    // Only asked about during placement: not practised, so a new skill comes first.
    const asked = [on(first, -2, 'placement'), on(second, -1, 'placement'), placed];
    expect(stepAfter(...asked)?.kind).toBe('ready');
    // Practised in a request before its check has passed.
    const step = stepAfter(...asked, on(first, 10, 'practice'));
    expect(step?.kind).toBe('practised');
    expect(step?.skill.id).toBe(first);
    // A later placement question about another skill does not take its place.
    expect(stepAfter(...asked, on(first, 10, 'practice'), on(second, 20, 'placement'))).toEqual(
      step,
    );
  });

  it('practice from before a reset does not count, as in the skill picture', () => {
    const [first, second] = open.slice(0, 2) as [SkillId, SkillId];
    const on = (skillId: SkillId, at: number) =>
      attempt(monday + at * MIN, { skillId, templateId: `${skillId}.t1` });
    const placed = (placementId: string, strand: StrandId | null, at: number) =>
      env(
        'placement.completed',
        {
          placementId,
          strand,
          posterior: { [first]: 0.9, [second]: 0.9 },
          assumed: [first, second],
          items: 12,
          reason: 'budget',
        },
        monday + at * MIN,
      );
    // As the page reads them: the whole log, beside the projection's own cut of it.
    const stepAfter = (...events: AnyEventEnvelope[]) => {
      const counted = countedLearnerEvents(events, ADA, 'projection');
      const state = foldLearnerState(counted, graph, { childId: ADA, isK: true });
      for (const id of [first, second]) expect(state.skills[id]?.assumed).toBe(true);
      return next({ events, state }).step;
    };
    const strand = graph.skills[first]?.strand as StrandId;
    const resets = {
      'a new placement': [
        env('placement.reset', { resetId: 'r1' }, monday + 5 * MIN),
        placed(adventurePlacementId(ADA, 'r1'), null, 6),
      ],
      'the skill reset by the parent, then a strand check': [
        env('skill.override', { skillId: first, to: 'reset' }, monday + 5 * MIN),
        placed(`strand:${ADA}:${strand}`, strand, 6),
      ],
    };
    for (const [name, reset] of Object.entries(resets)) {
      expect.soft(stepAfter(on(first, 1), ...reset)?.kind, name).toBe('ready');
      // Practised since: it counts again.
      const step = stepAfter(on(first, 1), ...reset, on(first, 10));
      expect.soft(step?.kind, name).toBe('practised');
      expect.soft(step?.skill.id, name).toBe(first);
    }
  });

  it('with no skill at all, there is none: nothing is invented', () => {
    expect(next({ state: null, events: [attempt(monday)] }).step).toBeNull();
  });
});

describe('a part that cannot be read', () => {
  it('fails alone; the rest of the page stays', () => {
    const state = new Proxy(freshState(), {
      get(target, key) {
        if (key === 'skills') throw new Error('broken');
        return Reflect.get(target, key);
      },
    });
    const m = overviewModel(
      input({ state, events: [attempt(Date.parse('2026-11-03T15:00:00Z'))] }),
    );
    expect(m.learned).toEqual({ ok: false });
    expect(m.alerts.ok).toBe(true);
    expect(m.accuracy.ok).toBe(true);
  });

  it('a failed skill-state read fails only Learned this week and Coming next (follow-up of #198)', () => {
    const m = overviewModel(
      input({
        state: null,
        stateFailed: true,
        events: [attempt(Date.parse('2026-11-03T15:00:00Z'))],
      }),
    );
    expect(m.learned).toEqual({ ok: false });
    expect(m.next).toEqual({ ok: false });
    expect(m.alerts.ok).toBe(true);
    expect(m.week.ok).toBe(true);
    expect(m.accuracy.ok).toBe(true);
    expect(m.maths.ok).toBe(true);
  });
});

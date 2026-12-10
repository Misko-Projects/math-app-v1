// The weekly summary's "Things to watch for" uses the Overview alert's rule (the last tries on a
// skill), as it stood when the week ended, so the card and "Things to know" never disagree.

import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import { foldLearnerState, misconceptionAlerts } from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  AttemptPayload,
  ChildId,
  MisconceptionId,
  SkillId,
} from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { lastWeekStart, weekStats } from './week';

const compiled = compileContent(readContentFiles()).content;
if (!compiled) throw new Error('the fixture content does not compile');
const { graph } = fixtureContent();
const { misconceptions } = compiled;

const ADA: ChildId = '019c0000-0000-7000-8000-00000000a0a1';
const TZ = 'America/New_York';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
// Wednesday, November 11 2026, noon in New York. Last week is Monday November 2 to Sunday 8.
const NOW = Date.parse('2026-11-11T17:00:00Z');
const LAST_MONDAY = Date.parse('2026-11-02T17:00:00Z');
const THIS_MONDAY = Date.parse('2026-11-09T17:00:00Z');
const SKILL = 'CNT.03' as SkillId;
const MC = 'MC.count-start-number' as MisconceptionId;

let seq = 0;
function attempt(ts: number, wrong: boolean): AnyEventEnvelope {
  return {
    id: `e${String(++seq).padStart(6, '0')}`,
    familyId: 'fam-1',
    childId: ADA,
    deviceId: 'dev-1',
    ts,
    type: 'attempt',
    v: 1,
    contentVersion: 'test',
    payload: {
      sessionId: 's1',
      skillId: SKILL,
      templateId: `${SKILL}.t1`,
      seed: 1,
      params: {},
      format: 'tap-count',
      tier: 'pictorial',
      representation: 'objects',
      response: { kind: 'number', value: 1 },
      correct: !wrong,
      partialCredit: wrong ? 0 : 1,
      latencyMs: 3000,
      hintsUsed: 0,
      attemptNo: 1,
      misconceptionIds: wrong ? [MC] : [],
      context: 'practice',
      workshopId: null,
    } as AttemptPayload,
  } as AnyEventEnvelope;
}

function stats(events: AnyEventEnvelope[], weekStart = lastWeekStart(NOW, TZ)) {
  return weekStats({
    childId: ADA,
    isK: false,
    events,
    state: null,
    graph,
    misconceptions,
    timezone: TZ,
    now: NOW,
    weekStart,
  });
}

/** Three mistakes last week, then `right` correct tries on the same skill this week. */
function threeThenRight(right: number): AnyEventEnvelope[] {
  const events = [0, 1, 2].map((i) => attempt(LAST_MONDAY + i * HOUR, true));
  for (let i = 0; i < right; i++) events.push(attempt(THIS_MONDAY + i * 60_000, false));
  return events;
}

describe('watch for: the alert rule at the end of last week', () => {
  it('keeps last week’s line even after this week pushed the tries out of the alert today', () => {
    const events = threeThenRight(10);
    // Today the alert is quiet: ten right answers fill its window.
    expect(misconceptionAlerts(events, ADA, misconceptions)).toEqual([]);
    // At the end of last week it flagged the mistake three times, and so does the card.
    expect(stats(events).misconceptions).toEqual([{ id: MC, count: 3 }]);
    // This week's card says nothing, as "Things to know" says nothing.
    expect(stats(events, '2026-11-09').misconceptions).toEqual([]);
  });

  it('shows no line the alert would not have flagged: one mistake is not a pattern', () => {
    expect(stats([attempt(LAST_MONDAY, true)]).misconceptions).toEqual([]);
  });

  it('shows no line when last week’s mistakes had already left the alert’s window by Sunday', () => {
    const events = [attempt(LAST_MONDAY, true), attempt(LAST_MONDAY + HOUR, true)];
    for (let i = 0; i < 10; i++) events.push(attempt(LAST_MONDAY + 2 * DAY + i * 60_000, false));
    expect(stats(events).misconceptions).toEqual([]);
  });

  it('counts the same matches as the alert, including tries from the week before', () => {
    const events = [attempt(LAST_MONDAY - 3 * DAY, true), attempt(LAST_MONDAY + HOUR, true)];
    const alert = misconceptionAlerts(events, ADA, misconceptions);
    expect(alert.map((a) => a.count)).toEqual([2]);
    expect(stats(events).misconceptions).toEqual([{ id: MC, count: 2 }]);
  });

  it('leaves out an alert whose newest match was before the week', () => {
    const events = [attempt(LAST_MONDAY - 3 * DAY, true), attempt(LAST_MONDAY - 2 * DAY, true)];
    expect(stats(events).misconceptions).toEqual([]);
  });
});

describe('a week that is over reads as it stood on its last day', () => {
  function override(ts: number, to: 'mastered' | 'reset'): AnyEventEnvelope {
    return {
      id: `e${String(++seq).padStart(6, '0')}`,
      familyId: 'fam-1',
      childId: ADA,
      deviceId: 'dev-1',
      ts,
      type: 'skill.override',
      v: 1,
      contentVersion: 'test',
      payload: { skillId: SKILL, to },
    } as AnyEventEnvelope;
  }
  const withState = (events: AnyEventEnvelope[]) =>
    weekStats({
      childId: ADA,
      isK: false,
      events,
      state: foldLearnerState(events, graph, { childId: ADA }),
      graph,
      misconceptions,
      timezone: TZ,
      now: NOW,
      weekStart: lastWeekStart(NOW, TZ),
    });

  it('a skill practised last week and marked learned this Monday stays in last week’s practice', () => {
    const lastWeek = [0, 1, 2].map((i) => attempt(LAST_MONDAY + i * HOUR, false));
    const before = withState(lastWeek);
    expect(before.inProgress).toEqual([SKILL]);
    const all = [...lastWeek, override(THIS_MONDAY, 'mastered')];
    // Today's state has the mark, which would have dropped the skill from last week's list.
    expect(foldLearnerState(all, graph, { childId: ADA }).skills[SKILL]?.masteredAt).not.toBeNull();
    expect(withState(all)).toEqual(before);
  });

  it('this week’s play, mistakes, marks and resets never change last week’s numbers or request', () => {
    const lastWeek = [0, 1, 2].map((i) => attempt(LAST_MONDAY + i * HOUR, i < 2));
    const later = [
      ...[0, 1, 2, 3].map((i) => attempt(THIS_MONDAY + i * 60_000, i % 2 === 0)),
      override(THIS_MONDAY + DAY, 'mastered'),
      override(THIS_MONDAY + DAY + HOUR, 'reset'),
    ];
    expect(withState([...lastWeek, ...later])).toEqual(withState(lastWeek));
  });
});

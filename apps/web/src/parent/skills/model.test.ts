import type { SkillMapEntry } from '@number-island/engine/shell';
import {
  type AnyEventEnvelope,
  ITEM_FORMATS,
  type RatedAttempt,
  type Skill,
  type SkillId,
  type SkillStatus,
  type StrandId,
} from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import {
  evidence,
  NOT_READY_REASON,
  type PathView,
  type SkillsInput,
  strandGroups,
  strandRows,
  summaryWords,
  TOP_LIMIT,
  topParts,
  UNDO_TEXT,
} from './model';
import { chanceWords, FORMAT_WORDS, STATUS_WORDS, TIER_WORDS } from './words';

// A small graph: A → B → C, A → D; E stands alone in another strand; F, G, H, I, J are ready.
const TZ = 'America/New_York';
const NOW = Date.parse('2026-11-04T17:00:00Z');
const DAY = 86_400_000;
const DASH = /[‐-―-]/;

const skill = (id: string, strand: string, grade: Skill['grade'] = 'K') =>
  ({ id, name: `Skill ${id}`, strand, grade }) as unknown as Skill;

const ids = [
  'CNT.A',
  'CNT.B',
  'CNT.C',
  'CNT.D',
  'ADD.E',
  'CNT.F',
  'CNT.G',
  'CNT.H',
  'CNT.I',
  'CNT.J',
];
const graph: SkillsInput['graph'] = {
  nodes: ids as SkillId[],
  skills: Object.fromEntries(
    ids.map((id) => [id, skill(id, id.slice(0, 3), id === 'CNT.C' ? '1' : 'K')]),
  ) as SkillsInput['graph']['skills'],
  prereqs: { 'CNT.B': ['CNT.A'], 'CNT.C': ['CNT.B'], 'CNT.D': ['CNT.A'] } as Record<
    SkillId,
    SkillId[]
  >,
  dependents: { 'CNT.A': ['CNT.B', 'CNT.D'], 'CNT.B': ['CNT.C'] } as Record<SkillId, SkillId[]>,
  templates: {},
};

function entry(id: string, status: SkillStatus, over: Partial<SkillMapEntry> = {}): SkillMapEntry {
  return {
    skillId: id as SkillId,
    strand: id.slice(0, 3) as StrandId,
    status,
    pRef: 0.5,
    recent: [],
    formats: [],
    tiers: [],
    nextReviewTs: null,
    retrievability: null,
    assumed: false,
    override: null,
    ...over,
  };
}

function rated(i: number, over: Partial<RatedAttempt> = {}): RatedAttempt {
  return {
    ts: NOW - (12 - i) * DAY,
    sessionId: `s${i}`,
    correct: true,
    hinted: false,
    format: 'tap-count',
    tier: 'concrete',
    representation: 'objects',
    latencyMs: 3000,
    context: 'practice',
    ...over,
  } as RatedAttempt;
}

function input(entries: SkillMapEntry[], over: Partial<SkillsInput> = {}): SkillsInput {
  return {
    name: 'Ada',
    graph,
    entries,
    events: [],
    badges: [],
    timezone: TZ,
    now: NOW,
    locale: 'en-US',
    rebuild: null,
    ...over,
  };
}

const base = () => [
  entry('CNT.A', 'learning', { recent: [rated(1)] }),
  entry('CNT.B', 'locked'),
  entry('CNT.C', 'locked'),
  entry('CNT.D', 'locked'),
  entry('ADD.E', 'ready'),
  ...['CNT.F', 'CNT.G', 'CNT.H', 'CNT.I', 'CNT.J'].map((id) => entry(id, 'ready')),
];

describe('words', () => {
  it('has words for every status, kind of question and level, with no dash', () => {
    for (const w of [
      ...Object.values(STATUS_WORDS),
      ...Object.values(FORMAT_WORDS),
      ...Object.values(TIER_WORDS),
      UNDO_TEXT,
      NOT_READY_REASON,
    ])
      expect(w, w).not.toMatch(DASH);
    expect(Object.keys(FORMAT_WORDS).sort()).toEqual([...ITEM_FORMATS].sort());
    expect(new Set(Object.values(STATUS_WORDS)).size).toBe(Object.keys(STATUS_WORDS).length);
    expect(STATUS_WORDS.practiced).toBe('Can do it');
    expect(UNDO_TEXT).toBe('There is no undo: neither button brings back how it was before.');
  });

  it('says the chance of a right first answer in tenths, never 0 or 10 in 10', () => {
    expect(chanceWords(0.03)).toBe('less than 1 in 10');
    expect(chanceWords(0.5)).toBe('about 5 in 10');
    expect(chanceWords(0.86)).toBe('about 9 in 10');
    expect(chanceWords(0.97)).toBe('more than 9 in 10');
  });
});

describe('strands', () => {
  it('lists strands in curriculum order with plain counts and what is being learned', () => {
    const rows = strandRows(input(base()));
    expect(rows.map((r) => r.strand)).toEqual(['CNT', 'ADD']);
    expect(rows[0]?.summary).toBe('1 being learned, 8 not started.');
    expect(rows[0]?.working).toBe('Working on: Skill CNT.A.');
    expect(summaryWords(['mastered', 'practiced', 'fluent', 'needs-review', 'on-hold'])).toBe(
      '1 learned, 2 can do, 1 due for another look, 1 on hold.',
    );
  });

  it('groups a strand by grade in graph order; rows say only "Not ready yet"', () => {
    const groups = strandGroups(input(base()), 'CNT' as StrandId);
    expect(groups.map((g) => g.title)).toEqual(['Kindergarten', 'Grade 1']);
    const b = groups[0]?.skills.find((s) => s.id === 'CNT.B');
    expect(b?.words).toBe('Not ready yet');
  });

  it('a locked skill with tries or a badge reads "On hold", never as a loss', () => {
    const entries = base();
    entries[1] = entry('CNT.B', 'locked', { recent: [rated(1, { correct: false })] });
    entries[2] = entry('CNT.C', 'locked');
    const withBadge = input(entries, { badges: [{ skillId: 'CNT.C' as SkillId, ts: NOW - DAY }] });
    const rows = strandGroups(withBadge, 'CNT' as StrandId).flatMap((g) => g.skills);
    expect(rows.find((s) => s.id === 'CNT.B')?.status).toBe('on-hold');
    expect(rows.find((s) => s.id === 'CNT.C')?.words).toBe('On hold');
    const ev = evidence(withBadge, 'CNT.C' as SkillId);
    expect(ev?.row.words).toBe('On hold (needs other skills first)');
    expect(ev?.waits).toBe(
      'Ada reached this skill before. It waits until Ada can do the skill it still needs first; the badge stays.',
    );
  });

  it('the top line: at most three names a part, "and N more", empty parts left out', () => {
    const parts = topParts(input(base()));
    expect(parts.map((p) => p.label)).toEqual(['Being learned now', 'Ready to start next']);
    const ready = parts[1];
    expect(ready?.links).toHaveLength(TOP_LIMIT);
    expect(ready?.more).toBe(6 - TOP_LIMIT);
    expect(ready?.links[0]).toMatchObject({ id: 'ADD.E', strand: 'ADD', name: 'Skill ADD.E' });
  });
});

describe('why a skill waits, and the path to the next step', () => {
  // Two skills before H: F (with G before it) and I, in another strand: E.
  const wide: SkillsInput['graph'] = {
    ...graph,
    prereqs: {
      ...graph.prereqs,
      'CNT.F': ['CNT.G'],
      'CNT.H': ['ADD.E', 'CNT.F', 'CNT.I'],
    } as Record<SkillId, SkillId[]>,
    dependents: {
      ...graph.dependents,
      'CNT.G': ['CNT.F'],
      'CNT.F': ['CNT.H'],
      'ADD.E': ['CNT.H'],
      'CNT.I': ['CNT.H'],
    } as Record<SkillId, SkillId[]>,
  };
  const at = (over: Record<string, SkillMapEntry>, extra: Partial<SkillsInput> = {}) =>
    input(
      base().map((e) => over[e.skillId] ?? e),
      { graph: wide, ...extra },
    );
  const of = (i: SkillsInput, id: string) => {
    const ev = evidence(i, id as SkillId);
    if (!ev) throw new Error(`no evidence for ${id}`);
    return ev;
  };

  /** The path as it reads: title, then the link or the open skills, then the sentence. */
  const reads = (ev: { path: PathView }) =>
    ev.path.items.map((i) => [
      i.title,
      ...(i.link ? [`-> ${i.link.id}`] : []),
      ...i.open.map((l) => `${l.id} ${l.words}`),
      ...(i.text ? [i.text] : []),
    ]);

  it('a skill on hold says why, names what it waits for, and keeps the estimate apart', () => {
    const ev = of(
      at({ 'CNT.B': entry('CNT.B', 'locked', { recent: [rated(1), rated(2)], pRef: 0.8 }) }),
      'CNT.B',
    );
    expect(ev.waits).toBe(
      'Ada reached this skill before. It waits until Ada can do the skill it still needs first.',
    );
    // The skill it waits for is the next step, named once and before this skill.
    expect(reads(ev)).toEqual([
      ['Next step', '-> CNT.A', 'Ada is learning this now. This skill waits for it.'],
      ['This skill'],
    ]);
    expect(ev.chance).toBe(
      'How likely a right first answer is on a typical question: about 8 in 10.',
    );
    expect(ev.chanceNote).toBe(
      'This is an estimate of today’s answers. The wait is about the skills before this one, not about Ada’s answers here.',
    );
  });

  it('several skills before it, in two strands: only those still open, and the nearest to practise', () => {
    const ev = of(
      at({
        'CNT.H': entry('CNT.H', 'locked'),
        'CNT.F': entry('CNT.F', 'locked', { recent: [rated(1)] }),
        'CNT.I': entry('CNT.I', 'mastered'),
      }),
      'CNT.H',
    );
    expect(ev.waits).toBe(
      'Ada has not started this skill. It waits until Ada can do the 2 skills it still needs first.',
    );
    // E is one step away, G (behind F) two; the idea is for E's own area.
    expect(reads(ev)).toEqual([
      ['Next step', '-> ADD.E', 'Ada can start this now. This skill waits for it.'],
      ['Also waits for', 'CNT.F On hold'],
      ['This skill'],
    ]);
    expect(ev.path.idea).toEqual({
      area: 'Addition and subtraction within 20',
      text: 'At dinner, make up a quick story: 3 forks and 2 spoons on the table, how many in all?',
    });
    // With no estimate there is nothing to set apart.
    expect(ev.chanceNote).toBeNull();
    // The full list below stays, and says which can be practised now.
    expect(ev.needsFirst.map((l) => l.words)).toEqual([
      'Ready to start, can practise now',
      'On hold',
      'Learned',
    ]);
  });

  it('a chain of holds is followed back to a skill Ada can practise', () => {
    const held = { recent: [rated(1)] };
    const ev = of(
      at({ 'CNT.B': entry('CNT.B', 'locked', held), 'CNT.C': entry('CNT.C', 'locked', held) }),
      'CNT.C',
    );
    expect(reads(ev)).toEqual([
      [
        'Next step',
        '-> CNT.A',
        'Ada is learning this now. It comes before what this skill waits for.',
      ],
      ['Waits for', 'CNT.B On hold'],
      ['This skill'],
    ]);
  });

  it('a skill that can be practised is its own next step', () => {
    const root = of(at({}), 'CNT.A');
    expect(root.waits).toBeNull();
    expect(reads(root)).toEqual([
      ['Needs first', 'No other skill.'],
      ['Next step: this skill', 'Ada is learning this now.'],
    ]);
    expect(root.path.idea?.area).toBe('Counting');
    const next = of(
      at({ 'CNT.A': entry('CNT.A', 'mastered'), 'CNT.B': entry('CNT.B', 'ready') }),
      'CNT.B',
    );
    expect(reads(next)).toEqual([
      ['Needs first', 'The skill it needs first counts as known.'],
      ['Next step: this skill', 'Ada can start this now.'],
    ]);
  });

  it('a known skill points at what builds on it, or at what that still needs', () => {
    const known = { 'CNT.A': entry('CNT.A', 'mastered'), 'CNT.B': entry('CNT.B', 'ready') };
    expect(reads(of(at(known), 'CNT.A'))).toEqual([
      ['Needs first', 'No other skill.'],
      ['This skill'],
      ['Next step', '-> CNT.B', 'Ada can start this now. It builds on this skill.'],
    ]);
    // H builds on I and waits for E and F too: E is the nearest that can be practised.
    const i = of(
      at({
        'CNT.H': entry('CNT.H', 'locked'),
        'CNT.F': entry('CNT.F', 'locked'),
        'CNT.I': entry('CNT.I', 'practiced', { assumed: true }),
      }),
      'CNT.I',
    );
    expect(reads(i).at(-1)).toEqual([
      'Next step',
      '-> ADD.E',
      'Ada can start this now. It comes before a skill that builds on this one.',
    ]);
  });

  it('with nothing left to practise from here it says so, and keeps the idea for its own area', () => {
    const ev = of(at({ 'CNT.J': entry('CNT.J', 'mastered') }), 'CNT.J');
    expect(reads(ev).at(-1)).toEqual(['Next step', 'No skill that builds on this one is waiting.']);
    expect(ev.path.idea?.area).toBe('Counting');
  });

  it('marked as learned by the parent while a skill before it is open: that one is still to learn', () => {
    const ev = of(at({ 'CNT.B': entry('CNT.B', 'mastered', { override: 'mastered' }) }), 'CNT.B');
    expect(ev.waits).toBeNull();
    expect(reads(ev)).toEqual([
      ['Next step', '-> CNT.A', 'Ada is learning this now. This skill builds on it.'],
      ['This skill'],
    ]);
    // The same with the next step further back.
    const far = of(
      at({
        'CNT.H': entry('CNT.H', 'mastered', { override: 'mastered' }),
        'ADD.E': entry('ADD.E', 'mastered'),
        'CNT.F': entry('CNT.F', 'locked'),
        'CNT.I': entry('CNT.I', 'mastered'),
      }),
      'CNT.H',
    );
    expect(reads(far)).toEqual([
      [
        'Next step',
        '-> CNT.G',
        'Ada can start this now. It comes before what this skill builds on.',
      ],
      ['Still to learn', 'CNT.F Not ready yet'],
      ['This skill'],
    ]);
  });

  it('a prerequisite no longer in the game’s list is left out', () => {
    const gone = {
      ...wide,
      prereqs: { ...wide.prereqs, 'CNT.B': ['CNT.A', 'CNT.Z'] } as Record<SkillId, SkillId[]>,
    };
    const ev = of(at({}, { graph: gone }), 'CNT.B');
    expect(ev.path.items.map((i) => [i.title, i.link?.id])).toEqual([
      ['Next step', 'CNT.A'],
      ['This skill', undefined],
    ]);
  });

  it('has no dash in any sentence', () => {
    for (const id of ids) {
      const ev = of(at({ 'CNT.H': entry('CNT.H', 'locked') }), id);
      for (const line of [ev.waits, ev.chanceNote, ...ev.path.items.map((i) => i.text)])
        expect(line ?? '').not.toMatch(DASH);
    }
  });
});

describe('the evidence for one skill', () => {
  it('lists up to ten tries newest first, with the kind, the level and the day', () => {
    const recent = Array.from({ length: 10 }, (_, i) =>
      rated(i, {
        correct: i % 3 !== 0,
        hinted: i === 4,
        format: i % 2 ? 'number-pad' : 'tap-count',
        tier: i % 2 ? 'abstract' : 'pictorial',
      }),
    );
    const entries = base();
    entries[0] = entry('CNT.A', 'learning', {
      recent,
      pRef: 0.82,
      formats: ['number-pad', 'tap-count'],
      tiers: ['pictorial', 'abstract'],
    });
    const ev = evidence(input(entries), 'CNT.A' as SkillId);
    if (!ev) throw new Error('no evidence');
    expect(ev.tries).toHaveLength(10);
    // The newest (i = 9, three days ago) comes first.
    expect(ev.tries[0]?.day).toBe('Sun, Nov 1');
    expect(ev.tries[0]).toMatchObject({
      result: 'Not right',
      kind: 'Typing the answer, with numbers only',
    });
    expect(ev.tries[1]).toMatchObject({
      result: 'Right',
      kind: 'Counting things by tapping, with pictures',
    });
    expect(ev.tries.find((t) => t.result === 'Right, with help')).toBeTruthy();
    expect(ev.tries.at(-1)?.result).toBe('Not right');
    expect(ev.chance).toBe(
      'How likely a right first answer is on a typical question: about 8 in 10.',
    );
    expect(ev.alone).toEqual({
      kinds: 'Typing the answer and counting things by tapping.',
      levels: 'With pictures and with numbers only.',
    });
    expect(ev.triesEmpty).toBeNull();
    expect(ev.place).toBe('Counting, Kindergarten');
    for (const line of [ev.chance, ...ev.confirmLearned, ...ev.confirmStartAgain])
      expect(line.replaceAll('Skill CNT.', '')).not.toMatch(DASH);
  });

  it('says plainly when there is no evidence yet, and offers no "Start again"', () => {
    const ev = evidence(input(base()), 'ADD.E' as SkillId);
    expect(ev?.triesEmpty).toBe(
      'No tries counted yet. They show here once Ada answers questions on this skill.',
    );
    expect(ev?.chance).toBe('No answers yet, so this is the game’s first guess.');
    expect(ev?.canStartAgain).toBe(false);
    expect(ev?.canMarkLearned).toBe(true);
    expect(ev?.next).toBeNull();
  });

  it('an assumed skill says the placement check put it as known, and when it comes back', () => {
    const entries = base();
    entries[0] = entry('CNT.A', 'practiced', { assumed: true, nextReviewTs: NOW + 2 * DAY });
    const ev = evidence(input(entries), 'CNT.A' as SkillId);
    expect(ev?.row.words).toBe('Can do it (from the placement check)');
    expect(ev?.assumed).toBe(
      'Not practised yet: the placement check put this skill as known. The game will check it.',
    );
    expect(ev?.next).toBe('Next check: Friday, November 6.');
  });

  it('a standing override says "set by you" with the date of the child’s override event', () => {
    const entries = base();
    entries[0] = entry('CNT.A', 'mastered', { override: 'mastered', nextReviewTs: NOW + DAY });
    const events = [
      { type: 'skill.override', ts: NOW - 9 * DAY, payload: { skillId: 'CNT.A', to: 'reset' } },
      { type: 'skill.override', ts: NOW - 2 * DAY, payload: { skillId: 'CNT.A', to: 'mastered' } },
    ] as unknown as AnyEventEnvelope[];
    const ev = evidence(input(entries, { events }), 'CNT.A' as SkillId);
    expect(ev?.row.words).toBe('Learned (set by you)');
    expect(ev?.setByYou).toBe('Marked as learned by you on Monday, November 2.');
    expect(ev?.canMarkLearned).toBe(false);
    expect(ev?.canStartAgain).toBe(true);
  });

  it('marking a skill not yet on the track opens the skills that wait only for it', () => {
    const ev = evidence(input(base()), 'CNT.A' as SkillId);
    expect(ev?.confirmLearned).toEqual([
      'The game will stop teaching it and bring it back for a quick check from tomorrow. If Ada misses two checks in a row, the game stops counting it as learned and teaches it again when it is ready.',
      'The skills it needs first are not changed.',
      'Skills that build on it can start now: Skill CNT.B and Skill CNT.D.',
    ]);
    expect(ev?.confirmStartAgain).toEqual([
      'The game will treat it as new and teach it again.',
      'Earlier answers stay in the history, but the tries that count toward learning it start over.',
    ]);
  });

  it('marking a skill already on the track opens nothing new and leaves its prerequisites taught', () => {
    const entries = base();
    entries[1] = entry('CNT.B', 'needs-review', { recent: [rated(1)] });
    entries[0] = entry('CNT.A', 'learning', { recent: [rated(1)] });
    const ev = evidence(input(entries), 'CNT.B' as SkillId);
    expect(ev?.confirmLearned).toEqual([
      'The game will count it as learned and bring it back for a quick check from tomorrow. If Ada misses two checks in a row, the game stops counting it as learned, and teaches it again once the skills it needs first are learned.',
      'The skills it needs first are not changed. Still to learn: Skill CNT.A.',
    ]);
    // Started again, it waits for its prerequisite (`frontier`), and so does what builds on it.
    expect(ev?.confirmStartAgain).toEqual([
      'The game will treat it as new. It teaches it again once these are learned: Skill CNT.A.',
      'Earlier answers stay in the history, but the tries that count toward learning it start over.',
      'Skills that build on it and are not learned yet wait until it is: Skill CNT.C.',
    ]);
  });

  it('marking a skill whose prerequisite is learned now promises no teaching at once: that prerequisite may be started again later', () => {
    const entries = base();
    entries[0] = entry('CNT.A', 'mastered', { recent: [rated(1)] });
    entries[1] = entry('CNT.B', 'learning', { recent: [rated(1)] });
    const ev = evidence(input(entries), 'CNT.B' as SkillId);
    // "Start again" on CNT.A later locks CNT.B (`frontier`): the words hold either way.
    expect(ev?.confirmLearned[0]).toBe(
      'The game will stop teaching it and bring it back for a quick check from tomorrow. If Ada misses two checks in a row, the game stops counting it as learned and teaches it again when it is ready.',
    );
    expect(ev?.confirmLearned.join(' ')).not.toMatch(/starts teaching|teach(es)? it again\.$/);
  });

  it('marking a skill the placement check only guessed: one missed check undoes it', () => {
    const entries = base();
    entries[0] = entry('CNT.A', 'practiced', { assumed: true });
    const ev = evidence(input(entries), 'CNT.A' as SkillId);
    expect(ev?.confirmLearned[0]).toBe(
      'The game will count it as learned and bring it back for a quick check from tomorrow. The placement check only guessed this skill, so if Ada misses that check, the game stops counting it as learned and teaches it again when it is ready.',
    );
  });

  it('a guessed skill whose prerequisite was started again: a miss does not promise teaching', () => {
    const entries = base();
    entries[0] = entry('CNT.A', 'ready', { override: 'reset' });
    entries[1] = entry('CNT.B', 'practiced', { assumed: true });
    const ev = evidence(input(entries), 'CNT.B' as SkillId);
    expect(ev?.confirmLearned[0]).toBe(
      'The game will count it as learned and bring it back for a quick check from tomorrow. The placement check only guessed this skill, so if Ada misses that check, the game stops counting it as learned, and teaches it again once the skills it needs first are learned.',
    );
  });

  it('a skill started again keeps "On hold" while its tries are in the log', () => {
    const entries = base();
    // After a reset the window is empty, the attempt events stay.
    entries[1] = entry('CNT.B', 'locked', { override: 'reset' });
    const events = [
      { type: 'attempt', ts: NOW - 3 * DAY, payload: { skillId: 'CNT.B' } },
    ] as unknown as AnyEventEnvelope[];
    const ev = evidence(input(entries, { events }), 'CNT.B' as SkillId);
    expect(ev?.row.status).toBe('on-hold');
    expect(strandRows(input(entries, { events }))[0]?.summary).toContain('1 on hold');
  });

  it('a skill whose check is due shows under "Due for another look" and its page says due now', () => {
    const entries = base();
    // Mastered, its first check a day later is due though retrievability is still high.
    entries[3] = entry('CNT.D', 'mastered', { override: 'mastered', nextReviewTs: NOW - 1000 });
    const parts = topParts(input(entries));
    const due = parts.find((p) => p.label === 'Due for another look');
    expect(due?.links.map((l) => l.id)).toEqual(['CNT.D']);
    expect(evidence(input(entries), 'CNT.D' as SkillId)?.next).toBe('Next check: due now.');
  });
});

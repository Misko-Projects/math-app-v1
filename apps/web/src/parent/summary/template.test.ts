// The weekly summary made by Number Island (07 §5): every sentence pattern, the two seeded
// children's weeks, an empty week, every misconception through the watch frame, and the at-home
// ideas' rules.

import { writeFileSync } from 'node:fs';
import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import type { MisconceptionId, SkillId, StrandId } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { skillName } from '../curriculumNames';
import { STRAND_IDEAS, WATCH_WORDING } from './ideas';
import {
  ACCURACY_LINES,
  nameList,
  type TemplateContext,
  templateSummary,
  watchLine,
  withName,
} from './template';
import type { WeekStats } from './week';

const compiled = compileContent(readContentFiles()).content;
if (!compiled) throw new Error('the content does not compile');
const { graph } = fixtureContent();
const specs = new Map(compiled.misconceptions.map((m) => [m.id, m]));

function ctx(name: string): TemplateContext {
  return {
    name,
    skillName: (id) => skillName(graph, id),
    strandOf: (id) => graph.skills[id]?.strand ?? null,
    misconception: (id) => {
      const m = specs.get(id);
      return m ? { name: m.name, parentTip: m.parentTip?.trim() || null } : null;
    },
  };
}

function stats(over: Partial<WeekStats> = {}): WeekStats {
  return {
    weekStart: '2026-11-30',
    minutes: 42,
    sessions: 3,
    days: 3,
    mastered: [],
    inProgress: [],
    upcoming: [],
    misconceptions: [],
    accuracy: 'medium',
    mathDensity: 0.7,
    empty: false,
    ...over,
  };
}

const S = (id: string) => id as SkillId;

describe('the template', () => {
  it('the kindergartner: practising, a pattern noticed, its tip first', () => {
    const t = templateSummary(
      stats({
        minutes: 37,
        inProgress: [S('ADD.03'), S('CNT.02'), S('CNT.05'), S('CPS.03')],
        upcoming: [S('CNT.07')],
        misconceptions: [{ id: 'MC.count-start-number', count: 3 }],
      }),
      ctx('Ada'),
      'last',
    );
    expect(t.headline).toBe('Ada kept practising 4 skills last week.');
    expect(t.highlights).toEqual([
      `Working on: ${skillName(graph, S('ADD.03'))}, ${skillName(graph, S('CNT.02'))} and 2 more.`,
      'Played 37 minutes on 3 days, in 3 sessions.',
      ACCURACY_LINES.medium,
    ]);
    expect(t.watchFor).toEqual([
      'Ada sometimes counts the starting number when counting on. Seen in 3 of the latest tries up to the end of last week.',
    ]);
    expect(t.tryAtHome).toHaveLength(2);
    expect(t.tryAtHome[0]).toBe(specs.get('MC.count-start-number')?.parentTip?.trim());
  });

  it('the second-grader: learned skills lead, then what is being worked on', () => {
    const t = templateSummary(
      stats({
        minutes: 96,
        sessions: 5,
        days: 5,
        mastered: [S('MDA.01'), S('PV.03')],
        inProgress: [S('MDA.12')],
        accuracy: 'high',
      }),
      ctx('Ben'),
      'last',
    );
    expect(t.headline).toBe('Ben learned 2 new skills last week.');
    expect(t.highlights).toEqual([
      `Learned: ${skillName(graph, S('MDA.01'))} and ${skillName(graph, S('PV.03'))}.`,
      `Working on: ${skillName(graph, S('MDA.12'))}.`,
      'Played 96 minutes on 5 days, in 5 sessions.',
    ]);
    expect(t.watchFor).toEqual([]);
    expect(t.tryAtHome).toEqual([STRAND_IDEAS.MDA, STRAND_IDEAS.PV]);
  });

  it('one skill learned, the low accuracy line, the maths share and the next skill fill in', () => {
    const one = templateSummary(stats({ mastered: [S('CNT.02')] }), ctx('Ada'), 'last');
    expect(one.headline).toBe('Ada learned a new skill last week.');
    const plain = templateSummary(
      stats({ accuracy: 'low', mathDensity: 0.64, upcoming: [S('CNT.07')] }),
      ctx('Ada'),
      'last',
    );
    expect(plain.headline).toBe('Ada played 42 minutes last week.');
    expect(plain.highlights).toEqual([
      'Played 42 minutes on 3 days, in 3 sessions.',
      ACCURACY_LINES.low,
      'About 6 of every 10 minutes of play were maths.',
    ]);
  });

  it('an empty week says so, and still offers two ideas', () => {
    const t = templateSummary(
      stats({
        empty: true,
        minutes: 0,
        sessions: 0,
        days: 0,
        accuracy: null,
        upcoming: [S('CNT.07')],
      }),
      ctx('Ada'),
      'last',
    );
    expect(t.headline).toBe('Ada did not play last week.');
    expect(t.highlights).toEqual([`Coming next: ${skillName(graph, S('CNT.07'))}.`]);
    expect(t.tryAtHome).toHaveLength(2);
    expect(templateSummary(stats({ empty: true }), ctx('Ada'), 'this').headline).toBe(
      'Ada has not played yet this week.',
    );
  });

  it('this week so far uses its own words', () => {
    const t = templateSummary(
      stats({
        mastered: [],
        inProgress: [S('ADD.03')],
        misconceptions: [{ id: 'MC.count-start-number', count: 2 }],
      }),
      ctx('Ada'),
      'this',
    );
    expect(t.headline).toBe('Ada kept practising 1 skill so far this week.');
    expect(t.watchFor[0]).toMatch(/Seen in 2 of the latest tries up to now\.$/);
  });

  it('lists name two skills, then how many more', () => {
    expect(nameList(['A'])).toBe('A');
    expect(nameList(['A', 'B'])).toBe('A and B');
    expect(nameList(['A', 'B', 'C', 'D'])).toBe('A, B and 2 more');
  });

  it('the AI version on the tablet names the child instead of "your child"', () => {
    expect(withName("Your child's week was busy, and your child kept going.", 'Ada')).toBe(
      'Ada’s week was busy, and Ada kept going.',
    );
    expect(withName('Your child’s turn.', 'Ben')).toBe('Ben’s turn.');
  });
});

describe('watch lines', () => {
  it('every misconception in content reads as "{Name} sometimes …" (all of them, written out)', () => {
    const lines: string[] = [];
    for (const m of compiled.misconceptions) {
      const line = watchLine(ctx('Ada'), m.id as MisconceptionId, 2, 'last');
      expect(line, m.id).not.toBeNull();
      // A verb in the third person follows, the sentence ends once, and "it" never means the child.
      expect(line, m.id).toMatch(
        /^Ada sometimes [a-z][a-z-]*s\b[\s\S]*\. Seen in 2 of the latest tries up to the end of last week\.$/,
      );
      expect(line, m.id).not.toMatch(/\b(?:it|its) (?:sees|thinks|knows)\b/);
      expect(line, m.id).not.toMatch(/\bsometimes (?:always|with|when|never)\b/i);
      // Classroom slang a parent may not use: "timesing" reads as "multiplying".
      expect(line, m.id).not.toMatch(/timesing/i);
      lines.push(`- ${m.id}: ${line}`);
    }
    expect(lines.length).toBe(compiled.misconceptions.length);
    expect(lines.length).toBeGreaterThanOrEqual(95);
    if (process.env.SUMMARY_TEXT_OUT)
      writeFileSync(process.env.SUMMARY_TEXT_OUT, `${lines.join('\n')}\n`);
  });

  it('every reworded entry is a misconception content has', () => {
    for (const id of Object.keys(WATCH_WORDING)) expect(specs.has(id), id).toBe(true);
  });
});

describe('ideas to try at home', () => {
  const strands = new Set(Object.values(graph.skills).map((s) => s.strand));

  it('every strand with skills has one idea', () => {
    for (const strand of strands) expect(STRAND_IDEAS[strand as StrandId], strand).toBeTruthy();
  });

  it('each is one sentence, at dinner or in the car, with household things only', () => {
    for (const [strand, idea] of Object.entries(STRAND_IDEAS)) {
      expect(idea, strand).toMatch(/^(?:At dinner|In the car|Before dinner),/);
      expect(idea.match(/[.?!](?:\s|$)/g)?.length ?? 0, strand).toBe(1);
      expect(idea, strand).not.toMatch(
        /\b(?:buy|shop|store|screen|phone|tablet|app|video|tv|oven|stove|hot|knife|knives|scissors|sharp|matches)\b/i,
      );
      expect(idea, strand).not.toMatch(/[–—]/);
    }
  });
});

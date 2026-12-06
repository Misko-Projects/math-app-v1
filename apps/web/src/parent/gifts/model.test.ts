// The Gifts page's words and lists (#23, #25 slice 4): honest rows from the log in any order.

import type { AnyEventEnvelope, UnlockRule } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { CHILD_G2, CHILD_K } from '@/data/store.test-support';
import {
  cleanMessage,
  cleanTreat,
  countChoices,
  giftRows,
  MESSAGE_MAX,
  milestoneRows,
  milestoneSentence,
  TREAT_MAX,
  whenWords,
} from './model';

let n = 0;
const e = (type: string, payload: object, ts: number, childId: string | null = null) => {
  n += 1;
  return {
    id: `e${n.toString().padStart(4, '0')}`,
    type,
    payload,
    ts,
    childId,
  } as unknown as AnyEventEnvelope;
};
const kids = [
  { id: CHILD_K, name: 'Ada' },
  { id: CHILD_G2, name: 'Ben' },
];
const names = { building: () => 'Ten-Boat Dock', skill: () => 'Count to 10' };

describe('gift rows', () => {
  it('newest first; for whom; opened by the earliest opener, whatever order the log is in', () => {
    const left = (id: string, to: string | null, ts: number) =>
      e('gift.left', { giftId: id, toChildId: to, decorId: null, message: null }, ts);
    const events = [
      e('gift.opened', { giftId: 'a' }, 30, CHILD_G2),
      left('a', null, 10),
      e('gift.opened', { giftId: 'a' }, 20, CHILD_K),
      left('b', CHILD_K.toUpperCase(), 40),
      left('c', '019a0000-0000-7000-8000-0000000000ff', 50),
    ];
    const rows = giftRows(events, kids);
    expect(rows.map((r) => [r.giftId, r.forWho])).toEqual([
      ['c', 'For a child who was removed'],
      ['b', 'For Ada'],
      ['a', 'For everyone'],
    ]);
    expect(rows[2]?.opened).toEqual({ ts: 20, by: 'Ada' });
    expect(rows[1]?.opened).toBeNull();
    expect(giftRows([...events].reverse(), kids)).toEqual(rows);
  });

  it('a message and a treat are trimmed to their limits; blank is none', () => {
    expect(cleanMessage('   ')).toBeNull();
    expect(cleanMessage(` ${'x'.repeat(200)} `)).toHaveLength(MESSAGE_MAX);
    expect(cleanTreat('  Pancake   breakfast ')).toBe('Pancake breakfast');
    expect(cleanTreat('y'.repeat(100))).toHaveLength(TREAT_MAX);
  });
});

describe('milestones', () => {
  it('say plainly when a chest opens; a count is one child alone', () => {
    const rules: [UnlockRule, string][] = [
      [{ building: 'ten-boat-dock' }, 'When the Ten-Boat Dock is built'],
      [{ building: 'ten-boat-dock', level: 3 }, 'When the Ten-Boat Dock reaches level 3'],
      [
        { skill: 'CNT.01' as never, atLeast: 'mastered' },
        'When one of your children has learned “Count to 10”',
      ],
      [{ masteredCount: 25 }, 'When one of your children has learned 25 skills'],
    ];
    for (const [rule, words] of rules) expect(whenWords(rule, names)).toBe(words);
    expect(whenWords({ roadLength: 3 }, names)).toBeNull();
    expect(milestoneSentence({ label: 'Zoo', trigger: { roadLength: 3 } }, names)).toBe('Zoo');
  });

  it('count choices start above what a child has already learned', () => {
    expect(countChoices(0)[0]).toBe(5);
    expect(countChoices(5)[0]).toBe(10);
    expect(countChoices(12)[0]).toBe(15);
    expect(countChoices(500)).toEqual([]);
  });

  it('rows are newest set first, by their first definition', () => {
    const t = { building: 'ten-boat-dock' } as const;
    const rows = milestoneRows(
      {
        milestones: {
          old: { label: 'Old', trigger: t, reachedTs: 9 },
          new: { label: 'New', trigger: t, reachedTs: null },
        },
      },
      [
        e('milestone.defined', { milestoneId: 'old', label: 'Old', trigger: t }, 1),
        e('milestone.defined', { milestoneId: 'new', label: 'New', trigger: t }, 5),
        e('milestone.defined', { milestoneId: 'old', label: 'Old', trigger: t }, 8),
      ],
    );
    expect(rows.map((r) => [r.milestoneId, r.setTs, r.reachedTs])).toEqual([
      ['new', 5, null],
      ['old', 1, 9],
    ]);
  });
});

import type { ChildId } from '@number-island/shared';
import { afterEach, describe, expect, it } from 'vitest';
import type { DataStore } from '@/data/store';
import { CHILD_G2, CHILD_K, profile, testEnv } from '@/data/store.test-support';
import {
  capChoices,
  childHelp,
  goalChoices,
  nearestRate,
  placementRow,
  placementStartedLine,
  saveChildSetting,
  saveFamilySetting,
  sessionChoices,
  zoneName,
  zoneOffer,
} from './model';

const open: DataStore[] = [];
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});

async function store() {
  const s = await testEnv().open();
  open.push(s);
  await s.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await s.putProfile(profile(CHILD_G2, '2', 'Ben'));
  return s;
}

describe('the choices come from the schema ranges, and keep a stored value that is not listed', () => {
  it('session length 5..30 in fives; daily limit with "No limit"; weekly goal 1..10', () => {
    expect(sessionChoices(10).map((c) => c.value)).toEqual([5, 10, 15, 20, 25, 30]);
    expect(sessionChoices(12).map((c) => c.value)).toEqual([5, 10, 12, 15, 20, 25, 30]);
    expect(capChoices(null)[0]).toEqual({ value: null, label: 'No limit' });
    expect(capChoices(null).map((c) => c.value)).toEqual([null, 15, 20, 30, 45, 60, 90, 120]);
    expect(capChoices(40).map((c) => c.value)).toContain(40);
    expect(goalChoices(5).map((c) => c.value)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(goalChoices(12).at(-1)).toEqual({ value: 12, label: '12 shells' });
    expect(goalChoices(1)[0]?.label).toBe('1 shell');
  });

  it('voice speed shows the listed speed nearest the stored one', () => {
    expect(nearestRate(1)).toBe(1);
    expect(nearestRate(0.83)).toBe(0.8);
    expect(nearestRate(1.16)).toBe(1.2);
  });
});

describe('help sentences', () => {
  it('name the child and the grade’s default; "Always off in kindergarten" only for a kindergartner', () => {
    const k = childHelp('K', 'Ada');
    expect(k.sessionMinutes).toBe(
      'Play winds down gently after this long. For kindergarten: 10 minutes.',
    );
    expect(k.weeklyGoal).toBe(
      'Each Pebbling Ada helps, with at least one question answered, adds a shell to the jar. For kindergarten: 5. A change counts from the next shell. A week already finished stays finished.',
    );
    expect(k.timedChallenges).toBe(
      'In the Rhythm Orchard, a marker shows where Ada’s best run had got by now, to race against. Always off in kindergarten.',
    );
    const g2 = childHelp('2', 'Ben');
    expect(g2.sessionMinutes).toMatch(/For grade 2: 15 minutes\.$/);
    expect(g2.weeklyGoal).toMatch(/For grade 2: 6\./);
    expect(g2.timedChallenges).not.toMatch(/kindergarten/);
    expect(g2.speakOnTap).toBe('Tapping a number, coin or shape says its name.');
    for (const h of [k, g2])
      for (const line of Object.values(h)) expect(line).not.toMatch(/[–—]|your child/);
  });

  it('the time zone has a plain name first, and the id alone when Intl gives none', () => {
    expect(zoneName('America/Chicago')).toBe('Central Time (America/Chicago)');
    expect(zoneName('UTC')).toBe('UTC');
    expect(zoneName('Not/AZone')).toBe('Not/AZone');
    expect(zoneOffer('America/Chicago', 'America/Chicago')).toBeNull();
    expect(zoneOffer('UTC', 'Europe/Paris')).toBe('Europe/Paris');
    expect(zoneOffer('UTC', undefined)).toBeNull();
  });
});

describe('saving writes the whole document from the newest stored copy (last writer wins per document)', () => {
  it('a child setting changes that field only; earlier changes are kept', async () => {
    const s = await store();
    await saveChildSetting(s, CHILD_K as ChildId, { sessionMinutes: 20 });
    await saveChildSetting(s, CHILD_K as ChildId, { weeklyGoal: 8 });
    const k = await s.childSettings(CHILD_K as ChildId);
    expect(k).toMatchObject({ sessionMinutes: 20, weeklyGoal: 8, captions: false });
    // The sibling's document is not touched.
    expect((await s.childSettings(CHILD_G2 as ChildId)).sessionMinutes).toBe(15);
  });

  it('a family volume changes that bus only', async () => {
    const s = await store();
    await saveFamilySetting(s, { volumes: { music: 0.2 } });
    await saveFamilySetting(s, { music: false });
    expect(await s.familySettings()).toMatchObject({
      music: false,
      volumes: { voice: 1, sfx: 0.8, music: 0.2 },
    });
  });

  it('a value outside the schema is refused and nothing changes', async () => {
    const s = await store();
    await expect(saveChildSetting(s, CHILD_K as ChildId, { sessionMinutes: 45 })).rejects.toThrow();
    expect((await s.childSettings(CHILD_K as ChildId)).sessionMinutes).toBe(10);
  });
});

describe('two quick changes on a slow device both stay (#23 review)', () => {
  it('a second save waits for the first write, then reads the newest copy', async () => {
    const s = await store();
    let release = () => {};
    const held = new Promise<void>((r) => {
      release = r;
    });
    let first = true;
    const slow = {
      childSettings: s.childSettings,
      familySettings: s.familySettings,
      putSettings: async (doc: Parameters<DataStore['putSettings']>[0]) => {
        if (first) {
          first = false;
          await held;
        }
        return s.putSettings(doc);
      },
    };
    const k = CHILD_K as ChildId;
    const a = saveChildSetting(slow, k, { sessionMinutes: 20 });
    const b = saveChildSetting(slow, k, { weeklyGoal: 8 });
    const c = saveFamilySetting(slow, { volumes: { music: 0.3 } });
    const d = saveFamilySetting(slow, { voiceRate: 1.2 });
    await new Promise((r) => setTimeout(r, 20));
    release();
    await Promise.all([a, b, c, d]);
    expect(await s.childSettings(k)).toMatchObject({ sessionMinutes: 20, weeklyGoal: 8 });
    const family = await s.familySettings();
    expect(family.volumes.music).toBe(0.3);
    expect(family.voiceRate).toBe(1.2);
  });
});

describe('the Placement row and the parent pages’ sentence (#23 slice 5)', () => {
  const ev = (type: string, ts: number, payload: unknown, n: number) =>
    ({
      id: `019b0000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`,
      familyId: 'f',
      childId: CHILD_G2,
      deviceId: 'd',
      ts,
      type,
      v: 1,
      payload,
    }) as never;
  const ben = { ...profile(CHILD_G2, '2', 'Ben'), advanced: true };
  const T = Date.UTC(2026, 11, 4, 15);
  const done = ev(
    'placement.completed',
    T,
    {
      placementId: 'adventure:x',
      strand: null,
      posterior: {},
      assumed: [],
      items: 5,
      reason: 'budget',
    },
    1,
  );
  const reset = ev('placement.reset', T + 1000, { resetId: 'r1' }, 2);

  it('none yet, working above grade; done on its day; waiting after a reset; the day it started again', () => {
    expect(placementRow(ben, [], 'UTC')).toEqual({
      sentence:
        'Ben has not done the placement adventure yet. The game started from grade 2, working above grade.',
      canReset: true,
    });
    expect(placementRow(ben, [done], 'UTC').sentence).toBe(
      'Ben did the placement adventure on Friday, December 4.',
    );
    expect(placementRow(ben, [done, reset], 'UTC')).toEqual({
      sentence: 'Placement starts again the next time Ben plays.',
      canReset: false,
    });
    expect(placementStartedLine([done], CHILD_G2 as ChildId, 'UTC')).toBeNull();
    expect(placementStartedLine([done, reset], CHILD_G2 as ChildId, 'UTC')).toBe(
      'Placement started again on Friday, December 4.',
    );
  });
});

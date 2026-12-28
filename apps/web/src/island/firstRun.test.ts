// The first run's step rule (05 §10; Refs #26 slice 26b) over every state it reads.

import type { AnyEventEnvelope, ChildId, IslandState } from '@number-island/shared';
import { describe, expect, it } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { adventurePlacementId } from '@/placement/adventure';
import {
  beforeFirstBuild,
  type FirstRunInput,
  firstBuildTarget,
  firstRunStep,
  isNewcomer,
} from './firstRun';

const { gameData } = fixtureContent();
const KID = '019a0000-0000-7000-8000-0000000026b1' as ChildId;
const SIB = '019a0000-0000-7000-8000-0000000026b2' as ChildId;
let n = 0;
const ev = (type: string, childId: string | null, payload: unknown, ts: number) =>
  ({
    id: `019a0000-0000-7000-8000-${(n++).toString(16).padStart(12, '0')}`,
    familyId: '019a0000-0000-7000-8000-00000000f001',
    deviceId: '019a0000-0000-7000-8000-00000000d001',
    childId,
    ts,
    type,
    v: 1,
    payload,
    contentVersion: 'x',
  }) as unknown as AnyEventEnvelope;
const attempt = (childId: string, context: string, ts: number) =>
  ev('attempt', childId, { context }, ts);
const probe = (childId: string, seed: number, ts: number) =>
  ev(
    'placement.probe',
    childId,
    { placementId: adventurePlacementId(childId), seed, correct: true, skipped: false },
    ts,
  );
const placed = (childId: string, buildingId: string, ts: number) =>
  ev('building.placed', childId, { instanceId: buildingId, buildingId, plot: [3, 4] }, ts);
const measured = (childId: string, ts: number) =>
  ev(
    'placement.completed',
    childId,
    { placementId: adventurePlacementId(childId), strand: null, items: 12 },
    ts,
  );
const island = (over: Partial<IslandState> = {}) =>
  ({ name: null, buildings: {}, ...over }) as IslandState;
const cottage = (level: 1 | 2 | 3) =>
  ({
    'shell-cottage': { buildingId: 'shell-cottage', plot: [3, 4], level, placedBy: KID, ts: 1 },
  }) as IslandState['buildings'];

const base = (over: Partial<FirstRunInput> = {}): FirstRunInput => ({
  child: { id: KID, guide: 'shelly', avatarMade: true },
  madeHere: false,
  log: { events: [], island: island() },
  gameData,
  boxesDone: false,
  left: false,
  ...over,
});

describe('firstRunStep', () => {
  it('guide, then character, from the profile alone', () => {
    expect(firstRunStep(base({ child: { id: KID } }))).toBe('guide');
    expect(firstRunStep(base({ child: { id: KID, guide: 'shelly' } }))).toBe('character');
    expect(firstRunStep(base({ child: { id: KID, guide: 'shelly' }, madeHere: true }))).toBe(
      'name',
    );
  });

  it('the shared test profile and the e2e seed stay on the island; Home leaves for the visit', () => {
    const child = {
      id: KID,
      guide: 'shelly',
      avatarMade: true as const,
      skipPlacement: true as const,
    };
    expect(firstRunStep(base({ child }))).toBe('none');
    expect(firstRunStep(base({ left: true }))).toBe('none');
  });

  it('waits for the log after the character', () => {
    expect(firstRunStep(base({ log: null }))).toBeNull();
  });

  it("a newcomer's day: name, boxes, build, then nothing", () => {
    expect(firstRunStep(base())).toBe('name');
    const named = island({ name: 'Shell' });
    expect(firstRunStep(base({ log: { events: [], island: named } }))).toBe('boxes');
    const sorted = [attempt(KID, 'placement', 10), probe(KID, 1, 10)];
    expect(firstRunStep(base({ log: { events: sorted, island: named } }))).toBe('boxes');
    expect(firstRunStep(base({ log: { events: sorted, island: named }, boxesDone: true }))).toBe(
      'build',
    );
    const built = [...sorted, placed(KID, 'shell-cottage', 20)];
    expect(
      firstRunStep(
        base({ log: { events: built, island: island({ name: 'Shell', buildings: cottage(1) }) } }),
      ),
    ).toBe('boxes');
    expect(
      firstRunStep(
        base({
          log: { events: built, island: island({ name: 'Shell', buildings: cottage(1) }) },
          boxesDone: true,
        }),
      ),
    ).toBe('none');
  });

  it('no build before a box is sorted; the end screen asks with sortedNow', () => {
    const named = island({ name: 'Shell' });
    expect(firstRunStep(base({ log: { events: [], island: named }, boxesDone: true }))).toBe(
      'none',
    );
    expect(
      firstRunStep(base({ log: { events: [], island: named }, boxesDone: true, sortedNow: true })),
    ).toBe('build');
  });

  it('a measured placement skips the boxes; the build is still owed', () => {
    const events = [attempt(KID, 'placement', 1), probe(KID, 1, 1), measured(KID, 2)];
    expect(firstRunStep(base({ log: { events, island: island({ name: 'Shell' }) } }))).toBe(
      'build',
    );
  });

  it('an existing child gets the boxes and nothing else of the first run', () => {
    const events = [attempt(KID, 'practice', 1), probe(KID, 1, 5)];
    for (const isl of [island(), island({ name: 'Shell', buildings: cottage(2) })]) {
      expect(firstRunStep(base({ log: { events, island: isl } }))).toBe('boxes');
      expect(firstRunStep(base({ log: { events, island: isl }, boxesDone: true }))).toBe('none');
    }
  });

  it('a sibling on a named island: no name step, and the cottage’s next level to build', () => {
    const events = [
      placed(KID, 'shell-cottage', 1),
      attempt(SIB, 'placement', 5),
      probe(SIB, 1, 5),
    ];
    const isl = island({ name: 'Shell', buildings: cottage(1) });
    const child = { id: SIB, guide: '22', avatarMade: true as const };
    expect(firstRunStep(base({ child, log: { events, island: isl } }))).toBe('boxes');
    expect(firstRunStep(base({ child, log: { events, island: isl }, boxesDone: true }))).toBe(
      'build',
    );
    expect(firstBuildTarget(gameData, isl)).toMatchObject({ level: 2, residentId: 'lark' });
  });

  it('a newcomer on an island whose cottage is at level 2 gets no build step: level 3 needs planks the boxes never give', () => {
    const events = [attempt(SIB, 'placement', 5), probe(SIB, 1, 5)];
    const isl = island({ name: 'Shell', buildings: cottage(2) });
    const child = { id: SIB, guide: '22', avatarMade: true as const };
    expect(firstBuildTarget(gameData, isl)).toBeNull();
    expect(firstRunStep(base({ child, log: { events, island: isl }, boxesDone: true }))).toBe(
      'none',
    );
  });

  it('a newcomer on an island whose cottage is at level 3 gets no build step', () => {
    const events = [attempt(SIB, 'placement', 5), probe(SIB, 1, 5)];
    const isl = island({ name: 'Shell', buildings: cottage(3) });
    const child = { id: SIB, guide: '22', avatarMade: true as const };
    expect(firstBuildTarget(gameData, isl)).toBeNull();
    expect(firstRunStep(base({ child, log: { events, island: isl }, boxesDone: true }))).toBe(
      'none',
    );
  });

  it('two tablets’ logs merged in either order give the same step', () => {
    const a = [attempt(KID, 'placement', 10), probe(KID, 1, 10), probe(KID, 2, 11)];
    const b = [probe(KID, 2, 12), probe(KID, 3, 13)];
    const isl = island({ name: 'Shell' });
    const one = firstRunStep(base({ log: { events: [...a, ...b], island: isl }, boxesDone: true }));
    const two = firstRunStep(base({ log: { events: [...b, ...a], island: isl }, boxesDone: true }));
    expect(one).toBe('build');
    expect(two).toBe(one);
    expect(isNewcomer([...b, ...a], KID)).toBe(true);
  });
});

describe('firstBuildTarget', () => {
  it('is Shell Cottage level 1 and Hobb on an empty island', () => {
    expect(firstBuildTarget(gameData, island())).toMatchObject({
      building: { id: 'shell-cottage' },
      level: 1,
      recipe: { stone: 5, light: 3 },
      residentId: 'hobb',
    });
  });
});

describe('beforeFirstBuild', () => {
  const asked = (
    events: AnyEventEnvelope[],
    on = island({ name: 'Turtle Island' }),
    skip = false,
  ) =>
    beforeFirstBuild({
      child: { ...base().child, ...(skip ? { skipPlacement: true as const } : {}) },
      log: { events, island: on },
      gameData,
    });
  const sorted = [attempt(KID, 'placement', 1), probe(KID, 1, 2)];

  it('holds at every step until the child has built, whether or not they left the step', () => {
    expect(asked([], island())).toBe(true); // the name sheet
    expect(asked([])).toBe(true); // the boxes
    expect(asked(sorted)).toBe(true); // boxes left for another day
    expect(asked([...sorted, measured(KID, 3)])).toBe(true); // the first home
    expect(asked([...sorted, placed(SIB, 'shell-cottage', 3)])).toBe(true);
    expect(asked([...sorted, placed(KID, 'shell-cottage', 3)])).toBe(false);
  });

  it('does not hold without a first run, or when no first build is left', () => {
    expect(asked([], island(), true)).toBe(false); // the adventure is skipped
    expect(asked([attempt(KID, 'practice', 1)])).toBe(false); // weeks of play
  });

  it('does not hold at any step once no first home is left to build', () => {
    // At level 2 the next level needs what the boxes do not give; at level 3 there is none.
    const steps = [[], sorted, [measured(KID, 3)], [...sorted, measured(KID, 3)]];
    for (const name of [null, 'Turtle Island'])
      for (const events of steps)
        for (const level of [2, 3] as const)
          expect(
            asked(events, island({ name, buildings: cottage(level) })),
            `${name}, level ${level}, ${events.length} events`,
          ).toBe(false);
    // A sibling's level 1 leaves level 2 to build: still held.
    expect(asked([], island({ name: 'Turtle Island', buildings: cottage(1) }))).toBe(true);
  });
});

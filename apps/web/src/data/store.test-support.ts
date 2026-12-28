// Test support for the data layer (never imported by app code): the fixture content compiled in
// memory (the same compiler `pnpm content:build` runs, as the engine tests do), the engine's golden replay log (two siblings, six weeks), a
// fresh fake IndexedDB per test, and a deterministic clock and id generator.

import { compileContent } from '@number-island/content';
import { readBuiltTemplateStats, readContentFiles } from '@number-island/content/node';
import { buildSkillGraph } from '@number-island/engine';
import type { AnyEventEnvelope, ChildProfile } from '@number-island/shared';
import { IDBFactory, IDBIndex, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import replayLog from '../../../../packages/engine/test/golden/replay-log.jsonl?raw';
import { createDb, type NumberIslandDb } from './db';
import type { StoreContent } from './projections';
import { createDataStore, type DataStore } from './store';

// Runtime guard: a `nextunique`/`prevunique` cursor on an index that holds no rows fails with
// "UnknownError: Unable to open cursor" on iPadOS 18.5 WebKit (every browser on that iPad), which
// once stopped the game from starting on a new device. fake-indexeddb does not fail that way, so
// every data-layer test that loads this module refuses unique-direction cursors outright and
// records each attempt (`uniqueCursorCalls`), in case a caller swallows the error.
const uniqueCursorLog: string[] = [];

/** Every unique-direction cursor any store test asked for, as `Class.method(direction)`. */
export function uniqueCursorCalls(): readonly string[] {
  return uniqueCursorLog;
}

/** Forgets the recorded attempts (the guard's own self-test triggers some on purpose). */
export function clearUniqueCursorCalls(): void {
  uniqueCursorLog.length = 0;
}

const UNIQUE_DIRECTIONS: ReadonlySet<unknown> = new Set(['nextunique', 'prevunique']);
for (const [name, proto] of [
  ['IDBIndex', IDBIndex.prototype],
  ['IDBObjectStore', IDBObjectStore.prototype],
] as const) {
  for (const method of ['openCursor', 'openKeyCursor'] as const) {
    const original = proto[method] as (...args: unknown[]) => unknown;
    Object.defineProperty(proto, method, {
      configurable: true,
      writable: true,
      value(this: unknown, ...args: unknown[]) {
        if (UNIQUE_DIRECTIONS.has(args[1])) {
          const call = `${name}.${method}(${String(args[1])})`;
          uniqueCursorLog.push(call);
          throw new Error(`${call}: unique-direction cursors fail on iPadOS 18.5 WebKit`);
        }
        return original.apply(this, args);
      },
    });
  }
}

export const FAMILY = '019a0000-0000-7000-8000-00000000f001';
export const CHILD_K = '019a0000-0000-7000-8000-00000000c001';
export const CHILD_G2 = '019a0000-0000-7000-8000-00000000c002';
export const DEVICE = '019a0000-0000-7000-8000-00000000d001';

function compileFixture(): StoreContent {
  const result = compileContent(readContentFiles());
  if (!result.content || !result.contentVersion) {
    throw new Error('the fixture content does not compile');
  }
  return {
    contentVersion: result.contentVersion,
    gameData: result.content.game,
    graph: buildSkillGraph({
      contentVersion: result.contentVersion,
      skills: result.content.skills,
      templates: result.content.templates,
      graph: result.content.graph,
      // The stats the build ships (03 §6.1: seeded lesson examples aim at them).
      templateStats: JSON.parse(readBuiltTemplateStats(result.contentVersion)),
    }),
  };
}

// Compiled when a test file loads this module, not inside its first test. Compiling the whole
// catalog is the largest single cost of a data-layer test file (about half a second alone, many
// times that on a loaded CI runner), and when it was lazy the first test to open a store paid
// for it out of its own 5 s: backup.test.ts's export test timed out that way. Loading a file is
// not under a test's timeout.
const content = compileFixture();

/** The fixture content (graph, game data, content hash), compiled once per test file. */
export function fixtureContent(): StoreContent {
  return content;
}

/** The engine's recorded golden log (04 §8), in file order (not sorted). */
export function replayEvents(): AnyEventEnvelope[] {
  return replayLog
    .split('\n')
    .filter((l) => l.length > 0)
    .map((l) => JSON.parse(l) as AnyEventEnvelope);
}

/** A deterministic clock: starts at `t0`, and `advance(ms)` moves it. */
export function testClock(t0 = Date.UTC(2026, 10, 18, 15)) {
  let t = t0;
  return {
    now: () => t,
    set: (ms: number) => {
      t = ms;
    },
    advance: (ms: number) => {
      t += ms;
    },
  };
}

/** UUIDv7-shaped, strictly increasing ids (the prefix keeps them distinct from fixture ids). */
export function testIds(prefix = 'e') {
  let n = 0;
  const hex = prefix.charCodeAt(0).toString(16).padStart(4, '0');
  return () => {
    n += 1;
    return `019b0000-${hex}-7000-8000-${n.toString(16).padStart(12, '0')}`;
  };
}

/** Ids that hold the time of `now`, as the app's own do (UUIDv7). */
export function testClockIds(now: () => number) {
  let n = 0;
  return () => {
    n += 1;
    const time = now().toString(16).padStart(12, '0');
    return `${time.slice(0, 8)}-${time.slice(8)}-7000-8000-${n.toString(16).padStart(12, '0')}`;
  };
}

export interface TestEnv {
  factory: IDBFactory;
  open(name?: string, overrides?: Partial<StoreContent>): Promise<DataStore>;
  db(name?: string): NumberIslandDb;
  clock: ReturnType<typeof testClock>;
}

/** A fresh IndexedDB (one per test) and a store opener sharing a clock and id generator. */
export function testEnv(idsFor: (now: () => number) => () => string = () => testIds()): TestEnv {
  const factory = new IDBFactory();
  const clock = testClock();
  const ids = idsFor(clock.now);
  const db = (name = 'test') => createDb({ name, indexedDB: factory, IDBKeyRange });
  return {
    factory,
    clock,
    db,
    open: (name = 'test', overrides = {}) =>
      createDataStore({
        db: db(name),
        content: { ...fixtureContent(), ...overrides },
        now: clock.now,
        newId: ids,
        timezone: 'America/Chicago',
      }),
  };
}

export function profile(id: string, grade: ChildProfile['grade'], name = 'Kid'): ChildProfile {
  return {
    id,
    familyId: FAMILY,
    name,
    birthYear: 2020,
    grade,
    advanced: false,
    avatar: {
      skinTone: 's03',
      faceShape: 'round',
      hairStyle: 'short',
      hairColor: 'brown',
      eyeShape: 'round',
      eyeColor: 'brown',
      eyebrows: 'soft',
      glasses: null,
      freckles: false,
      beautyMark: false,
      top: 'tee',
      topColor: 'blue',
      bottom: 'shorts',
      bottomColor: 'green',
      shoes: 'sneakers',
      shoesColor: 'red',
      hat: null,
      accessory: null,
      buddy: 'nib',
    },
    picturePasswordHash: null,
    guide: 'shelly',
    avatarMade: true,
    skipPlacement: true,
    createdAt: 0,
    updatedAt: 0,
  };
}

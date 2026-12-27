// The store a benchmark family plays on: an in-memory log over the app's own projection functions
// (`data/projections.ts`), with the refold rules of `data/store.ts`. Hundreds of simulated days
// would take hours through IndexedDB. `test/store-parity.test.ts` plays the same family on the
// app's real Dexie store and requires the same events and the same projections, so the two cannot
// drift apart.

import { compareEvents } from '@number-island/engine/shell';
import {
  type AnyEventEnvelope,
  type ChildId,
  type ChildProfile,
  type ChildSettings,
  defaultFamilySettings,
  eventEnvelopeSchema,
  type InventoryState,
  type IslandState,
  type LearnerState,
  type WeeklyGoalState,
} from '@number-island/shared';
import type { ProjectionRow } from '@/data/db';
import { isMeasuredInitial, isStrandPayment } from '@/data/placementEvents';
import {
  applyRow,
  childOfSkillsKey,
  FAMILY_KEYS,
  foldRow,
  goalSettingsFor,
  type ProjectionInputs,
  type ProjectionKey,
  relevant,
  type StoreContent,
  skillsKey,
} from '@/data/projections';
import type { AppendableEventType, DataStore } from '@/data/store';
import { FOLLOWED, followsBuildings, writeTimes } from '@/data/writeTime';

/** What the benchmark uses of the app's store. The app's `DataStore` is one of these. */
export type BenchmarkStore = Pick<
  DataStore,
  | 'db'
  | 'now'
  | 'append'
  | 'appendBatch'
  | 'events'
  | 'skillStates'
  | 'everSkillStates'
  | 'island'
  | 'inventory'
  | 'goals'
  | 'familySettings'
  | 'childSettings'
>;

export interface StoreOptions {
  content: StoreContent;
  profiles: readonly ChildProfile[];
  settings: ReadonlyMap<ChildId, ChildSettings>;
  now(): number;
  newId(): string;
}

export type StoreFactory = (options: StoreOptions) => BenchmarkStore | Promise<BenchmarkStore>;

/** Every benchmark family lives in UTC, so a local day never depends on the machine. */
export const BENCHMARK_TIMEZONE = 'UTC';

export function createMemoryStore(options: StoreOptions): BenchmarkStore {
  const { content, profiles, settings, now, newId } = options;
  const familyId = newId();
  const deviceId = newId();
  const log: AnyEventEnvelope[] = [];
  const byType = new Map<string, AnyEventEnvelope[]>();
  const inputs: ProjectionInputs = {
    content,
    children: new Map(profiles.map((p) => [p.id, p.grade === 'K'])),
    goalSettings: goalSettingsFor(
      profiles,
      [...settings].map(([id, value]) => ({ key: `child:${id}` as const, value, updatedAt: 0 })),
      new Set(),
    ),
  };
  const keys: ProjectionKey[] = [...FAMILY_KEYS, ...profiles.map((p) => skillsKey(p.id))];
  const rows = new Map<ProjectionKey, ProjectionRow>(
    keys.map((key) => [key, foldRow(key, [], inputs)]),
  );
  /** Children whose log holds a measured initial placement. */
  const measured = new Set<string>();

  // The refold conditions of `reconcile` in `data/store.ts`: which placement events and strand
  // payments count is decided over the whole log.
  const refolds = (key: ProjectionKey, e: AnyEventEnvelope): boolean => {
    const child = childOfSkillsKey(key);
    if (child !== null)
      return (
        e.type === 'placement.completed' ||
        e.type === 'placement.reset' ||
        (e.type === 'placement.probe' && measured.has(child))
      );
    return key === 'inventory' && isStrandPayment(e);
  };

  const write = (
    type: AppendableEventType,
    payload: unknown,
    childId: ChildId | null,
    ts: number,
  ): AnyEventEnvelope => {
    const e = eventEnvelopeSchema.parse({
      id: newId(),
      familyId,
      childId,
      deviceId,
      ts,
      type,
      v: 1,
      payload,
      contentVersion: content.contentVersion,
    }) as AnyEventEnvelope;
    const same = byType.get(type) ?? [];
    byType.set(type, same);
    log.push(e);
    same.push(e);
    // A building's event is timed after the last one, so what follows can sort before it. The
    // app's store folds the rows again then, and so does this one.
    const late = compareEvents(e, log.at(-2) ?? e) < 0;
    if (late) for (const list of [log, same]) list.sort(compareEvents);
    if (e.childId !== null && isMeasuredInitial(e)) measured.add(e.childId);
    for (const key of keys) {
      if (!relevant(key, e)) continue;
      const row = rows.get(key) as ProjectionRow;
      rows.set(key, late || refolds(key, e) ? foldRow(key, log, inputs) : applyRow(row, e, inputs));
    }
    return e;
  };

  /** The app's own time rule; nothing here comes from another device. */
  const timesAt = (at: number, types: readonly AppendableEventType[]) =>
    writeTimes(at, followsBuildings(types) ? FOLLOWED.flatMap((t) => byType.get(t) ?? []) : []);

  const ofTypes = (types: readonly string[]) => ({
    toArray: async () =>
      types.length === 1
        ? [...(byType.get(types[0] as string) ?? [])]
        : log.filter((e) => types.includes(e.type)),
  });
  // The few reads the app's rules make on the database itself (guards inside a transaction).
  const db = {
    events: {
      where: () => ({
        equals: (type: string) => ofTypes([type]),
        anyOf: (...types: (string | string[])[]) => ofTypes(types.flat()),
      }),
    },
    profiles: { get: async (id: string) => profiles.find((p) => p.id === id) },
  } as unknown as DataStore['db'];

  const data = <T>(key: ProjectionKey): T => (rows.get(key) as ProjectionRow).data as T;

  return {
    db,
    now,
    append: (async (
      type: AppendableEventType,
      payload: unknown,
      opts: { childId: ChildId | null },
    ) =>
      write(type, payload, opts.childId, timesAt(now(), [type])(type))) as BenchmarkStore['append'],
    async appendBatch(events, { childId, guard }) {
      const at = now();
      const times = timesAt(
        at,
        events.map((e) => e.type),
      );
      await guard?.(at);
      return events.map((e) => write(e.type, e.payload, childId, times(e.type)));
    },
    events: async () => [...log],
    skillStates: async (id) => data<LearnerState>(skillsKey(id)),
    // No benchmark child has a placement reset.
    everSkillStates: async () => null,
    island: async () => data<IslandState>('island'),
    inventory: async () => data<InventoryState>('inventory'),
    goals: async () => data<WeeklyGoalState>('goals'),
    familySettings: async () => defaultFamilySettings(BENCHMARK_TIMEZONE),
    async childSettings(id) {
      const found = settings.get(id);
      if (!found) throw new Error(`benchmark store: no settings for ${id}`);
      return found;
    },
  };
}

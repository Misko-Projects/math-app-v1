// A grown-up's gifts and milestones on the child's home (#25 slice 4; 05 §7), loaded on demand.
//
// - A gift waits for the child it was left for (or for any child, when it is for everyone) until
//   it is opened. `gift.opened` is written once per gift on this device: the write's guard reads
//   the log inside its transaction and refuses a second one. Two tablets that each open one gift
//   offline write two; the folds open it once and give its decoration once (02 §5.8).
// - A milestone is reached once its rule holds over the family's facts (`familyFacts`: every
//   child's learner state and the island). `settleMilestones` runs on opening the island, after
//   each request and after each build (the hub's plan key) and writes `milestone.reached` once per
//   milestone under the same kind of guard. Its rules are family-wide.
// - Each child sees a chest open once per device (`milestoneSeen`), and hears a waiting gift's or a
//   new chest's line at most once per island visit (`saidThisVisit`).

import type * as EngineModule from '@number-island/engine';
import { evaluateUnlock, isEvent } from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  ChildId,
  DecorId,
  IslandState,
  SkillGraph,
} from '@number-island/shared';
import type { DataStore } from '@/data/store';
import { type FamilyLearner, familyFacts } from '../building/familyFacts';

export interface WaitingGift {
  giftId: string;
  decorId: DecorId | null;
  message: string | null;
  forEveryone: boolean;
}

const same = (a: string | null | undefined, b: string) =>
  a != null && a.toLowerCase() === b.toLowerCase();

/** The gifts waiting for `childId`, oldest first, from the log's `gift.left` and `gift.opened`. */
export function waitingGifts(events: readonly AnyEventEnvelope[], childId: string): WaitingGift[] {
  const opened = new Set<string>();
  for (const e of events) if (isEvent(e, 'gift.opened')) opened.add(e.payload.giftId);
  const seen = new Set<string>();
  const out: WaitingGift[] = [];
  for (const e of events) {
    if (!isEvent(e, 'gift.left')) continue;
    const g = e.payload;
    if (opened.has(g.giftId) || seen.has(g.giftId)) continue;
    seen.add(g.giftId);
    if (g.toChildId !== null && !same(g.toChildId, childId)) continue;
    out.push({
      giftId: g.giftId,
      decorId: g.decorId,
      message: g.message,
      forEveryone: g.toChildId === null,
    });
  }
  return out;
}

export async function readWaitingGifts(store: DataStore, childId: string): Promise<WaitingGift[]> {
  return waitingGifts(await store.eventsOfType(['gift.left', 'gift.opened']), childId);
}

class Already extends Error {}

/** Writes `gift.opened` by `childId` once per gift; false when this device already holds one. */
export async function openGift(
  store: DataStore,
  childId: ChildId,
  giftId: string,
): Promise<boolean> {
  try {
    await store.appendBatch([{ type: 'gift.opened', payload: { giftId } }], {
      childId,
      guard: async () => {
        const rows = await store.db.events.where('type').equals('gift.opened').toArray();
        if (rows.some((r) => (r.payload as { giftId?: string }).giftId === giftId)) {
          throw new Already();
        }
      },
    });
    return true;
  } catch (e) {
    if (e instanceof Already) return false;
    throw e;
  }
}

/** The milestones whose rules hold now and that are not reached yet. */
export function milestonesDue(
  island: Pick<IslandState, 'milestones'>,
  facts: Parameters<typeof evaluateUnlock>[1],
): string[] {
  return Object.entries(island.milestones)
    .filter(([, m]) => m.reachedTs === null && evaluateUnlock(m.trigger, facts))
    .map(([id]) => id);
}

/** Writes `milestone.reached` for each milestone whose rule now holds; returns the ids written. */
export async function settleMilestones(
  engine: Pick<typeof EngineModule, 'learnerModelFor'>,
  store: DataStore,
  graph: SkillGraph,
): Promise<string[]> {
  const island = await store.island();
  if (!Object.values(island.milestones).some((m) => m.reachedTs === null)) return [];
  const profiles = (await store.allProfiles()).filter((p) => p.deletedAt === undefined);
  const learners: FamilyLearner[] = [];
  for (const p of profiles) {
    const state = await store.skillStates(p.id as ChildId);
    if (state) learners.push({ profile: p, state });
  }
  const due = milestonesDue(island, familyFacts(engine, graph, island, learners, store.now()));
  const written: string[] = [];
  for (const milestoneId of due) {
    try {
      await store.appendBatch([{ type: 'milestone.reached', payload: { milestoneId } }], {
        childId: null,
        guard: async () => {
          const rows = await store.db.events.where('type').equals('milestone.reached').toArray();
          if (rows.some((r) => (r.payload as { milestoneId?: string }).milestoneId === milestoneId))
            throw new Already();
        },
      });
      written.push(milestoneId);
    } catch (e) {
      if (!(e instanceof Already)) throw e;
    }
  }
  return written;
}

// ---- What this child saw on this device (never synced). ----

const seenKey = (childId: string) => `ni.milestoneSeen.${childId.toLowerCase()}`;

export function milestoneSeen(childId: string): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(seenKey(childId)) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function markMilestoneSeen(childId: string, milestoneId: string): void {
  try {
    const seen = milestoneSeen(childId);
    if (seen.has(milestoneId)) return;
    seen.add(milestoneId);
    localStorage.setItem(seenKey(childId), JSON.stringify([...seen]));
  } catch {
    // Private mode without storage: the card may show again next visit; nothing else depends on it.
  }
}

/**
 * Lines said once per island visit (a visit is one play session of one child): the hub may mount
 * again after each request, so the memory lives here, keyed by the session.
 */
const said = new Set<string>();

export function sayOncePerVisit(sessionId: string, what: string): boolean {
  const key = `${sessionId}|${what}`;
  if (said.has(key)) return false;
  said.add(key);
  return true;
}

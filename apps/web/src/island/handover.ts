// What a request earned when its island is gone by the time the result is in (#376; 06 §8
// "Recovery from an update"): the error screen replaced the play area, or the child left it while
// the request was being written. The result waits here for the child who earned it and arrives on
// their next island: once, and only what no island has shown yet (the materials may have arrived
// before the decor could be granted). It is only what is shown: everything is in the log by then,
// so a page load, which forgets this, loses and repeats nothing. Framework-free.

import type { ChildId, DecorId, Recipe } from '@number-island/shared';
import type { RequestMoments, RequestResult } from './hub';

/** What an island has shown of a request. Its decor is granted in order, so a count is enough. */
interface Shown {
  materials: boolean;
  decor: number;
  road: boolean;
  moments: boolean;
}

/** By child, in the order they came in; a request's later result replaces its earlier one. */
const waiting = new Map<string, RequestResult[]>();
/** By child and request. */
const shown = new Map<string, Shown>();
/** Told when a result starts or stops waiting. */
const listeners = new Set<() => void>();
const changed = () => {
  for (const tell of [...listeners]) tell();
};

const keyOf = (childId: ChildId) => childId.toLowerCase();
const requestOf = (childId: ChildId, done: RequestResult) => `${keyOf(childId)} ${done.requestId}`;
export const hasMaterials = (materials: Recipe) =>
  Object.values(materials).some((n) => (n ?? 0) > 0);

/** What of `done` no island has shown yet, or null. */
function unseen(childId: ChildId, done: RequestResult): RequestResult | null {
  const had = shown.get(requestOf(childId, done));
  const materials = had?.materials ? {} : done.materials;
  const decor: DecorId[] = done.decor.slice(had?.decor ?? 0);
  const road = had?.road ? undefined : done.road;
  const moments = had?.moments ? undefined : done.moments;
  if (!hasMaterials(materials) && decor.length === 0 && road === undefined && !moments) return null;
  return {
    requestId: done.requestId,
    materials,
    decor,
    ...(road !== undefined ? { road } : {}),
    ...(moments ? { moments } : {}),
    // What the materials did (#369) goes with them.
    lighthouse: had?.materials ? undefined : done.lighthouse,
  };
}

/** An island shows `done`: none of it arrives again. */
export function noteShown(childId: ChildId, done: RequestResult): void {
  const had = shown.get(requestOf(childId, done));
  shown.set(requestOf(childId, done), {
    materials: Boolean(had?.materials) || hasMaterials(done.materials),
    decor: Math.max(had?.decor ?? 0, done.decor.length),
    road: Boolean(had?.road) || done.road !== undefined,
    moments: Boolean(had?.moments) || done.moments !== undefined,
  });
}

/** Keeps `done` for the child's next island, or the one open now. */
export function handOver(childId: ChildId, done: RequestResult): void {
  if (!unseen(childId, done)) return;
  const others = (waiting.get(keyOf(childId)) ?? []).filter((r) => r.requestId !== done.requestId);
  waiting.set(keyOf(childId), [...others, done]);
  changed();
}

export const isWaiting = (childId: ChildId): boolean => waiting.has(keyOf(childId));

/** Calls `tell` when a result starts or stops waiting. Returns the stop. */
export function onWaiting(tell: () => void): () => void {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}

/** What waits for the child, as one result; it is the caller's to show, and waits no longer. */
export function takeWaiting(childId: ChildId): RequestResult | null {
  const results = waiting.get(keyOf(childId));
  if (!results) return null;
  waiting.delete(keyOf(childId));
  const news = results.flatMap((done) => unseen(childId, done) ?? []);
  for (const done of results) noteShown(childId, done);
  changed();
  return news.length > 0 ? news.reduce(together) : null;
}

/** Two results shown as one arrival, `b` the later one. */
export function together(a: RequestResult, b: RequestResult): RequestResult {
  const materials: Recipe = { ...a.materials };
  for (const [id, n] of Object.entries(b.materials) as [keyof Recipe, number][])
    materials[id] = (materials[id] ?? 0) + n;
  // The island counts on to the furthest stone.
  const road = Math.max(a.road ?? 0, b.road ?? 0);
  const moments = a.moments && b.moments ? bothMoments(a.moments, b.moments) : undefined;
  return {
    ...a,
    ...b,
    materials,
    decor: [...a.decor, ...b.decor],
    ...(road > 0 ? { road } : {}),
    ...(moments ? { moments } : {}),
    lighthouse: b.lighthouse ? { ...b.lighthouse, before: a.lighthouse } : a.lighthouse,
  };
}

async function bothMoments(
  a: Promise<RequestMoments>,
  b: Promise<RequestMoments>,
): Promise<RequestMoments> {
  const [x, y] = await Promise.all([a, b]);
  const mastered = [...(x.mastered ?? []), ...(y.mastered ?? [])];
  // One mastery card, at the building of the later request that mastered something.
  const at = y.mastered || !x.mastered ? y.workshopId : x.workshopId;
  return {
    ...x,
    ...y,
    ...(at !== undefined ? { workshopId: at } : {}),
    ...(mastered.length > 0 ? { mastered } : {}),
  };
}

/** A test's page starts with nothing waiting and nothing shown. */
export function resetHandoverForTests(): void {
  waiting.clear();
  shown.clear();
}

// A request's decor (`reward.decor`, 04 §6.3) is earned when the request is played to its end.
// The grant is written with the request's end: `finish()` of the runner a workshop's screen is
// given writes `request.completed` and then, for a request that ended `complete`, one grant per
// piece, before the screen shows its summary. So closing or reloading the app on the summary
// loses nothing. `finish()` is asked more than once (the summary, Home, the screen going away):
// each piece is granted once. A write that fails is not kept: the next `finish()` asks the
// runner again and grants the pieces that are still owed. Framework-free.

import type { DecorId } from '@number-island/shared';

interface Finishes<S> {
  finish(): Promise<S>;
  /** The runner's progress: `done` resolved tasks of `total` (`TaskRunner.progress`). */
  progress?(): { done: number; total: number };
}

/**
 * Whether a request's end earns its decor: it ended `complete`; or the child left (Home) on the
 * feedback of its last task, every task already resolved, so it is finished though the runner
 * was not moved past that task (it reports `child-exit` then). The Puzzle Tower's star shows
 * closed at that point, and the piece it promised is the child's. Pure.
 */
export function earnsDecor(
  reason: string,
  progress: { done: number; total: number } | undefined,
): boolean {
  if (reason === 'complete') return true;
  return (
    reason === 'child-exit' &&
    progress !== undefined &&
    progress.total > 0 &&
    progress.done >= progress.total
  );
}

export interface DecorGrant<R> {
  /** The runner to give the screen: its `finish()` also writes the grants. */
  runner: R;
  /** The pieces granted so far. */
  earned(): DecorId[];
}

export function withDecorGrant<S extends { reason: string }, R extends Finishes<S>>(
  runner: R,
  decor: readonly DecorId[],
  grant: (id: DecorId) => Promise<unknown>,
): DecorGrant<R> {
  const earned: DecorId[] = [];
  let finishing: Promise<S> | null = null;
  const finish = () => {
    finishing ??= (async () => {
      const summary = await runner.finish();
      if (!earnsDecor(summary.reason, runner.progress?.())) return summary;
      // In order, from the first piece not granted yet.
      while (earned.length < decor.length) {
        const id = decor[earned.length] as DecorId;
        await grant(id);
        earned.push(id);
      }
      return summary;
    })().catch((error) => {
      finishing = null;
      throw error;
    });
    return finishing;
  };
  return { runner: { ...runner, finish }, earned: () => [...earned] };
}

/**
 * The clean-up after a request's screen: finishes through the grant, and once more if that
 * fails. The first call may only have joined a finish the screen began (the child left while a
 * grant was being written): when that write fails, nobody else is left to make it again. Returns
 * the pieces granted; a second failure is reported and the pieces stay as they are.
 */
export async function settleDecorGrant(
  grant: DecorGrant<Finishes<unknown>>,
  report: (error: unknown) => void,
): Promise<DecorId[]> {
  await grant.runner
    .finish()
    .catch(() => grant.runner.finish())
    .catch(report);
  return grant.earned();
}

/** One grant per runner: the screen and the clean-up after it finish through the same one. */
const grants = new WeakMap<object, DecorGrant<unknown>>();

/** `withDecorGrant`, made once for a runner however often it is asked for. */
export function decorGrantFor<S extends { reason: string }, R extends Finishes<S> & object>(
  runner: R,
  decor: readonly DecorId[],
  grant: (id: DecorId) => Promise<unknown>,
): DecorGrant<R> {
  let made = grants.get(runner) as DecorGrant<R> | undefined;
  if (!made) {
    made = withDecorGrant<S, R>(runner, decor, grant);
    grants.set(runner, made as DecorGrant<unknown>);
  }
  return made;
}

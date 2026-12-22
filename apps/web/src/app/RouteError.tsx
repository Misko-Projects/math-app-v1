// What shows when a route can't open: most often a page loaded on demand (the parent area, the
// first-run screens) whose file couldn't be fetched because the device went offline. A child may
// see it too, so the words are calm and blame no one, and both buttons are safe: Try again reloads
// this page, Back to the island goes home inside the running app (the picker is already loaded,
// so it opens offline too). Nothing is deleted or reset. Like the boot failure screen, its copy is
// inline plain text (02 §7): it must work when nothing else could load.
//
// One place has no way back: the welcome screen. Home sends a device with no family straight to
// it, so when its own file is what failed, Back to the island would only lead here again. There
// the screen offers Try again alone.
//
// A part that failed to import because a deploy replaced the files reloads the page once by itself
// (`moduleReload.ts`); a second failure within ten minutes, or no way to load the page again,
// shows this screen as before.

import { Panel } from '@number-island/ui';
import { useContext, useEffect, useState } from 'react';
import {
  type DataRouter,
  UNSAFE_DataRouterContext,
  useMatches,
  useNavigate,
  useRouteError,
} from 'react-router';
import { canReach, reloadOnce, reloadsFor, writesSettled } from './moduleReload';

/**
 * The `handle` of the route home sends a first-run device to (the welcome screen). The error
 * screen asks the router whether the failed page is that route, so the two can't disagree about
 * which addresses reach it (letter case, encoding, trailing slashes).
 */
export const FIRST_RUN_HOME = { firstRunHome: true } as const;

/**
 * Asked later: whether the app is still at rest where it is now. A late answer must not reload a
 * route left, being left, or just arrived at.
 */
function staysHere(router: DataRouter | undefined): () => boolean {
  const at = router?.state.location.key;
  return () => router?.state.navigation.state === 'idle' && router.state.location.key === at;
}

export function RouteError() {
  const error = useRouteError();
  const navigate = useNavigate();
  const canGoHome = !useMatches().some((match) => match.handle === FIRST_RUN_HOME);
  // A part that could not be imported (a deploy since the page opened): reload once, quietly.
  const [reloading, setReloading] = useState(() => reloadsFor(error));
  // The router, asked when the answer comes, not from the last render (which can lag behind a
  // navigation): the browser's Back may be loading its destination, or be there already, while
  // this screen is still up.
  const router = useContext(UNSAFE_DataRouterContext)?.router;
  useEffect(() => {
    // First what the child earned is written (#302: a request ends as its screen unmounts), then the
    // server is asked, so its answer is fresh; each takes 4 s at most, and the screen is blank.
    // (Every route here is under the data router; without one nothing reloads.)
    const still = staysHere(router);
    if (reloading)
      void writesSettled()
        .then((written) => written && canReach())
        .then((ok) => {
          if (!(ok && still() && reloadOnce())) setReloading(false);
        });
  }, [reloading, router]);
  // Try again loads the page too, so it also waits for the writes, 10 s at most, and makes a failed
  // one once more. While one is owed this screen comes back instead: only this page can still make
  // it. Try again then asks again, and the island opens without a page load.
  const [retrying, setRetrying] = useState(false);
  const tryAgain = () => {
    const still = staysHere(router);
    setRetrying(true);
    void writesSettled(10_000).then((written) => {
      if (written && still()) window.location.reload();
      else setRetrying(false);
    });
  };
  const detail = error instanceof Error ? error.message : String(error ?? '');
  // Blank (the page is sand) until the answer comes.
  if (reloading || retrying) return null;
  return (
    <main
      className="flex min-h-dvh w-full items-center justify-center bg-sand p-6 font-body text-ink"
      data-testid="route-error"
    >
      <Panel as="section" title="This part of the island didn’t open" className="w-full max-w-xl">
        <p className="mt-3 text-lg leading-relaxed">
          Let’s try that again. If it still won’t open, ask a grown-up to check that this device is
          connected to the internet.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-4">
          <button type="button" className="ni-btn ni-tone-sea px-8 text-xl" onClick={tryAgain}>
            Try again
          </button>
          {canGoHome ? (
            <button
              type="button"
              className="ni-btn ni-tone-cloud px-8 text-xl"
              onClick={() => navigate('/', { replace: true })}
            >
              Back to the island
            </button>
          ) : null}
        </div>
        {detail ? (
          <details className="mt-6 text-base text-ink-soft">
            <summary className="cursor-pointer font-bold">Details for grown-ups</summary>
            <p className="mt-2 font-mono text-sm [overflow-wrap:anywhere]">{detail}</p>
          </details>
        ) : null}
      </Panel>
    </main>
  );
}

// The parent area's frame (06 §3): behind the gate, normal-density UI, a calm offline cloud in
// the header only (06 §8), and Lock / Back to the island.

import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { PARENT_SECTIONS, type ParentSection } from '@/app/parentSections';
import type { ParentApi } from './api';
import { Button, GateIcon, OfflineCloud } from './kit';
import { useParentApi, useParentGate, useParentUnlocked } from './ParentContext';
import { ParentGateScreen } from './ParentGateScreen';

const SERVER_CHECK_MS = 30_000;

/**
 * Whether the island server answers `/api/health`: checked on entry, every 30 s and when the
 * browser's connection changes. `null` until the first answer. (`navigator.onLine` alone misses a
 * stopped server on a working Wi-Fi.)
 */
function useServerStatus(api: ParentApi, enabled: boolean) {
  const [reachable, setReachable] = useState<boolean | null>(null);
  const [familyAddress, setFamilyAddress] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let ctl: AbortController | null = null;
    const check = () => {
      ctl?.abort();
      const current = new AbortController();
      ctl = current;
      let timedOut = false;
      const timeout = setTimeout(() => {
        timedOut = true;
        current.abort();
      }, 5000);
      api.health(current.signal).then(
        (h) => {
          clearTimeout(timeout);
          if (active && !current.signal.aborted) {
            setReachable(h.ok);
            setFamilyAddress(h.familyAddressing ? window.location.origin : null);
          }
        },
        () => {
          clearTimeout(timeout);
          // A check replaced by a newer one says nothing; a timeout or failure means unreachable.
          if (active && (timedOut || !current.signal.aborted)) setReachable(false);
        },
      );
    };
    const offline = () => setReachable(false);
    check();
    const interval = setInterval(check, SERVER_CHECK_MS);
    window.addEventListener('online', check);
    window.addEventListener('offline', offline);
    return () => {
      active = false;
      ctl?.abort();
      clearInterval(interval);
      window.removeEventListener('online', check);
      window.removeEventListener('offline', offline);
    };
  }, [api, enabled]);
  return { reachable, familyAddress };
}

/** The section that `pathname` (under /parent) belongs to. */
export function currentSection(pathname: string): ParentSection | null {
  const first = pathname.replace(/^\/parent\/?/, '').split('/')[0] ?? '';
  return (
    PARENT_SECTIONS.find((s) =>
      s.path === '' ? first === '' : s.path === first || (s.also ?? []).includes(first),
    ) ?? null
  );
}

/** The sections, as plain links: the current one is marked by a bar and `aria-current`. */
function SectionNav() {
  const { pathname } = useLocation();
  const current = currentSection(pathname);
  return (
    <nav aria-label="Parent area" className="mx-auto max-w-5xl px-4 sm:px-6">
      <ul className="flex flex-wrap gap-x-2">
        {PARENT_SECTIONS.map((s) => {
          const here = s === current;
          return (
            <li key={s.path}>
              <Link
                to={s.path ? `/parent/${s.path}` : '/parent'}
                aria-current={here ? 'page' : undefined}
                className={[
                  'inline-flex min-h-12 items-center border-b-4 px-2 text-lg font-bold',
                  'focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-ink',
                  here ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:text-ink',
                ].join(' ')}
              >
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function ParentLayout() {
  const unlocked = useParentUnlocked();
  const gate = useParentGate();
  const api = useParentApi();
  const { reachable, familyAddress } = useServerStatus(api, unlocked);
  const navigate = useNavigate();

  // Parent activity keeps the 10-minute gate session alive.
  useEffect(() => {
    if (!unlocked) return;
    const touch = () => gate.touch();
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    return () => {
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
    };
  }, [gate, unlocked]);

  if (!unlocked) return <ParentGateScreen />;

  const lock = () => {
    gate.lock();
    void api.logout().catch(() => {});
    navigate('/');
  };

  return (
    <div className="min-h-dvh w-full bg-sand font-body text-ink">
      <header className="sticky top-0 z-10 border-b-2 border-sand-deep bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
          <NavLink
            to="/parent"
            end
            className="flex items-center gap-3 rounded-xl focus-visible:outline-4 focus-visible:outline-ink"
          >
            <GateIcon className="size-9" />
            <span className="font-display text-2xl font-extrabold">Grown-ups</span>
          </NavLink>
          {reachable === false ? (
            <OfflineCloud label="Can’t reach the island server: changes sync when it’s back" />
          ) : null}
          <div className="ml-auto flex items-center gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                // Closed before leaving: the island renders in a transition, and the browser's Back
                // pressed before it shows must not find the area still open. (RootLayout's guard
                // locks it for every other way out.)
                gate.lock();
                navigate('/');
              }}
            >
              Back to the island
            </Button>
            <Button variant="primary" onClick={lock}>
              Lock
            </Button>
          </div>
        </div>
        <SectionNav />
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8 short:py-4 max-[480px]:px-4">
        <Outlet context={familyAddress} />
      </main>
    </div>
  );
}

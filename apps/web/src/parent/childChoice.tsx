// One child at a time in the parent area (06 §3): the Overview and the Skills section share the
// picker, the choice this device keeps, and the line on where the numbers come from.

import type { ChildProfile } from '@number-island/shared';
import { useEffect, useId, useMemo, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { useDeviceRecord, useSyncState } from '@/app/hooks';
import { useProfiles } from '@/data/hooks';
import { formatWhen } from './ParentHome';

/** This device's choice of child (a view preference, not a setting: nothing is written). */
export const CHOSEN_CHILD_KEY = 'ni.parent.overviewChild';

function readChoice(): string | null {
  try {
    return window.localStorage.getItem(CHOSEN_CHILD_KEY);
  } catch {
    return null;
  }
}

function keepChoice(id: string): void {
  try {
    window.localStorage.setItem(CHOSEN_CHILD_KEY, id);
  } catch {
    // Private mode: the choice lasts until the page closes.
  }
}

/** A sync older than this may be missing another tablet's newer play. */
export const STALE_SYNC_MS = 60 * 60_000;

/** The one line on where the numbers come from (06 §3: honest numbers). */
export function syncLine(paired: boolean, lastSyncAt: number | null, now: number): string {
  if (!paired) return 'Numbers from this device only: it does not sync.';
  if (lastSyncAt === null)
    return 'Numbers from this device. It has not synced yet, so play on another tablet may not be here yet.';
  const when = formatWhen(lastSyncAt, now);
  return now - lastSyncAt > STALE_SYNC_MS
    ? `Numbers from this device. Last synced ${when}, so newer play on another tablet may not be here yet.`
    : `Numbers from this device. Last synced ${when}.`;
}

/**
 * The clock's time, read again every `everyMs` while the page is open: the sync line's "an hour
 * ago" and its caution move on without a sync or a click (an offline tablet writes nothing).
 */
export function useNow(clock: { now(): number }, everyMs = 60_000): number {
  const [now, setNow] = useState(() => clock.now());
  useEffect(() => {
    setNow(clock.now());
    const id = window.setInterval(() => setNow(clock.now()), everyMs);
    return () => window.clearInterval(id);
  }, [clock, everyMs]);
  return now;
}

export interface ChildChoice {
  /** undefined while the profiles load. */
  children: readonly ChildProfile[] | undefined;
  child: ChildProfile | null;
  choose(id: string): void;
}

/** The family's children (oldest profile first) and the one this device shows. */
export function useChildChoice(): ChildChoice {
  const profiles = useProfiles();
  const [choice, setChoice] = useState<string | null>(readChoice);
  const children = useMemo(
    () =>
      profiles === undefined
        ? undefined
        : [...profiles]
            .filter((p) => p.deletedAt === undefined)
            .sort((a, b) => a.createdAt - b.createdAt),
    [profiles],
  );
  const child = children?.find((c) => c.id === choice) ?? children?.[0] ?? null;
  return {
    children,
    child,
    choose: (id) => {
      keepChoice(id);
      setChoice(id);
    },
  };
}

/** The sync line, with "Sync now" on a paired device. */
export function SyncLine() {
  const { store, sync } = useAppServices();
  const [syncing, setSyncing] = useState(false);
  const syncState = useSyncState();
  const device = useDeviceRecord();
  const clockNow = useNow(store);
  const paired = Boolean(device?.deviceToken);
  return (
    <div className="-mt-2 flex flex-wrap items-center gap-x-3 text-base text-ink-soft short:-my-2">
      <p>{syncLine(paired, syncState?.lastSyncAt ?? null, clockNow)}</p>
      {paired ? (
        <button
          type="button"
          disabled={syncing}
          onClick={() => {
            setSyncing(true);
            void sync.syncNow('manual').finally(() => setSyncing(false));
          }}
          className="inline-flex min-h-11 items-center rounded-lg font-bold text-ink underline decoration-2 underline-offset-4 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-60"
        >
          {syncing ? 'Syncing…' : 'Sync now'}
        </button>
      ) : null}
    </div>
  );
}

export function ChildPicker({
  legend,
  options,
  chosen,
  onChoose,
}: {
  legend: string;
  options: readonly ChildProfile[];
  chosen: string | null;
  onChoose: (id: string) => void;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-wrap items-center gap-3">
      <legend className="float-left mr-1 text-lg font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((c) => {
          const on = c.id === chosen;
          return (
            <label key={c.id} className="cursor-pointer">
              <input
                type="radio"
                name={name}
                value={c.id}
                checked={on}
                onChange={() => onChoose(c.id)}
                className="peer sr-only"
              />
              <span
                className={[
                  'inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-display text-lg font-bold ring-2',
                  'peer-focus-visible:outline-4 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink',
                  on ? 'bg-ink text-cloud ring-ink' : 'bg-paper text-ink ring-sand-deep',
                ].join(' ')}
              >
                {on ? (
                  <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
                    <path
                      d="M3 8.5 6.5 12 13 4.5"
                      className="fill-none stroke-current"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
                {c.name}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The page's heading row: the title and, for two children or more, the picker. */
export function ChildHeader({
  title,
  legend,
  choice,
}: {
  title: string;
  legend: string;
  choice: ChildChoice;
}) {
  const { children, child, choose } = choice;
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <h1 className="font-display text-4xl font-extrabold short:text-3xl">{title}</h1>
      {children && children.length > 1 ? (
        <ChildPicker
          legend={legend}
          options={children}
          chosen={child?.id ?? null}
          onChoose={choose}
        />
      ) : null}
    </div>
  );
}

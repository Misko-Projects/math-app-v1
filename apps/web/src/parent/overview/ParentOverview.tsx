// The parent area's Overview (06 §3 Dashboard): one child at a time, from this device's copy of
// the log. It only reads: no event, no setting. The frame paints at once; the child's parts fill
// in once that child's events are read (`DataStore.childEvents`, after the first paint, only here).

import type { AnyEventEnvelope, ChildProfile, LearnerState } from '@number-island/shared';
import { Panel } from '@number-island/ui';
import { type ReactNode, useEffect, useId, useMemo, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { useDeviceRecord, useSyncState } from '@/app/hooks';
import { useProfiles, useSettings } from '@/data/hooks';
import { formatWhen } from '../ParentHome';
import type { Rebuild } from './examples';
import {
  type AlertView,
  type DayView,
  learnedRuleText,
  noAlertsText,
  noPlayText,
  type OverviewModel,
  overviewModel,
  PART_FAILED,
  type Part,
} from './model';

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

interface ChildData {
  childId: string;
  events: AnyEventEnvelope[];
  state: LearnerState | null;
}

/** The engine's item core, to rebuild an alert's examples (loaded at boot, its own chunk). */
function useRebuild(): Rebuild | null {
  const [rebuild, setRebuild] = useState<Rebuild | null>(null);
  useEffect(() => {
    let alive = true;
    import('@number-island/engine').then(
      (engine) => {
        if (alive)
          setRebuild(
            () => (t: Parameters<Rebuild>[0], p: Parameters<Rebuild>[1], seed: number) =>
              engine.generateItemFromParams(t, p, { seed }),
          );
      },
      () => {
        // Without the item core, examples use their plain fallback.
      },
    );
    return () => {
      alive = false;
    };
  }, []);
  return rebuild;
}

export function ParentOverview() {
  const { store, content, sync } = useAppServices();
  const [syncing, setSyncing] = useState(false);
  const profiles = useProfiles();
  const settings = useSettings();
  const syncState = useSyncState();
  const device = useDeviceRecord();
  const rebuild = useRebuild();
  const clockNow = useNow(store);
  const [choice, setChoice] = useState<string | null>(readChoice);
  const [data, setData] = useState<ChildData | null>(null);
  const [readFailed, setReadFailed] = useState(false);

  const children = useMemo(
    () =>
      [...(profiles ?? [])]
        .filter((p) => p.deletedAt === undefined)
        .sort((a, b) => a.createdAt - b.createdAt),
    [profiles],
  );
  const child: ChildProfile | null = children.find((c) => c.id === choice) ?? children[0] ?? null;
  const lastSyncAt = syncState?.lastSyncAt ?? null;
  const childId = child?.id ?? null;
  // A finished sync may bring the other tablet's play: its time is part of what is read.
  const readKey = `${childId}|${lastSyncAt ?? ''}`;

  useEffect(() => {
    if (childId === null || readKey === '') return;
    let alive = true;
    setReadFailed(false);
    Promise.all([store.childEvents(childId), store.skillStates(childId)]).then(
      ([events, state]) => {
        if (alive) setData({ childId, events, state });
      },
      () => {
        if (alive) setReadFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [store, childId, readKey]);

  const model: OverviewModel | null = useMemo(() => {
    if (!child || !settings || !data || data.childId !== child.id) return null;
    return overviewModel({
      child: { id: child.id, name: child.name, grade: child.grade },
      events: data.events,
      state: data.state,
      graph: content.store.graph,
      misconceptions: content.misconceptions,
      timezone: settings.family.timezone,
      now: store.now(),
      aiSummary: settings.family['ai.parentSummary'],
      rebuild,
    });
  }, [child, settings, data, content, store, rebuild]);

  const paired = Boolean(device?.deviceToken);

  return (
    <div className="flex flex-col gap-5 short:gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h1 className="font-display text-4xl font-extrabold short:text-3xl">Overview</h1>
        {children.length > 1 ? (
          <ChildPicker
            options={children}
            chosen={child?.id ?? null}
            onChoose={(id) => {
              keepChoice(id);
              setChoice(id);
            }}
          />
        ) : null}
      </div>

      {profiles === undefined ? (
        <p className="text-lg" role="status">
          Loading…
        </p>
      ) : children.length === 0 ? (
        <p className="text-lg">No children on this island yet.</p>
      ) : (
        <>
          <div className="-mt-2 flex flex-wrap items-center gap-x-3 text-base text-ink-soft short:-my-2">
            <p>{syncLine(paired, lastSyncAt, clockNow)}</p>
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
          {child ? <ChildOverview name={child.name} model={model} failed={readFailed} /> : null}
        </>
      )}
    </div>
  );
}

function ChildPicker({
  options,
  chosen,
  onChoose,
}: {
  options: readonly ChildProfile[];
  chosen: string | null;
  onChoose: (id: string) => void;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-wrap items-center gap-3">
      <legend className="float-left mr-1 text-lg font-bold">Whose week</legend>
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel as="section" title={title} className="ni-parent-panel">
      <div className="flex flex-col gap-3 text-lg short:gap-2">{children}</div>
    </Panel>
  );
}

function PartView<T>({ part, children }: { part: Part<T>; children: (value: T) => ReactNode }) {
  return part.ok ? children(part.value) : <p>{PART_FAILED}</p>;
}

function ChildOverview({
  name,
  model,
  failed,
}: {
  name: string;
  model: OverviewModel | null;
  failed: boolean;
}) {
  if (failed) {
    return (
      <Section title="Things to know">
        <p>{PART_FAILED}</p>
      </Section>
    );
  }
  if (!model) {
    return (
      <p className="text-lg" role="status">
        Reading {name}’s play on this device…
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-6 short:gap-4">
      <Section title="Things to know">
        <PartView part={model.alerts}>
          {(alerts) =>
            alerts.length === 0 ? (
              <p>{noAlertsText(name)}</p>
            ) : (
              <>
                <p>
                  Patterns like these are a normal part of learning, and the game gives extra
                  practice on them. Here is something to try together.
                </p>
                <ul className="flex flex-col gap-4 short:gap-3">
                  {alerts.map((a) => (
                    <li key={a.key}>
                      <Alert alert={a} />
                    </li>
                  ))}
                </ul>
              </>
            )
          }
        </PartView>
      </Section>

      {model.noPlay ? (
        <Section title="This week">
          <p>{noPlayText(name)}</p>
        </Section>
      ) : (
        <>
          <Section title="This week">
            <PartView part={model.week}>
              {(week) =>
                week === null ? (
                  <p>{model.quietWeek}</p>
                ) : (
                  <>
                    <p className="font-bold">{week.summary}</p>
                    <DayPicture days={week.days} />
                    {week.endings ? <p>{week.endings}</p> : null}
                  </>
                )
              }
            </PartView>
          </Section>

          <Section title="How hard it feels">
            <PartView part={model.accuracy}>
              {(a) => a.lines.map((line) => <p key={line}>{line}</p>)}
            </PartView>
          </Section>

          <Section title="Maths time">
            <PartView part={model.maths}>
              {(text) => <p>{text ?? 'No play time on this device this week.'}</p>}
            </PartView>
          </Section>

          <Section title="Learned this week">
            <PartView part={model.learned}>
              {(groups) =>
                groups.length === 0 ? (
                  <p>Nothing new learned this week. {learnedRuleText(name)}</p>
                ) : (
                  <>
                    {groups.map((g) => (
                      <div key={g.title ?? 'all'}>
                        {g.title ? <h3 className="font-bold">{g.title}</h3> : null}
                        <SkillList skills={g.skills} />
                      </div>
                    ))}
                    <p className="text-base text-ink-soft">{learnedRuleText(name)}</p>
                  </>
                )
              }
            </PartView>
          </Section>

          <Section title="Coming next">
            <PartView part={model.next}>
              {(next) =>
                next.working.length === 0 && next.ready.length === 0 ? (
                  <p>Nothing queued yet.</p>
                ) : (
                  <>
                    {next.working.length > 0 ? (
                      <div>
                        <h3 className="font-bold">Working on</h3>
                        <SkillList skills={next.working} />
                      </div>
                    ) : null}
                    {next.ready.length > 0 ? (
                      <div>
                        <h3 className="font-bold">Ready to start</h3>
                        <SkillList skills={next.ready} />
                      </div>
                    ) : null}
                  </>
                )
              }
            </PartView>
          </Section>
        </>
      )}

      {model.summary ? (
        <Section title="Weekly summary">
          <p>{model.summary}</p>
        </Section>
      ) : null}
    </div>
  );
}

function SkillList({ skills }: { skills: readonly string[] }) {
  return (
    <ul className="mt-1 list-disc pl-6">
      {skills.map((s, i) => (
        // Two skills may share a name; the position keeps the keys apart.
        // biome-ignore lint/suspicious/noArrayIndexKey: a static list
        <li key={`${i}-${s}`}>{s}</li>
      ))}
    </ul>
  );
}

function Alert({ alert }: { alert: AlertView }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  return (
    <article className="rounded-2xl bg-sand/50 p-4 ring-2 ring-sand-deep short:py-3 max-[480px]:px-3">
      <h3 className="font-display text-xl font-extrabold">{alert.heading}</h3>
      <p className="mt-1">
        On: <span className="font-bold">{alert.skill}</span>
      </p>
      <p className="mt-1">
        {alert.howOften} {alert.lastSeen}
      </p>
      {alert.rightAnswers ? <p className="mt-1">{alert.rightAnswers}</p> : null}
      {alert.tip ? (
        <div className="mt-3 rounded-xl bg-paper p-3 short:mt-2 short:py-2">
          <p className="font-bold">Try this together, away from the tablet:</p>
          <p className="mt-1">{alert.tip}</p>
        </div>
      ) : null}
      {alert.examples.length > 0 ? (
        <div className="mt-3">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((o) => !o)}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg font-bold underline decoration-2 underline-offset-4 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <svg
              viewBox="0 0 12 12"
              className={`size-3 transition-transform ${open ? 'rotate-90' : ''}`}
              aria-hidden="true"
            >
              <path d="M4 2 8.5 6 4 10" className="fill-none stroke-current" strokeWidth="2" />
            </svg>
            {open
              ? 'Hide the examples'
              : `Show ${alert.examples.length === 1 ? 'the example' : `the ${alert.examples.length} examples`}`}
          </button>
          {open ? (
            <ul id={listId} className="mt-2 flex flex-col gap-2 pl-1">
              {alert.examples.map((ex, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: examples never reorder while shown
                <li key={i} className="border-l-4 border-sand-deep pl-3">
                  {ex}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/** Minutes per day as small bars, each with its number printed under it (and read as text). */
function DayPicture({ days }: { days: readonly DayView[] }) {
  const max = Math.max(1, ...days.map((d) => d.minutes ?? 0));
  return (
    <ul className="grid max-w-md grid-cols-7 gap-1.5" aria-label="Minutes each day">
      {days.map((d) => (
        <li key={d.short} className="flex flex-col items-center gap-1">
          <span className="sr-only">
            {d.long}:{' '}
            {d.minutes === null
              ? 'still to come'
              : d.minutes === 0
                ? 'no play'
                : `${d.minutes} minutes`}
          </span>
          <span aria-hidden="true" className="flex h-16 w-full items-end justify-center">
            {d.minutes ? (
              <span
                className="w-full max-w-8 rounded-t-md bg-sea-deep"
                style={{ height: `${Math.max(4, Math.round((d.minutes / max) * 64))}px` }}
              />
            ) : d.minutes === 0 ? (
              <span className="h-0.5 w-full max-w-8 bg-sand-deep" />
            ) : null}
          </span>
          <span aria-hidden="true" className="text-base font-bold tabular-nums">
            {d.minutes === null ? ' ' : d.minutes === 0 ? '·' : d.minutes}
          </span>
          <span aria-hidden="true" className="text-sm text-ink-soft">
            {d.short}
          </span>
        </li>
      ))}
    </ul>
  );
}

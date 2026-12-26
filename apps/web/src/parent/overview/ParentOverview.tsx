// The parent area's Overview (06 §3 Dashboard): one child at a time, from this device's copy of
// the log. It only reads: no event, no setting. The frame paints at once; the child's parts fill
// in once that child's events are read (`DataStore.childEvents`, after the first paint, only here).

import type { AnyEventEnvelope, ChildId, LearnerState, ParentSummary } from '@number-island/shared';
import { Panel } from '@number-island/ui';
import { type ReactNode, useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useAppServices } from '@/app/AppServices';
import { useSyncState } from '@/app/hooks';
import { useSettings } from '@/data/hooks';
import { ChildHeader, SyncLine, useChildChoice } from '../childChoice';
import { skillName } from '../curriculumNames';
import { useParentApi } from '../ParentContext';
import { placementStartedLine } from '../settings/model';
import { skillPath } from '../skills/paths';
import {
  type SummaryText,
  type TemplateContext,
  templateSummary,
  withName,
} from '../summary/template';
import { clearSaved, useWeeklySummary } from '../summary/useWeeklySummary';
import { WeeklySummary } from '../summary/WeeklySummary';
import { lastWeekStart, noFullWeekYet, type WeekStats, weekStats } from '../summary/week';
import {
  type AlertView,
  type DayView,
  datedAtStart,
  learnedRuleText,
  markedLead,
  type NextStep,
  NO_ALERTS,
  noPlayText,
  noStepText,
  type OverviewModel,
  overviewModel,
  PART_FAILED,
  type Part,
  type SkillName,
} from './model';
import { useRebuild } from './useRebuild';

export { CHOSEN_CHILD_KEY, STALE_SYNC_MS, syncLine, useNow } from '../childChoice';

interface ChildData {
  childId: string;
  events: AnyEventEnvelope[];
  state: LearnerState | null;
  /** The skill-state read failed; the event-based parts still show. */
  stateFailed: boolean;
}

export function ParentOverview() {
  const { store, content } = useAppServices();
  const choice = useChildChoice();
  const { children, child } = choice;
  const settings = useSettings();
  const syncState = useSyncState();
  const rebuild = useRebuild();
  const [data, setData] = useState<ChildData | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const lastSyncAt = syncState?.lastSyncAt ?? null;
  const childId = child?.id ?? null;
  // A finished sync may bring the other tablet's play: its time is part of what is read.
  const readKey = `${childId}|${lastSyncAt ?? ''}`;

  useEffect(() => {
    if (childId === null || readKey === '') return;
    let alive = true;
    setReadFailed(false);
    // Two reads: when only the skill states fail, the parts built from events still show.
    const states = store.skillStates(childId).then(
      (state) => ({ state, stateFailed: false }),
      () => ({ state: null, stateFailed: true }),
    );
    Promise.all([store.childEvents(childId), states]).then(
      ([events, { state, stateFailed }]) => {
        if (alive) setData({ childId, events, state, stateFailed });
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
      stateFailed: data.stateFailed,
      graph: content.store.graph,
      misconceptions: content.misconceptions,
      timezone: settings.family.timezone,
      now: store.now(),
      rebuild,
    });
  }, [child, settings, data, content, store, rebuild]);

  // The weekly summary (07 §5): last full week, and this week so far, from the same events.
  const week = useMemo((): {
    weekStart: string;
    firstWeek: boolean;
    last: WeekStats;
    template: SummaryText;
    thisWeek: SummaryText | null;
  } | null => {
    if (!child || !settings || !data || data.childId !== child.id) return null;
    try {
      const timezone = settings.family.timezone;
      const now = store.now();
      const events = datedAtStart(data.events);
      const graph = content.store.graph;
      const specs = new Map(content.misconceptions.map((m) => [m.id, m]));
      const ctx: TemplateContext = {
        name: child.name,
        skillName: (id) => skillName(graph, id),
        strandOf: (id) => graph.skills[id]?.strand ?? null,
        misconception: (id) => {
          const m = specs.get(id);
          return m ? { name: m.name, parentTip: m.parentTip?.trim() || null } : null;
        },
      };
      const base = {
        childId: child.id as ChildId,
        isK: child.grade === 'K',
        events,
        state: data.state,
        graph,
        misconceptions: content.misconceptions,
        timezone,
        now,
      };
      const weekStart = lastWeekStart(now, timezone);
      const last = weekStats({ ...base, weekStart });
      const current = weekStats({ ...base, weekStart: addWeek(weekStart) });
      return {
        weekStart,
        firstWeek: noFullWeekYet(events, timezone, now),
        last,
        template: templateSummary(last, ctx, 'last'),
        thisWeek: current.empty ? null : templateSummary(current, ctx, 'this'),
      };
    } catch {
      return null;
    }
  }, [child, settings, data, content, store]);
  const now = useCallback(() => store.now(), [store]);
  const ai = useWeeklySummary({
    api: useParentApi(),
    childId: (child?.id as ChildId | undefined) ?? null,
    grade: child?.grade ?? null,
    stats: week && !week.firstWeek ? week.last : null,
    enabled: settings?.family['ai.parentSummary'] ?? false,
    now,
    syncedAt: syncState?.lastSyncAt ?? null,
  });
  // Switched off, here or on another tablet (after its sync): this tablet's saved AI wording goes.
  const summaryOff = settings !== undefined && !settings.family['ai.parentSummary'];
  useEffect(() => {
    if (summaryOff) clearSaved();
  }, [summaryOff]);
  const summary =
    child && week ? (
      <WeeklySummary
        // A new child's card starts on the version its own week shows.
        key={`${child.id}|${week.weekStart}`}
        name={child.name}
        weekStart={week.weekStart}
        firstWeek={week.firstWeek}
        template={week.firstWeek ? null : week.template}
        ai={ai.kind === 'ai' ? { kind: 'ai', summary: named(ai.summary, child.name) } : ai}
        thisWeek={week.thisWeek}
        played={!week.firstWeek && !week.last.empty}
      />
    ) : null;

  // Time played and days stay (history); the skill picture starts again after a reset: say since when.
  const started =
    child && settings && data && data.childId === child.id
      ? placementStartedLine(data.events, child.id as ChildId, settings.family.timezone)
      : null;

  return (
    <div className="flex flex-col gap-5 short:gap-3">
      <ChildHeader title="Overview" legend="Whose week" choice={choice} />
      {children === undefined ? (
        <p className="text-lg" role="status">
          Loading…
        </p>
      ) : children.length === 0 ? (
        <p className="text-lg">No children on this island yet.</p>
      ) : (
        <>
          <SyncLine />
          {started ? (
            <p className="text-lg" data-testid="placement-started">
              {started}
            </p>
          ) : null}
          {child ? (
            <ChildOverview name={child.name} model={model} failed={readFailed} summary={summary} />
          ) : null}
        </>
      )}
    </div>
  );
}

/** AI's "your child" as the child's name, on this tablet only. */
function named(s: ParentSummary, name: string): ParentSummary {
  const n = (t: string) => withName(t, name);
  return {
    headline: n(s.headline),
    highlights: [n(s.highlights[0]), n(s.highlights[1]), n(s.highlights[2])],
    watchFor: s.watchFor.map(n),
    tryAtHome: [n(s.tryAtHome[0]), n(s.tryAtHome[1])],
  };
}

/** The Monday a week after `weekStart`. */
function addWeek(weekStart: string): string {
  return new Date(Date.parse(`${weekStart}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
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
  summary,
}: {
  name: string;
  model: OverviewModel | null;
  failed: boolean;
  /** The weekly summary card, under the next step. */
  summary: ReactNode;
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
      {model.alerts.ok && model.alerts.value.length === 0 ? (
        <p className="-mt-3 text-base text-ink-soft short:-mt-1" data-testid="no-alerts">
          {NO_ALERTS}
        </p>
      ) : (
        <Section title="Things to know">
          <PartView part={model.alerts}>
            {(alerts) => (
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
            )}
          </PartView>
        </Section>
      )}

      <Section title="Next step">
        {model.noPlay ? (
          <p>{noStepText(name)}</p>
        ) : (
          <PartView part={model.next}>
            {({ step }) => (step ? <Step step={step} /> : <p>{NOTHING_QUEUED}</p>)}
          </PartView>
        )}
      </Section>

      {summary}

      {model.noPlay ? (
        <Section title="This week">
          <p>{noPlayText(name)}</p>
          {/* A parent can mark skills before the first session: those marks still show. */}
          {model.learned.ok ? <MarkedLine marked={model.learned.value.marked} /> : null}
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
              {({ groups, marked }) => (
                <>
                  {groups.length === 0 ? (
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
                  )}
                  <MarkedLine marked={marked} />
                </>
              )}
            </PartView>
          </Section>

          <Section title="Coming next">
            <PartView part={model.next}>
              {(next) =>
                next.working.length === 0 && next.ready.length === 0 ? (
                  <p>{NOTHING_QUEUED}</p>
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
    </div>
  );
}

const NOTHING_QUEUED = 'Nothing queued yet.';

const STEP_WORDS: Readonly<Record<NextStep['kind'], string>> = {
  working: 'Working on:',
  practised: 'Practised last:',
  ready: 'Ready to start:',
};

/** The skill to look at now, and the strand's idea to do together. */
function Step({ step }: { step: NextStep }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2">
        <h3 className="font-bold">{STEP_WORDS[step.kind]}</h3>
        <SkillLink skill={step.skill} />
      </div>
      {step.idea ? (
        <p>
          <span className="font-bold">Try this together, away from the tablet:</span> {step.idea}
        </p>
      ) : null}
    </>
  );
}

/**
 * A skill's name as a link to its page in the Skills section (plain text without a strand). On its
 * own it is a 44 px target (06 §3); `inSentence` keeps it part of the line of text around it.
 */
function SkillLink({ skill, inSentence = false }: { skill: SkillName; inSentence?: boolean }) {
  if (!skill.strand) return <>{skill.name}</>;
  return (
    <Link
      to={skillPath(skill.strand, skill.id)}
      className={[
        'rounded underline decoration-2 underline-offset-4 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink',
        inSentence ? '' : 'inline-flex min-h-11 min-w-11 items-center',
      ].join(' ')}
    >
      {skill.name}
    </Link>
  );
}

/** "You marked 2 skills as learned this week: A and B." Nothing when there are none. */
function MarkedLine({ marked }: { marked: readonly SkillName[] }) {
  if (marked.length === 0) return null;
  return (
    <p data-testid="marked-this-week">
      {markedLead(marked.length)}{' '}
      {marked.map((s, i) => (
        <span key={s.id}>
          {i > 0 ? (i === marked.length - 1 ? ' and ' : ', ') : null}
          <SkillLink skill={s} inSentence />
        </span>
      ))}
      .
    </p>
  );
}

function SkillList({ skills }: { skills: readonly SkillName[] }) {
  return (
    <ul className="flex list-disc flex-col gap-1 pl-6">
      {skills.map((s) => (
        <li key={s.id}>
          <SkillLink skill={s} />
        </li>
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
      {/* The link's box reaches 4 px into the space of the plain lines around it: the card stays short. */}
      <div className="-my-1 flex flex-wrap items-center gap-x-1.5">
        On:
        <span className="font-bold">
          <SkillLink skill={alert.skill} />
        </span>
      </div>
      <p>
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

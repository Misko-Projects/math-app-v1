// The Skills section (06 §3 Skill Map): one child at a time, in two levels and a page per skill.
// `/parent/skills` lists the strands; `/parent/skills/<strand>` that strand's skills by grade;
// `/parent/skills/<strand>/<skill>` the evidence for one skill and the two override actions, each
// behind a confirmation. The only write is `skill.override` (02 §4.1), after that confirmation.

import { learnerModelFor, skillMap } from '@number-island/engine/shell';
import type {
  AnyEventEnvelope,
  ChildId,
  LearnerState,
  SkillId,
  StrandId,
} from '@number-island/shared';
import { Panel } from '@number-island/ui';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAppServices } from '@/app/AppServices';
import { useSyncState } from '@/app/hooks';
import { useSettings } from '@/data/hooks';
import { ChildHeader, SyncLine, useChildChoice } from '../childChoice';
import { strandTitle } from '../curriculumNames';
import { PART_FAILED } from '../overview/model';
import { useRebuild } from '../overview/useRebuild';
import { placementStartedLine } from '../settings/model';
import { ConfirmDialog } from './ConfirmDialog';
import {
  type Evidence,
  evidence,
  hasWaiting,
  NOT_READY_REASON,
  type PathView,
  type SkillsInput,
  strandGroups,
  strandRows,
  type TopPart,
  topParts,
  UNDO_TEXT,
} from './model';
import { skillPath } from './paths';
import { type FromList, useReturnPlace } from './returnPlace';
import { StatusIcon } from './StatusIcon';

interface ChildData {
  childId: string;
  events: AnyEventEnvelope[];
  state: LearnerState | null;
  badges: { skillId: SkillId; ts: number }[];
}

const linkRow =
  'flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 hover:bg-sand/40 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink';

export function ParentSkills() {
  const { store, content } = useAppServices();
  const choice = useChildChoice();
  const { children, child } = choice;
  const settings = useSettings();
  const syncState = useSyncState();
  const rebuild = useRebuild();
  const params = useParams();
  const [strand, skill] = (params['*'] ?? '').split('/').filter(Boolean) as [
    StrandId | undefined,
    SkillId | undefined,
  ];
  const [data, setData] = useState<ChildData | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const [written, setWritten] = useState(0);
  const childId = child?.id ?? null;
  const readKey = `${childId}|${syncState?.lastSyncAt ?? ''}|${written}`;

  useEffect(() => {
    if (childId === null || readKey === '') return;
    let alive = true;
    setReadFailed(false);
    Promise.all([store.childEvents(childId), store.skillStates(childId), store.collection()]).then(
      ([events, state, collection]) => {
        if (!alive) return;
        const badges = collection.badges[childId.toLowerCase() as ChildId] ?? [];
        setData({ childId, events, state, badges });
      },
      () => {
        if (alive) setReadFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [store, childId, readKey]);

  const input: SkillsInput | null = useMemo(() => {
    if (!child || !settings || !data || data.childId !== child.id || !data.state) return null;
    const graph = content.store.graph;
    const model = learnerModelFor(graph, { childId: child.id, isK: child.grade === 'K' });
    return {
      name: child.name,
      graph,
      entries: skillMap(model, data.state, store.now()),
      events: data.events,
      badges: data.badges,
      timezone: settings.family.timezone,
      now: store.now(),
      rebuild,
    };
  }, [child, settings, data, content, store, rebuild]);

  // After "Start placement again" the skill picture is new: say since when (one plain sentence).
  const started =
    child && settings && data && data.childId === child.id
      ? placementStartedLine(data.events, child.id as ChildId, settings.family.timezone)
      : null;

  const { key, from, leave } = useReturnPlace(input !== null);

  const override = async (to: 'mastered' | 'reset') => {
    if (!child || !skill) return;
    await store.append('skill.override', { skillId: skill, to }, { childId: child.id });
    setWritten((n) => n + 1);
  };

  return (
    <div className="flex flex-col gap-5 short:gap-3">
      <ChildHeader title="Skills" legend="Whose skills" choice={choice} />
      {children === undefined ? (
        <p className="text-lg" role="status">
          Loading…
        </p>
      ) : children.length === 0 ? (
        <p className="text-lg">No children on this island yet.</p>
      ) : (
        <>
          {strand ? null : <SyncLine />}
          {!strand && started ? (
            <p className="text-lg" data-testid="placement-started">
              {started}
            </p>
          ) : null}
          {readFailed ? (
            <Panel as="section" className="ni-parent-panel">
              <p className="text-lg">{PART_FAILED}</p>
            </Panel>
          ) : !input ? (
            <p className="text-lg" role="status">
              {data && !data.state
                ? `${child?.name} has no skills to show yet. After the first session, this page fills in.`
                : `Reading ${child?.name}’s skills on this device…`}
            </p>
          ) : skill && strand ? (
            <SkillPage
              key={skill}
              input={input}
              id={skill}
              from={from}
              leave={leave}
              onOverride={override}
            />
          ) : strand ? (
            <StrandPage input={input} strand={strand} entry={key} leave={leave} />
          ) : (
            <StrandsPage input={input} />
          )}
        </>
      )}
    </div>
  );
}

function Marks({ marks }: { marks: readonly string[] }) {
  return (
    <span aria-hidden="true" className="flex flex-wrap gap-0.5">
      {marks.map((m, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed row in graph order
        <StatusIcon key={i} status={m as never} className="size-3.5" />
      ))}
    </span>
  );
}

function StrandsPage({ input }: { input: SkillsInput }) {
  const rows = strandRows(input);
  return (
    <Panel as="section" title={`${input.name}’s skills by area`} className="ni-parent-panel">
      <TopLine parts={topParts(input)} />
      <ul className="flex flex-col divide-y-2 divide-sand">
        {rows.map((r) => (
          <li key={r.strand}>
            <Link to={skillPath(r.strand)} className={`${linkRow} py-3`}>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-display text-xl font-extrabold">{r.title}</span>
                <Marks marks={r.marks} />
                <span className="text-base">{r.summary}</span>
                {r.working ? <span className="text-base text-ink-soft">{r.working}</span> : null}
              </span>
              <Chevron />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** What is being learned, due and ready across the areas: one line, each name a link. */
function TopLine({ parts }: { parts: readonly TopPart[] }) {
  if (parts.length === 0) return null;
  return (
    <p className="mb-2 text-lg" data-testid="skills-top-line">
      {parts.map((part, i) => (
        <span key={part.label}>
          {i > 0 ? ' ' : null}
          <span className="font-bold">{part.label}: </span>
          {part.links.map((l, j) => (
            <span key={l.id}>
              {j > 0 ? (j === part.links.length - 1 && part.more === 0 ? ' and ' : ', ') : null}
              <Link
                to={skillPath(l.strand, l.id)}
                className="rounded underline decoration-2 underline-offset-4 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                {l.name}
              </Link>
            </span>
          ))}
          {part.more > 0 ? ` and ${part.more} more` : null}.
        </span>
      ))}
    </p>
  );
}

function StrandPage({
  input,
  strand,
  entry,
  leave,
}: {
  input: SkillsInput;
  strand: StrandId;
  /** This list's history entry, which the skill pages opened from it lead back to. */
  entry: string;
  leave: (href: string) => void;
}) {
  const row = strandRows(input).find((r) => r.strand === strand);
  if (!row) return <NotFound />;
  const groups = strandGroups(input, strand);
  return (
    <>
      <BackLink to="/parent/skills">all areas</BackLink>
      <Panel as="section" title={row.title} className="ni-parent-panel">
        <p className="text-lg">{row.summary}</p>
        {hasWaiting(row.marks) ? (
          <p className="text-base text-ink-soft">{NOT_READY_REASON}</p>
        ) : null}
        {groups.map((g) => (
          <div key={g.title} className="mt-4">
            <h3 className="font-display text-lg font-extrabold">{g.title}</h3>
            <ul className="mt-1 flex flex-col divide-y-2 divide-sand">
              {g.skills.map((s) => (
                <li key={s.id}>
                  <Link
                    to={skillPath(strand, s.id)}
                    state={{ from: { strand, key: entry } }}
                    onClick={() => leave(skillPath(strand, s.id))}
                    className={`${linkRow} flex-wrap max-[480px]:gap-x-3 max-[480px]:gap-y-0`}
                  >
                    <StatusIcon status={s.status} />
                    <span className="min-w-0 flex-1 text-lg font-bold">{s.name}</span>
                    <span className="text-base text-ink-soft max-[480px]:basis-full max-[480px]:pl-9">
                      {s.words}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Panel>
    </>
  );
}

function SkillPage({
  input,
  id,
  from,
  leave,
  onOverride,
}: {
  input: SkillsInput;
  id: SkillId;
  /** The list this visit started from; null when the page was opened some other way. */
  from: FromList | null;
  leave: (href: string) => void;
  onOverride: (to: 'mastered' | 'reset') => Promise<void>;
}) {
  const ev = evidence(input, id);
  const [asking, setAsking] = useState<'mastered' | 'reset' | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  // After a change the button that opened the dialog may be gone (a learned skill has no
  // Mark as learned): focus goes to the sentence that says what happened.
  const said = useRef<HTMLParagraphElement | null>(null);
  if (!ev) return <NotFound />;
  const go: Go = { from, leave };
  return (
    <>
      <BackLink
        to={skillPath(from?.strand ?? ev.strand)}
        state={from ? { placeOf: from.key } : undefined}
      >
        {strandTitle(from?.strand ?? ev.strand)}
      </BackLink>
      <Panel as="section" title={ev.row.name} className="ni-parent-panel">
        <div className="flex flex-col gap-3 text-lg">
          <p className="text-base text-ink-soft">{ev.place}</p>
          <p className="flex items-center gap-2 font-bold">
            <StatusIcon status={ev.row.status} />
            {ev.row.words}
          </p>
          {ev.setByYou ? <p>{ev.setByYou}</p> : null}
          {ev.assumed ? <p>{ev.assumed}</p> : null}
          {ev.next ? <p>{ev.next}</p> : null}
          {ev.badge ? <p>{ev.badge}</p> : null}
          {ev.waits ? <p>{ev.waits}</p> : null}
          <Path path={ev.path} name={ev.row.name} go={go} />
          {ev.path.idea ? (
            <p>
              <span className="font-bold">
                Try this together, away from the tablet ({ev.path.idea.area}):
              </span>{' '}
              {ev.path.idea.text}
            </p>
          ) : null}
        </div>
      </Panel>

      <Section title="Last tries counted">
        <div>
          <p>{ev.chance}</p>
          {ev.chanceNote ? <p className="text-base text-ink-soft">{ev.chanceNote}</p> : null}
        </div>
        {ev.triesEmpty ? (
          <p>{ev.triesEmpty}</p>
        ) : (
          <>
            <p className="text-base text-ink-soft">Newest first, up to 10.</p>
            <ol className="flex flex-col divide-y-2 divide-sand">
              {ev.tries.map((t) => (
                <li key={t.key} className="flex gap-3 py-2">
                  <TryMark right={t.right} />
                  <div className="min-w-0 flex-1">
                    <p>
                      <span className="font-bold">{t.result}</span>
                      <span className="text-ink-soft">, {t.day}</span>
                    </p>
                    <p className="text-base">{t.kind}</p>
                    {t.question ? <p className="text-base text-ink-soft">{t.question}</p> : null}
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
        {ev.alone ? (
          <div>
            <h3 className="font-bold">Answered alone, without help</h3>
            <p>{ev.alone.kinds}</p>
            <p>{ev.alone.levels}</p>
          </div>
        ) : null}
      </Section>

      {ev.needsFirst.length + ev.leadsTo.length > 0 ? (
        <Section title="Before and after">
          {ev.needsFirst.length > 0 ? (
            <Links title="Needs first" links={ev.needsFirst} go={go} />
          ) : null}
          {ev.leadsTo.length > 0 ? <Links title="Leads to" links={ev.leadsTo} go={go} /> : null}
        </Section>
      ) : null}

      <Section title="Change this skill">
        <p>
          Only if you know better than the game: for example, if {input.name} learned it at school.
        </p>
        <div className="flex flex-wrap gap-3">
          {ev.canMarkLearned ? (
            <ActionButton
              onClick={(b) => {
                opener.current = b;
                setAsking('mastered');
              }}
            >
              Mark as learned
            </ActionButton>
          ) : null}
          {ev.canStartAgain ? (
            <ActionButton
              onClick={(b) => {
                opener.current = b;
                setAsking('reset');
              }}
            >
              Start again
            </ActionButton>
          ) : null}
        </div>
        <p className="text-base text-ink-soft">{UNDO_TEXT}</p>
        <p
          ref={said}
          role="status"
          tabIndex={-1}
          className="rounded text-base font-bold focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {done}
        </p>
        {failed ? (
          <p role="alert">This change could not be saved on this device. Try again.</p>
        ) : null}
      </Section>

      {asking ? (
        <ConfirmDialog
          title={
            asking === 'mastered'
              ? `Mark “${ev.row.name}” as learned?`
              : `Start “${ev.row.name}” again?`
          }
          lines={asking === 'mastered' ? ev.confirmLearned : ev.confirmStartAgain}
          confirm={asking === 'mastered' ? 'Mark as learned' : 'Start again'}
          onCancel={() => {
            setAsking(null);
            opener.current?.focus();
          }}
          onConfirm={async () => {
            const to = asking;
            setAsking(null);
            setFailed(false);
            try {
              await onOverride(to);
              setDone(to === 'mastered' ? 'Marked as learned.' : 'Started again.');
              said.current?.focus();
            } catch {
              setFailed(true);
              opener.current?.focus();
            }
          }}
        />
      ) : null}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel as="section" title={title} className="ni-parent-panel">
      <div className="flex flex-col gap-3 text-lg">{children}</div>
    </Panel>
  );
}

/** What a link from one skill's page to another passes on. */
interface Go {
  from: FromList | null;
  leave: (href: string) => void;
}

/**
 * What comes first, this skill and the next step: three items in reading order, side by side where
 * there is room. The arrows are decoration.
 */
function Path({ path, name, go }: { path: PathView; name: string; go: Go }) {
  const { first, next } = path;
  const to = next.skill ? skillPath(next.skill.strand, next.skill.id) : null;
  return (
    <ol
      aria-label="The path: what comes first, this skill, the next step"
      className="flex flex-col gap-2 rounded-xl bg-sand/40 p-3 text-base md:flex-row"
    >
      <PathItem title={first.title} arrow>
        {first.text ? <p>{first.text}</p> : null}
        {first.open.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {first.open.map((l) => (
              <li key={l.id}>
                <span className="font-bold">{l.name}</span>
                <span className="text-ink-soft">, {l.words}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </PathItem>
      <PathItem title="This skill" arrow>
        <p className="font-bold">{name}</p>
      </PathItem>
      <PathItem title="Next step">
        {next.skill && to ? (
          <Link
            to={to}
            state={go.from ? { from: go.from } : undefined}
            onClick={() => go.leave(to)}
            className="inline-flex min-h-11 min-w-11 items-center rounded font-bold underline decoration-2 underline-offset-4 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {next.skill.name}
          </Link>
        ) : null}
        <p>{next.text}</p>
      </PathItem>
    </ol>
  );
}

function PathItem({
  title,
  arrow = false,
  children,
}: {
  title: string;
  arrow?: boolean;
  children: ReactNode;
}) {
  return (
    <li className="flex min-w-0 flex-1 flex-col gap-2 md:flex-row">
      <div className="min-w-0 flex-1">
        <h3 className="text-ink-soft">{title}</h3>
        {children}
      </div>
      {arrow ? (
        <svg
          viewBox="0 0 12 12"
          className="size-5 shrink-0 rotate-90 self-start md:rotate-0 md:self-center"
          aria-hidden="true"
        >
          <path
            d="M1 6h9M6.5 2.5 10 6 6.5 9.5"
            className="fill-none stroke-current"
            strokeWidth="1.6"
          />
        </svg>
      ) : null}
    </li>
  );
}

function Links({ title, links, go }: { title: string; links: Evidence['needsFirst']; go: Go }) {
  return (
    <div>
      <h3 className="font-bold">{title}</h3>
      <ul className="mt-1 flex flex-col">
        {links.map((l) => (
          <li key={l.id}>
            <Link
              to={skillPath(l.strand, l.id)}
              state={go.from ? { from: go.from } : undefined}
              onClick={() => go.leave(skillPath(l.strand, l.id))}
              className={`${linkRow} min-h-12 flex-wrap`}
            >
              <span className="font-bold underline decoration-2 underline-offset-4">{l.name}</span>
              <span className="text-base text-ink-soft">{l.words}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ActionButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: (button: HTMLButtonElement) => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => onClick(e.currentTarget)}
      className="inline-flex min-h-12 items-center rounded-full bg-paper px-5 font-display text-lg font-bold ring-2 ring-ink focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink"
    >
      {children}
    </button>
  );
}

function TryMark({ right }: { right: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="mt-1 size-5 shrink-0" aria-hidden="true">
      {right ? (
        <path
          d="M4 10.5 8 14.5 16 5.5"
          className="fill-none stroke-leaf-deep"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <circle cx="10" cy="10" r="4" className="fill-none stroke-ink-soft" strokeWidth="2.4" />
      )}
    </svg>
  );
}

function BackLink({ to, state, children }: { to: string; state?: unknown; children: ReactNode }) {
  return (
    <Link
      to={to}
      state={state}
      className="-mb-2 inline-flex min-h-11 items-center gap-2 self-start rounded-lg font-bold underline decoration-2 underline-offset-4 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
        <path d="M8 2 3.5 6 8 10" className="fill-none stroke-current" strokeWidth="2" />
      </svg>
      Back to {children}
    </Link>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 12 12" className="size-4 shrink-0" aria-hidden="true">
      <path d="M4 2 8.5 6 4 10" className="fill-none stroke-current" strokeWidth="2" />
    </svg>
  );
}

function NotFound() {
  return (
    <>
      <BackLink to="/parent/skills">all areas</BackLink>
      <p className="text-lg">This skill is not in the game’s list any more.</p>
    </>
  );
}

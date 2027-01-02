// The parent area's Settings section (`/parent/settings`, 06 §3 Settings): first the chosen child's
// settings (the same remembered choice as the Overview), then the family's. The row above them
// (./ScopeRow.tsx) stays in view: whose settings these are, the child picker, the jumps, and what
// was saved and sent (./saveLine.ts). Every control here is obeyed by the game (see ./model.ts);
// each change saves at once. Picture passwords stay in "Family and this device", linked from here.

import type { ChildId, ChildProfile, ChildSettings, FamilySettings } from '@number-island/shared';
import { Panel } from '@number-island/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Fragment,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router';
import { useAppServices } from '@/app/AppServices';
import { useDeviceRecord } from '@/app/hooks';
import { useSettings } from '@/data/hooks';
import { placementReset } from '@/data/placementEvents';
import { useChildChoice } from '../childChoice';
import { inputClass, Switch } from '../kit';
import { ConfirmDialog } from '../skills/ConfirmDialog';
import { AiHelpGroup } from './AiHelp';
import { MotorPreview } from './MotorPreview';
import {
  capChoices,
  childHelp,
  DEFAULT_QUIET_HOURS,
  goalChoices,
  nearestRate,
  placementRow,
  resetPlacementLines,
  saveChildSetting,
  saveFamilySetting,
  sessionChoices,
  shownSnapRadius,
  snapChoices,
  startPlacementAgain,
  VOICE_RATES,
  zoneName,
  zoneOffer,
} from './model';
import { JUMPS, PART_HEADING, type Part, place, ScopeRow, useScopeRow } from './ScopeRow';
import { type Saver, useSaver } from './saveLine';

export function ParentSettings() {
  const { children, child, choose } = useChildChoice();
  const settings = useSettings();
  const device = useDeviceRecord();
  const [save, note] = useSaver();
  const { page, slot, row, view, keepPlace, returnToPlace } = useScopeRow();
  const childSettings = child ? settings?.children[child.id.toLowerCase()] : undefined;
  const childId = child?.id;
  const latest = useRef(returnToPlace);
  latest.current = returnToPlace;
  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each child shown
  useLayoutEffect(() => latest.current(false), [childId]);
  return (
    <div ref={page} className="flex flex-col gap-5 short:gap-3">
      <h1 className="font-display text-4xl font-extrabold short:text-3xl">Settings</h1>
      {/* Always here, so that it is followed from the first render. */}
      <ScopeRow
        slot={slot}
        row={row}
        {...view}
        options={children ?? []}
        child={child}
        onChoose={(id) => {
          keepPlace();
          choose(id);
        }}
        note={note}
        paired={device && Boolean(device.deviceToken)}
      />
      {children === undefined || settings === undefined ? (
        <p className="text-lg" role="status">
          Loading…
        </p>
      ) : (
        <>
          {child && childSettings ? (
            <Fragment key={child.id}>
              <ChildPanel child={child} value={childSettings} save={save} />
              {/* A card of its own: a reset is no setting, and it cannot be undone. */}
              <Panel as="section" className="ni-parent-panel">
                <div {...place('Placement')} className="flex flex-col gap-4">
                  <GroupTitle title="Placement" />
                  <PlacementControl
                    child={child}
                    timezone={settings.family.timezone}
                    save={save}
                    onReady={() => latest.current(true)}
                  />
                </div>
              </Panel>
            </Fragment>
          ) : (
            <p className="text-lg">No children on this island yet.</p>
          )}
          {/* As tall as the window at least: a jump can bring its heading up to the row. */}
          <div data-part="family" className="min-h-dvh">
            <FamilyPanel value={settings.family} save={save} />
          </div>
        </>
      )}
    </div>
  );
}

/** A part's card. Its title is where focus lands after a jump, and it describes every jump in it. */
function PartPanel({ part, title, children }: { part: Part; title: string; children: ReactNode }) {
  return (
    <Panel as="section" className="ni-parent-panel">
      <h2
        id={PART_HEADING[part]}
        tabIndex={-1}
        className="ni-panel__title w-fit focus-visible:!outline-offset-2"
      >
        {title}
      </h2>
      {children}
    </Panel>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div
      {...place(title)}
      className="flex flex-col gap-4 border-t-2 border-sand-deep/50 pt-4 first:border-t-0 first:pt-0"
    >
      <GroupTitle title={title} />
      {children}
    </div>
  );
}

/** A group's heading; the ones the scope row jumps to (`JUMPS`) can take focus. */
function GroupTitle({ title }: { title: string }) {
  const jump = JUMPS.find((j) => j.label === title);
  return (
    <h3
      id={jump?.id}
      tabIndex={jump ? -1 : undefined}
      aria-describedby={jump ? PART_HEADING[jump.part] : undefined}
      className="w-fit font-display text-xl font-bold focus-visible:!outline-offset-2"
    >
      {title}
    </h3>
  );
}

function ChildPanel({
  child,
  value,
  save,
}: {
  child: ChildProfile;
  value: ChildSettings;
  save: Saver;
}) {
  const { store } = useAppServices();
  const help = childHelp(child.grade, child.name);
  const isK = child.grade === 'K';
  const set = (what: string, patch: Partial<ChildSettings>) =>
    save(what, () => saveChildSetting(store, child.id as ChildId, patch), child);
  return (
    <PartPanel part="child" title={`For ${child.name}`}>
      <div className="flex flex-col gap-5">
        <Group title="Play time">
          <Select
            label="Session length"
            hint={help.sessionMinutes}
            value={value.sessionMinutes}
            choices={sessionChoices(value.sessionMinutes)}
            onChange={(n) => set('session length', { sessionMinutes: n as number })}
          />
          <Select
            label="Daily limit"
            hint={help.dailyCapMinutes}
            value={value.dailyCapMinutes}
            choices={capChoices(value.dailyCapMinutes)}
            onChange={(n) => set('daily limit', { dailyCapMinutes: n as number | null })}
          />
          <QuietHours
            value={value.quietHours}
            hint={help.quietHours}
            onChange={(q) => set('quiet hours', { quietHours: q })}
          />
        </Group>
        <Group title="Weekly goal">
          <Select
            label="Shells in the jar each week"
            hint={help.weeklyGoal}
            value={value.weeklyGoal}
            choices={goalChoices(value.weeklyGoal)}
            onChange={(n) => set('weekly goal', { weeklyGoal: n as number })}
          />
        </Group>
        <Group title="In the game">
          <Switch
            label="Race your best run"
            hint={help.timedChallenges}
            on={!isK && value.timedChallenges}
            disabled={isK}
            onChange={(on) => set('race your best run', { timedChallenges: on })}
          />
          <Switch
            label="Say numbers when tapped"
            hint={help.speakOnTap}
            on={value.speakOnTap}
            onChange={(on) => set('say numbers when tapped', { speakOnTap: on })}
          />
        </Group>
        <Group title="Moving pieces">
          <Switch
            label="Tap only, no dragging"
            hint={help.tapOnly}
            on={value.tapOnly}
            onChange={(on) => set('tap only', { tapOnly: on })}
          />
          <Select
            label="Snap distance"
            hint={help.snapRadiusPx}
            value={shownSnapRadius(value.snapRadiusPx)}
            choices={snapChoices(value.snapRadiusPx)}
            onChange={(n) => set('snap distance', { snapRadiusPx: n as number })}
          />
          <MotorPreview
            childName={child.name}
            tapOnly={value.tapOnly}
            snapRadiusPx={shownSnapRadius(value.snapRadiusPx)}
          />
        </Group>
      </div>
    </PartPanel>
  );
}

/**
 * Start placement again (06 §3, #23 slice 5): what the game knows today, and one button that asks
 * first. A confirm writes one event; while it waits for the child's adventure, no button.
 */
function PlacementControl({
  child,
  timezone,
  save,
  onReady,
}: {
  child: ChildProfile;
  timezone: string;
  save: Saver;
  /** The row is on the page: nothing of this child is still loading. */
  onReady: () => void;
}) {
  const { store } = useAppServices();
  // The child's own events, live: the row follows a reset or an adventure synced in.
  const events = useLiveQuery(() => store.childEvents(child.id as ChildId), [store, child.id]);
  const [asking, setAsking] = useState(false);
  // The newest reset when a confirm was taken: until the log has a newer one, the button stays
  // away, so a second tap (or a second confirm) writes nothing more.
  const [sent, setSent] = useState<string | null>(null);
  const writing = useRef(false);
  const opener = useRef<HTMLButtonElement>(null);
  const hintId = useId();
  const ready = events !== undefined;
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the row appears
  useLayoutEffect(() => {
    if (ready) onReady();
  }, [ready]);
  if (!events) return null;
  const row = placementRow(child, events, timezone);
  const newest = placementReset(events, child.id as ChildId)?.id ?? '';
  const offered = row.canReset && (sent === null || sent !== newest);
  return (
    <div className="flex flex-col gap-2">
      <p id={hintId} className="text-lg" data-testid="placement-row">
        {row.sentence}
      </p>
      {offered ? (
        <div>
          <button
            ref={opener}
            type="button"
            aria-describedby={hintId}
            onClick={() => setAsking(true)}
            className="inline-flex min-h-12 items-center rounded-full bg-paper px-5 font-display text-lg font-bold ring-2 ring-ink focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            Start placement again
          </button>
        </div>
      ) : null}
      {asking ? (
        <ConfirmDialog
          title={`Start placement again for ${child.name}?`}
          lines={resetPlacementLines(child.name)}
          confirm="Start again"
          onCancel={() => {
            setAsking(false);
            opener.current?.focus();
          }}
          onConfirm={() => {
            if (writing.current) return;
            writing.current = true;
            setAsking(false);
            setSent(newest);
            save(
              'placement starts again',
              () =>
                startPlacementAgain(store, child.id as ChildId).then(
                  () => {
                    writing.current = false;
                  },
                  (e: unknown) => {
                    // Not written: the button comes back so the grown-up can try again.
                    writing.current = false;
                    setSent(null);
                    throw e;
                  },
                ),
              child,
            );
          }}
        />
      ) : null}
    </div>
  );
}

function FamilyPanel({ value, save }: { value: FamilySettings; save: Saver }) {
  const { store } = useAppServices();
  const set = (what: string, patch: Parameters<typeof saveFamilySetting>[1]) =>
    save(what, () => saveFamilySetting(store, patch));
  const here = deviceZone();
  const offer = zoneOffer(value.timezone, here);
  return (
    <PartPanel part="family" title="For the family">
      <div className="flex flex-col gap-5">
        <Group title="Sound">
          <Switch
            label="Music"
            hint="Background music. It plays softer while someone speaks."
            on={value.music}
            onChange={(on) => set('music', { music: on })}
          />
          <Volume
            label="Voice volume"
            value={value.volumes.voice}
            onChange={(v) => set('voice volume', { volumes: { voice: v } })}
          />
          <Volume
            label="Sounds volume"
            value={value.volumes.sfx}
            onChange={(v) => set('sounds volume', { volumes: { sfx: v } })}
          />
          <Volume
            label="Music volume"
            value={value.volumes.music}
            onChange={(v) => set('music volume', { volumes: { music: v } })}
          />
          <Select
            label="Voice speed"
            hint="How fast every spoken line plays."
            value={nearestRate(value.voiceRate)}
            choices={VOICE_RATES}
            onChange={(n) => set('voice speed', { voiceRate: n as number })}
          />
        </Group>
        <Group title="Time zone">
          <p className="text-lg">
            Time zone: <strong>{zoneName(value.timezone)}</strong>
          </p>
          <p className="-mt-3 text-base text-ink-soft">
            Weeks start on Monday and quiet hours follow this time zone. A change applies from now
            on.
          </p>
          {offer ? (
            <div>
              <button
                type="button"
                onClick={() => set('time zone', { timezone: offer })}
                className="inline-flex min-h-12 items-center rounded-full bg-paper px-5 font-display text-lg font-bold ring-2 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink"
              >
                Use this device’s time zone: {zoneName(offer)}
              </button>
            </div>
          ) : null}
        </Group>
        <Group title="Picture passwords">
          <p className="text-lg">
            Each child’s picture password is in{' '}
            <Link
              to="/parent/family"
              className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4"
            >
              Family and this device
            </Link>
            .
          </p>
        </Group>
        <Group title="AI help">
          <AiHelpGroup value={value} save={save} Switch={Switch} />
        </Group>
      </div>
    </PartPanel>
  );
}

function deviceZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

function Hint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-base text-ink-soft">
      {children}
    </p>
  );
}

function Select<T extends number | null>({
  label,
  hint,
  value,
  choices,
  onChange,
}: {
  label: string;
  hint?: string;
  value: T;
  choices: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div {...place(label)} className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <select
        id={id}
        value={String(value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => {
          const c = choices.find((x) => String(x.value) === e.target.value);
          if (c) onChange(c.value);
        }}
        className={`${inputClass} max-w-xs`}
      >
        {choices.map((c) => (
          <option key={String(c.value)} value={String(c.value)}>
            {c.label}
          </option>
        ))}
      </select>
      {hint ? <Hint id={`${id}-hint`}>{hint}</Hint> : null}
    </div>
  );
}

function Volume({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const id = useId();
  const stored = Math.round(value * 10);
  const [shown, setShown] = useState(stored);
  // It follows the stored value once that changes, not when the slider appears: an effect that ran
  // just after the first key or press put the old value back, and the change was lost (#374).
  const known = useRef(stored);
  useEffect(() => {
    if (stored === known.current) return;
    known.current = stored;
    setShown(stored);
  }, [stored]);
  // Saved on the native `change` event, which the browser fires when a drag is let go, on each
  // arrow key, and when VoiceOver or TalkBack adjusts the slider (React's onChange is `input`,
  // every step of a drag). Every one is saved, even back to the stored value: an earlier save may
  // still be on its way, and saves run in turn, so the last one is what stays.
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(onChange);
  latest.current = onChange;
  // A layout effect, so the listener is there before the browser can send the slider any event.
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    const save = () => latest.current(Number(el.value) / 10);
    el.addEventListener('change', save);
    return () => el.removeEventListener('change', save);
  }, []);
  return (
    <div {...place(label)} className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-bold">
        {label}
        <span aria-hidden="true" className="ml-2 font-normal text-ink-soft">
          {shown * 10}%
        </span>
      </label>
      <input
        ref={input}
        id={id}
        type="range"
        min={0}
        max={10}
        step={1}
        value={shown}
        aria-valuetext={`${shown * 10} percent`}
        onChange={(e) => setShown(Number(e.target.value))}
        className="ni-range w-full max-w-sm"
      />
    </div>
  );
}

function QuietHours({
  value,
  hint,
  onChange,
}: {
  value: ChildSettings['quietHours'];
  hint: string;
  onChange: (q: ChildSettings['quietHours']) => void;
}) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const change = (start: string, end: string) => {
    if (start === end) {
      setError('Choose two different times.');
      return;
    }
    setError(null);
    onChange({ start, end });
  };
  return (
    <div {...place('Quiet hours')} className="flex flex-col gap-2">
      <Switch
        label="Quiet hours"
        hint={hint}
        on={value !== null}
        onChange={(on) => onChange(on ? { ...DEFAULT_QUIET_HOURS } : null)}
      />
      {value ? (
        <div className="flex flex-wrap items-end gap-4 pl-1">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-from`} className="font-bold">
              From
            </label>
            <input
              id={`${id}-from`}
              type="time"
              value={value.start}
              onChange={(e) => e.target.value && change(e.target.value, value.end)}
              className={`${inputClass} w-40`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-to`} className="font-bold">
              To
            </label>
            <input
              id={`${id}-to`}
              type="time"
              value={value.end}
              onChange={(e) => e.target.value && change(value.start, e.target.value)}
              className={`${inputClass} w-40`}
            />
          </div>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="font-bold text-coral-deep">
          {error}
        </p>
      ) : null}
    </div>
  );
}

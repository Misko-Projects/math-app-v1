// The parent area's Settings section (`/parent/settings`, 06 §3 Settings): first the chosen child's
// settings (the same picker and remembered choice as the Overview), then the family's. Every
// control here is obeyed by the game (see ./model.ts); each change saves at once and a polite
// status says so. Picture passwords stay in "Family and this device", linked from here.

import type { ChildId, ChildProfile, ChildSettings, FamilySettings } from '@number-island/shared';
import { Panel } from '@number-island/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { useSettings } from '@/data/hooks';
import { placementReset } from '@/data/placementEvents';
import { ChildHeader, useChildChoice } from '../childChoice';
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
  SAVE_NOTE,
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

/** Resolves with whether the write worked; it never rejects. */
type Saver = (what: string, write: () => Promise<void>) => Promise<boolean>;

/** One status line per page: "Saved: …" after a write, or what failed. */
function useSaver(): [Saver, string | null] {
  const [note, setNote] = useState<string | null>(null);
  const seq = useRef(0);
  const save: Saver = (what, write) => {
    const n = ++seq.current;
    return write().then(
      () => {
        if (n === seq.current) setNote(`Saved: ${what}.`);
        return true;
      },
      (e: unknown) => {
        recordDiagnostic('settings.save', e);
        if (n === seq.current) setNote(`Couldn’t save ${what}. Try again.`);
        return false;
      },
    );
  };
  return [save, note];
}

export function ParentSettings() {
  const choice = useChildChoice();
  const settings = useSettings();
  const [save, note] = useSaver();
  const { children, child } = choice;
  const childSettings = child ? settings?.children[child.id.toLowerCase()] : undefined;
  return (
    <div className="flex flex-col gap-5 short:gap-3">
      <ChildHeader title="Settings" legend="Whose settings" choice={choice} />
      <p className="-mt-2 text-base text-ink-soft short:-my-2">{SAVE_NOTE}</p>
      <p role="status" className="sr-only">
        {note ?? ''}
      </p>
      {children === undefined || settings === undefined ? (
        <p className="text-lg" role="status">
          Loading…
        </p>
      ) : (
        <>
          {child && childSettings ? (
            <ChildPanel
              key={child.id}
              child={child}
              value={childSettings}
              timezone={settings.family.timezone}
              save={save}
            />
          ) : (
            <p className="text-lg">No children on this island yet.</p>
          )}
          <FamilyPanel value={settings.family} save={save} />
        </>
      )}
      {note ? (
        <p
          aria-hidden="true"
          className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-full bg-ink px-5 py-2 font-bold text-cloud shadow-ledge"
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 border-t-2 border-sand-deep/50 pt-4 first:border-t-0 first:pt-0">
      <h3 className="font-display text-xl font-bold">{title}</h3>
      {children}
    </div>
  );
}

function ChildPanel({
  child,
  value,
  timezone,
  save,
}: {
  child: ChildProfile;
  value: ChildSettings;
  timezone: string;
  save: Saver;
}) {
  const { store } = useAppServices();
  const help = childHelp(child.grade, child.name);
  const isK = child.grade === 'K';
  const set = (what: string, patch: Partial<ChildSettings>) =>
    save(what, () => saveChildSetting(store, child.id as ChildId, patch));
  return (
    <Panel as="section" title={`For ${child.name}`} className="ni-parent-panel">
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
        <Group title="Placement">
          <PlacementControl child={child} timezone={timezone} save={save} />
        </Group>
      </div>
    </Panel>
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
}: {
  child: ChildProfile;
  timezone: string;
  save: Saver;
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
            save('placement starts again', () =>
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
    <Panel as="section" title="For the family" className="ni-parent-panel">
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
    </Panel>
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
    <div className="flex flex-col gap-1.5">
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

/**
 * A slider in use. `from` is where it last rested: a drag let go there again sends no `change`,
 * and there is nothing to save, so only a value away from it counts as `moved`.
 */
interface Hand {
  from: number;
  moved: boolean;
  /** The fingers, pen or mouse pressing it: the first one drags it. */
  pointers: number[];
  /** Saves on their way. */
  saving: number;
}
const LET_GO = ['pointerup', 'pointercancel', 'pointermove'] as const;
const isHeld = (h: Hand) => h.pointers.length > 0 || h.moved || h.saving > 0;

function Volume({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  /** Saves it; resolves with whether that worked. */
  onChange: (v: number) => Promise<boolean>;
}) {
  const id = useId();
  const stored = Math.round(value * 10);
  const [shown, setShown] = useState(stored);
  // The stored value last taken into account.
  const [known, setKnown] = useState(stored);
  // Under a finger, moved and not saved yet, or a save on its way: the slider stays where it was
  // put, so neither an earlier save landing nor another device's change moves it.
  const [held, setHeld] = useState(false);
  // Otherwise it follows the stored value, also one that came while it was held. Decided while
  // rendering, never in an effect: an effect that ran just after the first key or press put the
  // old value back, and the change was lost (#374).
  if (!held && stored !== known) {
    setKnown(stored);
    setShown(stored);
  }
  const page = useRef(stored);
  page.current = stored;
  const hand = useRef<Hand>({ from: stored, moved: false, pointers: [], saving: 0 });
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
    const save = () => {
      const h = hand.current;
      h.from = Number(el.value);
      h.moved = false;
      h.saving += 1;
      setHeld(isHeld(h));
      void latest.current(h.from / 10).then((saved) => {
        h.saving -= 1;
        // What the page has now is older than this save. After a failed one it is the truth.
        if (saved) setKnown(page.current);
        setHeld(isHeld(h));
      });
    };
    // On the window: a drag can be let go away from the slider. A finger or pen always ends with
    // `pointerup` or `pointercancel`. A mouse can be let go unseen (over a menu, say): then its next
    // move has no button down.
    const letGo = (e: PointerEvent) => {
      const h = hand.current;
      const at = h.pointers.indexOf(e.pointerId);
      if (at < 0) return;
      if (e.type === 'pointermove' && (e.pointerType !== 'mouse' || e.buttons !== 0)) return;
      h.pointers.splice(at, 1);
      // After `pointerup` a slider that was moved sends `change`, and is held until then. Without
      // one, as when the browser takes a touch to scroll the page, no `change` comes.
      if (e.type !== 'pointerup' && at === 0 && h.moved) {
        h.moved = false;
        setShown(h.from);
      }
      setHeld(isHeld(h));
    };
    el.addEventListener('change', save);
    for (const type of LET_GO) window.addEventListener(type, letGo, true);
    return () => {
      el.removeEventListener('change', save);
      for (const type of LET_GO) window.removeEventListener(type, letGo, true);
    };
  }, []);
  return (
    <div className="flex flex-col gap-1.5">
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
        onPointerDown={(e) => {
          // A right click, or Ctrl and a click on a Mac, opens a menu that may keep the release.
          if (e.button !== 0 || e.ctrlKey) return;
          const h = hand.current;
          if (!h.pointers.includes(e.pointerId)) h.pointers.push(e.pointerId);
          setHeld(true);
        }}
        onChange={(e) => {
          const h = hand.current;
          const to = Number(e.target.value);
          if (!h.moved && h.saving === 0) h.from = shown;
          h.moved = to !== h.from;
          setHeld(isHeld(h));
          setShown(to);
        }}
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
    <div className="flex flex-col gap-2">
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

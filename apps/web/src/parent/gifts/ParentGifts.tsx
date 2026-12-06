// The parent area's Gifts and milestones section (`/parent/gifts`; 06 §3, 05 §7; #23, #25 slice 4).
// Leave a gift (a gift decoration, a short message, or both) for one child or for everyone, and set
// real-world milestones the children see as a treasure chest. Every write is one event after one
// confirmation; a write in flight disables its button, so two quick taps write once.

import type {
  AnyEventEnvelope,
  BuildingId,
  ChildId,
  ChildProfile,
  DecorId,
  SkillId,
  UnlockRule,
} from '@number-island/shared';
import { newId } from '@number-island/shared';
import {
  type DecorId as ArtDecorId,
  DECOR,
  DECOR_IDS,
  DecorSvg,
  Panel,
  useNarrationText,
  useSpeech,
} from '@number-island/ui';
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { useSyncState } from '@/app/hooks';
import { useIsland, useProfiles, useSettings } from '@/data/hooks';
import { type FamilyLearner, loadFamilyLearners } from '@/island/building/familyFacts';
import { STRAND_TITLES } from '../curriculumNames';
import { Button, inputClass, Notice } from '../kit';
import { ConfirmDialog } from '../skills/ConfirmDialog';
import { longDay } from '../skills/words';
import {
  alreadyTrue,
  buildingChoices,
  cleanMessage,
  cleanTreat,
  countChoices,
  type GiftRow,
  giftRows,
  MESSAGE_MAX,
  type MilestoneRow,
  milestoneRows,
  milestoneSentence,
  parentFacts,
  pieceName,
  skillsByStrand,
  TREAT_MAX,
  type TriggerNames,
} from './model';

const READ_TYPES = ['gift.left', 'gift.opened', 'milestone.defined', 'child.deleted'] as const;

type Dialog =
  | { kind: 'gift'; toChildId: ChildId | null; decorId: DecorId | null; message: string | null }
  | { kind: 'milestone'; milestoneId: string; label: string; trigger: UnlockRule; isNew: boolean }
  | { kind: 'remove'; row: MilestoneRow };

/** A write refused because the log changed meanwhile; its message is said to the parent. */
class Refused extends Error {}

export function ParentGifts() {
  const { store, content } = useAppServices();
  const profiles = useProfiles();
  const island = useIsland();
  const settings = useSettings();
  const syncState = useSyncState();
  const text = useNarrationText();
  const [written, setWritten] = useState(0);
  const [events, setEvents] = useState<AnyEventEnvelope[] | null>(null);
  const [learners, setLearners] = useState<FamilyLearner[]>([]);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [editing, setEditing] = useState<MilestoneRow | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const writing = useRef(false);
  const [busy, setBusy] = useState(false);

  const children = useMemo(
    () =>
      profiles?.filter((p) => p.deletedAt === undefined).sort((a, b) => a.createdAt - b.createdAt),
    [profiles],
  );
  const readKey = `${syncState?.lastSyncAt ?? ''}|${written}|${children?.length ?? -1}`;
  useEffect(() => {
    if (!children || readKey === '') return;
    let alive = true;
    Promise.all([
      store.eventsOfType(READ_TYPES),
      // The milestone rule's own learners (`loadFamilyLearners`), so the page counts as it does.
      loadFamilyLearners(store, children),
    ]).then(
      ([read, states]) => {
        if (!alive) return;
        setEvents(read);
        setLearners(states);
      },
      (e: unknown) => {
        recordDiagnostic('gifts.read', e);
        if (alive) setFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [store, children, readKey]);

  const gameData = content.store.gameData;
  const graph = content.store.graph;
  const names: TriggerNames = useMemo(
    () => ({
      building: (id: BuildingId) => text(`game.building.${id}` as Parameters<typeof text>[0]),
      skill: (id: SkillId) => graph.skills[id]?.name ?? 'a skill',
    }),
    [text, graph],
  );
  const timezone = settings?.family.timezone ?? 'UTC';
  const day = (ts: number) => longDay(ts, timezone);
  const facts = useMemo(() => (island ? parentFacts(island, learners) : null), [island, learners]);

  /** What the log already says, read inside the write's own transaction. */
  const logged = async (type: 'child.deleted' | 'milestone.reached' | 'milestone.removed') =>
    (await store.db.events.where('type').equals(type).toArray()).map(
      (r) => r.payload as { childId?: string; milestoneId?: string },
    );

  const write = async (what: string, run: () => Promise<unknown>) => {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    try {
      await run();
      setNote(`Saved: ${what}.`);
      setWritten((n) => n + 1);
      setDialog(null);
      setEditing(null);
    } catch (e) {
      if (e instanceof Refused) {
        // Something changed meanwhile (on this tablet or by sync): nothing is written.
        setNote(e.message);
        setDialog(null);
        setEditing(null);
        return;
      }
      recordDiagnostic('gifts.write', e);
      setNote(`Couldn’t save ${what}. Try again.`);
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };

  const nameOf = (id: string | null) =>
    id === null ? 'everyone' : (children?.find((c) => c.id === id)?.name ?? 'your child');

  const confirm = () => {
    if (!dialog) return;
    if (dialog.kind === 'gift') {
      const to = dialog.toChildId;
      void write('the gift', () =>
        store.appendBatch(
          [
            {
              type: 'gift.left',
              payload: {
                giftId: newId(),
                toChildId: to,
                decorId: dialog.decorId,
                message: dialog.message,
              },
            },
          ],
          {
            childId: null,
            // A child removed meanwhile could never open it: it is not left.
            guard: async () => {
              if (to === null) return;
              const gone = await logged('child.deleted');
              if (gone.some((d) => d.childId?.toLowerCase() === to.toLowerCase()))
                throw new Refused('That child was removed, so the gift was not left.');
            },
          },
        ),
      );
    } else if (dialog.kind === 'milestone') {
      const { milestoneId, label, trigger, isNew } = dialog;
      void write('the milestone', () =>
        store.appendBatch(
          [{ type: 'milestone.defined', payload: { milestoneId, label, trigger } }],
          {
            childId: null,
            // A change to one reached or removed meanwhile would rewrite a treat already earned.
            guard: async () => {
              if (isNew) return;
              const done = [
                ...(await logged('milestone.reached')),
                ...(await logged('milestone.removed')),
              ];
              if (done.some((m) => m.milestoneId === milestoneId))
                throw new Refused(
                  'That milestone was reached or removed meanwhile, so it was not changed.',
                );
            },
          },
        ),
      );
    } else {
      void write('the change', () =>
        store.append(
          'milestone.removed',
          { milestoneId: dialog.row.milestoneId },
          { childId: null },
        ),
      );
    }
  };

  const loading = children === undefined || island === undefined || events === null || !facts;
  return (
    <div className="flex flex-col gap-5 short:gap-3" data-testid="parent-gifts">
      <h1 className="font-display text-4xl font-extrabold short:text-3xl">Gifts and milestones</h1>
      <p role="status" className="sr-only">
        {note ?? ''}
      </p>
      {failed ? (
        <Notice tone="error">This page could not be read. Leave the page and open it again.</Notice>
      ) : null}
      {loading ? (
        <p className="text-lg" role="status">
          Loading…
        </p>
      ) : children.length === 0 ? (
        <p className="text-lg">No children on this island yet.</p>
      ) : (
        <>
          <GiftForm
            kids={children}
            pieces={gameData.decor.filter((d) => d.source === 'gift').map((d) => d.id as DecorId)}
            busy={busy}
            onLeave={(g) => setDialog({ kind: 'gift', ...g })}
          />
          <GiftList rows={giftRows(events, children)} day={day} />
          <Milestones
            key={editing?.milestoneId ?? 'new'}
            editing={editing}
            rows={milestoneRows(island, events)}
            names={names}
            facts={facts}
            buildings={buildingChoices(gameData.buildings)}
            strands={skillsByStrand(graph)}
            busy={busy}
            day={day}
            onSet={(m) => setDialog({ kind: 'milestone', ...m })}
            onEdit={setEditing}
            onRemove={(row) => setDialog({ kind: 'remove', row })}
          />
        </>
      )}
      {dialog?.kind === 'gift' ? (
        <ConfirmDialog
          title={`Leave this gift for ${nameOf(dialog.toChildId)}?`}
          lines={[
            dialog.decorId ? `Decoration: ${pieceName(dialog.decorId)}.` : 'No decoration.',
            dialog.message ? `Message: “${dialog.message}”` : 'No message.',
            ...(dialog.toChildId === null
              ? [
                  'The first child to open it opens it for the whole family. The decoration belongs to the whole island either way.',
                ]
              : []),
            'A gift cannot be taken back once it is left.',
          ]}
          confirm="Leave the gift"
          onCancel={() => setDialog(null)}
          onConfirm={confirm}
        />
      ) : null}
      {dialog?.kind === 'milestone' ? (
        <ConfirmDialog
          title={dialog.isNew ? 'Set this milestone?' : 'Change this milestone?'}
          lines={[
            milestoneSentence(dialog, names),
            facts && alreadyTrue(dialog.trigger, facts)
              ? 'This has already happened, so the chest will open the next time the island is opened.'
              : 'Your children will see a closed treasure chest on the island. It opens when this happens.',
          ]}
          confirm={dialog.isNew ? 'Set the milestone' : 'Save the change'}
          onCancel={() => setDialog(null)}
          onConfirm={confirm}
        />
      ) : null}
      {dialog?.kind === 'remove' ? (
        <ConfirmDialog
          title="Remove this milestone?"
          lines={[
            milestoneSentence(dialog.row, names),
            dialog.row.reachedTs === null
              ? 'Your children will no longer see its treasure chest.'
              : 'It is taken off this list. A child who has not seen its chest open yet will not see it now.',
            'A removed milestone cannot be brought back.',
          ]}
          confirm="Remove"
          onCancel={() => setDialog(null)}
          onConfirm={confirm}
        />
      ) : null}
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

/** A row of pill radios (the child picker's look). */
function Pills<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { id: T; label: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((o) => {
          const on = o.id === value;
          return (
            <label key={o.id} className="cursor-pointer">
              <input
                type="radio"
                name={name}
                value={o.id}
                checked={on}
                onChange={() => onChange(o.id)}
                className="peer sr-only"
              />
              <span
                className={[
                  'inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-display text-lg font-bold ring-2',
                  'peer-focus-visible:outline-4 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink',
                  on ? 'bg-ink text-cloud ring-ink' : 'bg-paper text-ink ring-sand-deep',
                ].join(' ')}
              >
                {o.label}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

const NO_PIECE = 'none';

/** Every piece is drawn in one picture box, centred, its proportions kept (the decor tray's rule). */
const PIECE_BOX = 80;

function PiecePicture({ id, box }: { id: string; box: number }) {
  if (!drawn(id)) return null;
  const v = DECOR[id].viewBox;
  return <DecorSvg id={id} size={Math.min(box, (box * v.w) / v.h)} aria-hidden />;
}

/** A piece the kit draws (a log from a newer build may name one it does not). */
const drawn = (id: string | null): id is ArtDecorId =>
  id !== null && (DECOR_IDS as readonly string[]).includes(id);

function GiftForm({
  kids,
  pieces,
  busy,
  onLeave,
}: {
  kids: readonly ChildProfile[];
  pieces: readonly DecorId[];
  busy: boolean;
  onLeave: (g: {
    toChildId: ChildId | null;
    decorId: DecorId | null;
    message: string | null;
  }) => void;
}) {
  const { audio } = useSpeech();
  const [to, setTo] = useState<string>(kids[0]?.id ?? 'all');
  // A child removed while the page is open is no longer offered (nor kept chosen).
  useEffect(() => {
    if (to !== 'all' && !kids.some((k) => k.id === to)) setTo(kids[0]?.id ?? 'all');
  }, [kids, to]);
  const [piece, setPiece] = useState<string>(pieces[0] ?? NO_PIECE);
  const [raw, setRaw] = useState('');
  const pieceName_ = useId();
  const messageId = useId();
  const countId = useId();
  const message = cleanMessage(raw);
  const decorId = piece === NO_PIECE ? null : (piece as DecorId);
  const empty = decorId === null && message === null;
  const everyone = to === 'all';
  return (
    <Panel as="section" title="Leave a gift" className="ni-parent-panel">
      <div className="flex flex-col gap-5">
        <Pills
          legend="Who is it for?"
          options={[
            ...kids.map((c) => ({ id: c.id as string, label: c.name })),
            { id: 'all', label: 'Everyone' },
          ]}
          value={to}
          onChange={setTo}
        />
        {everyone ? (
          <p className="-mt-3 text-base text-ink-soft">
            The first child to open it opens it for the whole family. The decoration belongs to the
            whole island either way.
          </p>
        ) : null}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-bold">Pick a decoration</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[...pieces, NO_PIECE].map((id) => {
              const on = id === piece;
              return (
                <label key={id} className="cursor-pointer">
                  <input
                    type="radio"
                    name={pieceName_}
                    value={id}
                    checked={on}
                    onChange={() => setPiece(id)}
                    className="peer sr-only"
                  />
                  <span
                    className={[
                      'flex h-full flex-col items-center justify-start gap-2 rounded-2xl p-3 text-center font-bold ring-2',
                      'peer-focus-visible:outline-4 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink',
                      on ? 'bg-sky-light ring-4 ring-ink' : 'bg-paper ring-sand-deep',
                    ].join(' ')}
                    data-testid={`gift-piece-${id}`}
                  >
                    <span className="flex size-20 items-center justify-center">
                      {id === NO_PIECE ? (
                        <span className="text-base font-normal text-ink-soft">Just a message</span>
                      ) : (
                        <PiecePicture id={id} box={PIECE_BOX} />
                      )}
                    </span>
                    {id === NO_PIECE ? 'No decoration' : pieceName(id)}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={messageId} className="font-bold">
            Your message (optional)
          </label>
          <textarea
            id={messageId}
            value={raw}
            maxLength={MESSAGE_MAX}
            rows={2}
            onChange={(e) => setRaw(e.target.value)}
            aria-describedby={countId}
            className={`${inputClass} py-3`}
            data-testid="gift-message"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id={countId} className="text-base text-ink-soft" aria-live="polite">
              {raw.length} of {MESSAGE_MAX}
            </p>
            <Button
              variant="secondary"
              disabled={message === null || !audio}
              onClick={() => {
                if (message) void audio?.sayText(message).catch(() => {});
              }}
              data-testid="gift-hear"
            >
              Hear it
            </Button>
          </div>
          <p className="text-base text-ink-soft">
            Your message is read aloud by the tablet’s own voice. It is saved with your family’s
            play and syncs like the rest. It is not sent to any speech service.
          </p>
        </div>
        <p className="text-base text-ink-soft">A gift cannot be taken back once it is left.</p>
        <div className="flex flex-wrap items-center gap-4">
          <Button
            disabled={empty || busy}
            onClick={() =>
              onLeave({ toChildId: everyone ? null : (to as ChildId), decorId, message })
            }
            data-testid="gift-leave"
          >
            Leave the gift
          </Button>
          {empty ? (
            <p className="text-base font-bold">Pick a decoration or write a message.</p>
          ) : null}
        </div>
      </div>
    </Panel>
  );
}

function GiftList({ rows, day }: { rows: readonly GiftRow[]; day: (ts: number) => string }) {
  return (
    <Panel as="section" title="Gifts you have left" className="ni-parent-panel">
      {rows.length === 0 ? (
        <p className="text-lg">No gifts yet.</p>
      ) : (
        <ul className="flex flex-col divide-y-2 divide-sand-deep/50" data-testid="gift-list">
          {rows.map((g) => (
            <li
              key={g.giftId}
              className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3 first:pt-0 last:pb-0"
              data-testid="gift-row"
              data-opened={String(g.opened !== null)}
            >
              <span className="flex size-24 shrink-0 items-center justify-center rounded-2xl bg-sand/60">
                {g.decorId ? <PiecePicture id={g.decorId} box={PIECE_BOX} /> : null}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="font-bold">
                  {g.forWho}: {g.decorId ? pieceName(g.decorId) : 'Just a message'}
                </p>
                <p className="break-words">{g.message ? `“${g.message}”` : 'No message'}</p>
                <p className="text-base text-ink-soft">Left on {day(g.leftTs)}</p>
              </div>
              <p className="font-bold" data-testid="gift-state">
                {g.opened
                  ? `Opened${g.opened.by ? ` by ${g.opened.by}` : ''} on ${day(g.opened.ts)}`
                  : 'Waiting'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

type TriggerKind = 'building' | 'skill' | 'count';

function Milestones({
  editing,
  rows,
  names,
  facts,
  buildings,
  strands,
  busy,
  day,
  onSet,
  onEdit,
  onRemove,
}: {
  editing: MilestoneRow | null;
  rows: readonly MilestoneRow[];
  names: TriggerNames;
  facts: ReturnType<typeof parentFacts>;
  buildings: { id: BuildingId; levels: number[] }[];
  strands: Map<string, { id: SkillId; name: string }[]>;
  busy: boolean;
  day: (ts: number) => string;
  onSet: (m: { milestoneId: string; label: string; trigger: UnlockRule; isNew: boolean }) => void;
  onEdit: (row: MilestoneRow | null) => void;
  onRemove: (row: MilestoneRow) => void;
}) {
  const t = editing?.trigger;
  const [kind, setKind] = useState<TriggerKind>(
    t && 'skill' in t ? 'skill' : t && 'masteredCount' in t ? 'count' : 'building',
  );
  const [treat, setTreat] = useState(editing?.label ?? '');
  const [building, setBuilding] = useState<string>(
    t && 'building' in t ? t.building : (buildings[0]?.id ?? ''),
  );
  const [level, setLevel] = useState<number>(t && 'building' in t ? (t.level ?? 1) : 1);
  const strandIds = [...strands.keys()];
  const [strand, setStrand] = useState<string>(
    t && 'skill' in t ? (t.skill.split('.')[0] ?? '') : (strandIds[0] ?? ''),
  );
  const strandSkills = strands.get(strand) ?? [];
  const [skill, setSkill] = useState<string>(t && 'skill' in t ? t.skill : '');
  const counts = countChoices(facts.maxMasteredCount ?? 0);
  const [count, setCount] = useState<number>(
    t && 'masteredCount' in t ? t.masteredCount : (counts[0] ?? 0),
  );
  const treatId = useId();
  const buildingId = useId();
  const levelId = useId();
  const strandId = useId();
  const skillId = useId();
  const countId = useId();

  const levels = buildings.find((b) => b.id === building)?.levels ?? [1];
  const chosenSkill = strandSkills.some((s) => s.id === skill) ? skill : '';
  const trigger: UnlockRule | null =
    kind === 'building'
      ? building
        ? level > 1
          ? { building: building as BuildingId, level: level as 2 | 3 }
          : { building: building as BuildingId }
        : null
      : kind === 'skill'
        ? chosenSkill
          ? { skill: chosenSkill as SkillId, atLeast: 'mastered' }
          : null
        : count > 0
          ? { masteredCount: count }
          : null;
  const label = cleanTreat(treat);
  const ready = trigger !== null && label !== null;
  const isTrue = trigger ? alreadyTrue(trigger, facts) : false;
  const builtTo = (id: string) => facts.buildings[id as BuildingId] ?? 0;

  return (
    <Panel as="section" title="Milestones" className="ni-parent-panel">
      <div className="flex flex-col gap-5">
        <p>
          Set a real-world treat for something that happens on the island. Your children see a
          closed treasure chest that opens when it happens.
        </p>
        {editing ? <Notice>Changing: {milestoneSentence(editing, names)}</Notice> : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={treatId} className="font-bold">
            What is the treat?
          </label>
          <input
            id={treatId}
            value={treat}
            maxLength={TREAT_MAX}
            onChange={(e) => setTreat(e.target.value)}
            className={inputClass}
            data-testid="milestone-treat"
          />
          <p className="text-base text-ink-soft">
            For example: Pancake breakfast! {treat.length} of {TREAT_MAX}. Your children hear these
            words read aloud.
          </p>
        </div>
        <Pills<TriggerKind>
          legend="When does it open?"
          options={[
            { id: 'building', label: 'A building' },
            { id: 'skill', label: 'A skill' },
            { id: 'count', label: 'A number of skills' },
          ]}
          value={kind}
          onChange={setKind}
        />
        {kind === 'building' ? (
          <div className="flex flex-wrap gap-4">
            <div className="flex min-w-56 flex-1 flex-col gap-1.5">
              <label htmlFor={buildingId} className="font-bold">
                Building
              </label>
              <select
                id={buildingId}
                value={building}
                onChange={(e) => {
                  setBuilding(e.target.value);
                  setLevel(1);
                }}
                className={inputClass}
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {names.building(b.id)}
                    {builtTo(b.id) > 0 ? ' (already built)' : ''}
                  </option>
                ))}
              </select>
            </div>
            {levels.length > 1 ? (
              <div className="flex min-w-40 flex-col gap-1.5">
                <label htmlFor={levelId} className="font-bold">
                  When it is
                </label>
                <select
                  id={levelId}
                  value={level}
                  onChange={(e) => setLevel(Number(e.target.value))}
                  className={inputClass}
                >
                  {levels.map((l) => (
                    <option key={l} value={l}>
                      {l === 1 ? 'built' : `at level ${l}`}
                      {builtTo(building) >= l ? ' (already)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
        ) : null}
        {kind === 'skill' ? (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-4">
              <div className="flex min-w-56 flex-1 flex-col gap-1.5">
                <label htmlFor={strandId} className="font-bold">
                  Area
                </label>
                <select
                  id={strandId}
                  value={strand}
                  onChange={(e) => {
                    setStrand(e.target.value);
                    setSkill('');
                  }}
                  className={inputClass}
                >
                  {strandIds.map((s) => (
                    <option key={s} value={s}>
                      {STRAND_TITLES[s as keyof typeof STRAND_TITLES] ?? s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex min-w-56 flex-[2] flex-col gap-1.5">
                <label htmlFor={skillId} className="font-bold">
                  Skill
                </label>
                <select
                  id={skillId}
                  value={chosenSkill}
                  onChange={(e) => setSkill(e.target.value)}
                  className={inputClass}
                  data-testid="milestone-skill"
                >
                  <option value="">Choose a skill</option>
                  {strandSkills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {facts.skillAtLeast?.(s.id, 'mastered') ? ' (already learned)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-base text-ink-soft">
              It opens when any one of your children has learned it. Marking a skill as learned
              yourself counts too.
            </p>
          </div>
        ) : null}
        {kind === 'count' ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={countId} className="font-bold">
              Skills learned by one child
            </label>
            <select
              id={countId}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className={`${inputClass} max-w-56`}
            >
              {counts.map((n) => (
                <option key={n} value={n}>
                  {n} skills
                </option>
              ))}
            </select>
            <p className="text-base text-ink-soft">
              It opens when one of your children alone has learned this many skills. It does not add
              your children together. The most any child has learned so far is{' '}
              {facts.maxMasteredCount ?? 0}.
            </p>
          </div>
        ) : null}
        {trigger && label ? (
          <p className="text-xl font-bold" data-testid="milestone-preview">
            {milestoneSentence({ label, trigger }, names)}
          </p>
        ) : null}
        {isTrue ? (
          <Notice>
            This has already happened, so the chest will open the next time the island is opened.
          </Notice>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Button
            disabled={!ready || busy}
            onClick={() =>
              trigger &&
              label &&
              onSet({
                milestoneId: editing?.milestoneId ?? newId(),
                label,
                trigger,
                isNew: editing === null,
              })
            }
            data-testid="milestone-set"
          >
            {editing ? 'Save the change' : 'Set the milestone'}
          </Button>
          {editing ? (
            <Button variant="secondary" onClick={() => onEdit(null)}>
              Cancel
            </Button>
          ) : null}
        </div>
        <div className="flex flex-col gap-3 border-t-2 border-sand-deep/50 pt-4">
          <h3 className="font-display text-xl font-bold">Milestones you have set</h3>
          {rows.length === 0 ? (
            <p className="text-lg">No milestones yet.</p>
          ) : (
            <ul
              className="flex flex-col divide-y-2 divide-sand-deep/50"
              data-testid="milestone-list"
            >
              {rows.map((m) => (
                <li
                  key={m.milestoneId}
                  className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3 first:pt-0 last:pb-0"
                  data-testid="milestone-row"
                  data-reached={String(m.reachedTs !== null)}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="font-bold break-words">{milestoneSentence(m, names)}</p>
                    <p className="text-base">
                      {m.reachedTs !== null
                        ? `Reached on ${day(m.reachedTs)}. Time for the treat!`
                        : 'Not reached yet'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {m.reachedTs === null ? (
                      <Button variant="secondary" disabled={busy} onClick={() => onEdit(m)}>
                        Change
                      </Button>
                    ) : null}
                    <Button variant="secondary" disabled={busy} onClick={() => onRemove(m)}>
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="text-base text-ink-soft">
            A reached milestone stays reached. Set a new one for the next treat.
          </p>
        </div>
      </div>
    </Panel>
  );
}

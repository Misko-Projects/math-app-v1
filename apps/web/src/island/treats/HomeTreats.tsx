// A grown-up's gift and treasure chest on the child's home (#25 slice 4; 05 §7), loaded on demand
// once the island holds a gift or a milestone. They stand in a column at the map's left edge under
// the Home button: things that wait, not timed cards. A gift never expires, never counts down and
// is never dropped; it waits until the child it is for taps it. A chest waits until its milestone
// is reached, then opens once for each child on this device (the home's moment queue, rank 2).

import type {
  ChildId,
  GuideId,
  IslandState,
  NarrationKey,
  UnlockRule,
} from '@number-island/shared';
import {
  type DecorId as ArtDecorId,
  DECOR_IDS,
  DecorSvg,
  GiftParcelArt,
  Guide,
  icons,
  ReplayButton,
  TreasureChestArt,
  useNarrationText,
  useReducedMotion,
  useSpeech,
  useUiPreferences,
} from '@number-island/ui';
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import type { HomeMoment } from '../homeMoments';
import {
  markMilestoneSeen,
  milestoneSeen,
  openGift,
  readWaitingGifts,
  sayOncePerVisit,
  settleMilestones,
  type WaitingGift,
} from './treats';

const drawn = (id: string | null): id is ArtDecorId =>
  id !== null && (DECOR_IDS as readonly string[]).includes(id);

/** The words a child hears for when a chest opens: a fixed line, never "you", never a count. */
function whenLine(rule: UnlockRule): { key: NarrationKey; vars?: Record<string, string | number> } {
  if ('building' in rule) {
    return (rule.level ?? 1) > 1
      ? { key: 'ui.milestone.when-level', vars: { building: rule.building, n: rule.level ?? 1 } }
      : { key: 'ui.milestone.when-built', vars: { building: rule.building } };
  }
  if ('masteredCount' in rule) return { key: 'ui.milestone.when-count' };
  return { key: 'ui.milestone.when-skill' };
}

export interface HomeTreatsProps {
  childId: ChildId;
  guide: GuideId | undefined;
  sessionId: string;
  island: IslandState;
  /** The home is free for a card (no sheet, no build, no book, no first-run moment). */
  free: boolean;
  current: HomeMoment | null;
  addMoment: (m: HomeMoment) => void;
  closeMoment: () => void;
  /** Changes on opening the island, after each request and after each build: milestones settle. */
  settleKey: string;
}

export default function HomeTreats({
  childId,
  guide,
  sessionId,
  island,
  free,
  current,
  addMoment,
  closeMoment,
  settleKey,
}: HomeTreatsProps) {
  const { store, content } = useAppServices();
  const { audio } = useSpeech();
  const text = useNarrationText();
  const { textLabels } = useUiPreferences();
  const reduced = useReducedMotion();
  const [gifts, setGifts] = useState<WaitingGift[]>([]);
  const [written, setWritten] = useState(0);
  const pendingKey = island.giftsPending.join(',');

  // biome-ignore lint/correctness/useExhaustiveDependencies: re-read when the pending gifts change
  useEffect(() => {
    let alive = true;
    readWaitingGifts(store, childId).then(
      (g) => alive && setGifts(g),
      (e) => recordDiagnostic('gifts.read', e),
    );
    return () => {
      alive = false;
    };
  }, [store, childId, pendingKey, written]);

  // Milestones reached by what just happened (an opening, a request, a build).
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per settle key
  useEffect(() => {
    if (!Object.values(island.milestones).some((m) => m.reachedTs === null)) return;
    void import('@number-island/engine')
      .then((engine) => settleMilestones(engine, store, content.store.graph))
      .catch((e) => recordDiagnostic('milestones.settle', e));
  }, [settleKey]);

  // A reached milestone this child has not seen open here joins the queue once.
  const queued = useRef(new Set<string>());
  useEffect(() => {
    const seen = milestoneSeen(childId);
    for (const [id, m] of Object.entries(island.milestones)) {
      if (m.reachedTs === null || seen.has(id) || queued.current.has(id)) continue;
      queued.current.add(id);
      addMoment({ kind: 'milestone', milestoneId: id });
    }
  }, [island.milestones, childId, addMoment]);

  const gift = gifts[0] ?? null;
  const chests = Object.entries(island.milestones)
    .filter(([, m]) => m.reachedTs === null)
    .reverse();
  const chest = chests[0] ?? null;
  const chestId = chest?.[0] ?? null;

  // The guide says a waiting gift's line, and a chest's first line, once per visit when the home
  // is free and nothing else is being said; a busy voice is tried again a moment later.
  const [tick, setTick] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: tick retries a busy voice
  useEffect(() => {
    if (!free || !audio || (!gift && !chestId)) return;
    // The manager reports whether a line is being said (the shared interface does not promise it).
    if ((audio as { speaking?: boolean }).speaking === true) {
      const t = window.setTimeout(() => setTick((n) => n + 1), 1500);
      return () => window.clearTimeout(t);
    }
    if (gift && sayOncePerVisit(sessionId, 'gift')) void audio.say('ui.gift.here').catch(() => {});
    else if (chestId && sayOncePerVisit(sessionId, `chest:${chestId}`))
      void audio.say('ui.milestone.closed').catch(() => {});
  }, [free, audio, gift?.giftId, chestId, sessionId, tick]);

  // The closed chest's words, shown to a child who reads for a few seconds after a tap.
  const [chestWords, setChestWords] = useState<string | null>(null);
  useEffect(() => {
    if (!chestWords) return;
    const t = window.setTimeout(() => setChestWords(null), 6000);
    return () => window.clearTimeout(t);
  }, [chestWords]);
  const tapChest = () => {
    if (!chest) return;
    const [, m] = chest;
    const when = whenLine(m.trigger);
    const vars = when.vars?.building
      ? { ...when.vars, building: text(`game.building.${when.vars.building}` as NarrationKey) }
      : when.vars;
    if (textLabels)
      setChestWords(`${text('ui.milestone.closed')} ${text(when.key, vars)} ${m.label}`);
    if (!audio) return;
    audio.stop();
    void (async () => {
      await audio.say('ui.milestone.closed');
      await audio.say(when.key, vars);
      await audio.sayText(m.label);
    })().catch(() => {});
  };

  const current_ = current;
  const showingGift = current_?.kind === 'gift' && free;
  const showingChest = current_?.kind === 'milestone' && free;
  const cardGift = showingGift ? gifts.find((g) => g.giftId === current_.giftId) : undefined;
  const cardChest = showingChest ? island.milestones[current_.milestoneId] : undefined;

  return (
    <>
      {gift || chest ? (
        <div
          className="pointer-events-none absolute left-[max(1rem,env(safe-area-inset-left))] z-10 flex flex-col items-start gap-3 *:pointer-events-auto"
          style={{
            top: 'calc(max(1rem, env(safe-area-inset-top)) + clamp(96px, 16vh, 128px) + 16px)',
          }}
          data-room="left"
          data-testid="home-treats"
        >
          {gift ? (
            <TreatButton
              label={text('ui.gift.here')}
              disabled={!free}
              onPress={() => addMoment({ kind: 'gift', giftId: gift.giftId })}
              nudge={!reduced}
              testId="gift-parcel"
              data={{ 'data-gift': gift.giftId, 'data-count': String(gifts.length) }}
            >
              <GiftParcelArt size={80} />
            </TreatButton>
          ) : null}
          {chest ? (
            <span className="relative flex items-start gap-2">
              <TreatButton
                label={text('ui.milestone.closed')}
                disabled={!free}
                onPress={tapChest}
                nudge={false}
                testId="milestone-chest"
                data={{ 'data-milestone': chest[0], 'data-count': String(chests.length) }}
              >
                <TreasureChestArt size={80} />
                {chests.length > 1 ? (
                  <span
                    className="absolute -top-1 -right-1 flex size-8 items-center justify-center rounded-full bg-paper font-display text-lg font-bold text-ink ring-2 ring-sand-deep"
                    aria-hidden
                  >
                    {chests.length}
                  </span>
                ) : null}
              </TreatButton>
              {chestWords ? (
                <span
                  className="max-w-[16rem] rounded-card bg-cloud px-4 py-2 font-display text-lg font-bold text-ink shadow-soft ring-2 ring-sand-deep"
                  data-testid="milestone-words"
                >
                  {chestWords}
                </span>
              ) : null}
            </span>
          ) : null}
        </div>
      ) : null}
      {cardGift ? (
        <GiftCard
          key={cardGift.giftId}
          gift={cardGift}
          childId={childId}
          guide={guide}
          onOpened={() => setWritten((n) => n + 1)}
          onClose={closeMoment}
        />
      ) : showingGift ? (
        <Closer onClose={closeMoment} />
      ) : null}
      {showingChest && cardChest ? (
        <ChestCard
          key={current_.milestoneId}
          label={cardChest.label}
          guide={guide}
          onShown={() => markMilestoneSeen(childId, current_.milestoneId)}
          onClose={closeMoment}
        />
      ) : showingChest ? (
        <Closer onClose={closeMoment} />
      ) : null}
    </>
  );
}

/** A moment whose subject is gone (opened on another tablet, removed): it simply ends. */
function Closer({ onClose }: { onClose: () => void }) {
  useEffect(() => onClose(), [onClose]);
  return null;
}

function TreatButton({
  label,
  disabled,
  onPress,
  nudge,
  testId,
  data,
  children,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  nudge: boolean;
  testId: string;
  data: Record<`data-${string}`, string>;
  children: ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  // Now and then a small wiggle, so a child who does not read notices it (never with reduced motion).
  useEffect(() => {
    if (!nudge) return;
    const t = window.setInterval(() => {
      ref.current?.animate?.(
        [
          { transform: 'rotate(0deg)' },
          { transform: 'rotate(-7deg)' },
          { transform: 'rotate(6deg)' },
          { transform: 'rotate(-3deg)' },
          { transform: 'rotate(0deg)' },
        ],
        { duration: 700, easing: 'ease-in-out' },
      );
    }, 6000);
    return () => window.clearInterval(t);
  }, [nudge]);
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onPress}
      data-testid={testId}
      {...data}
      className="relative flex size-[92px] items-center justify-center rounded-card bg-paper/85 shadow-soft ring-4 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink active:brightness-95 disabled:opacity-100"
    >
      {children}
    </button>
  );
}

/** The frame of the gift and chest cards: modal over the home, focus kept, Escape closes. */
function TreatDialog({
  label,
  testId,
  onClose,
  children,
  data,
}: {
  label: string;
  testId: string;
  onClose: () => void;
  children: ReactNode;
  data?: Record<`data-${string}`, string>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const text = useNarrationText();
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal?.();
    return () => d?.close?.();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-center justify-center bg-ink/15 p-0 backdrop:bg-transparent open:flex"
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      data-testid={testId}
      {...data}
    >
      <div
        className={`relative flex max-w-[min(56rem,calc(100vw-2rem))] items-end gap-5 rounded-[28px] bg-paper p-6 pr-20 shadow-soft ring-4 ring-sand-deep ${reduced ? '' : 'motion-entrance'}`}
        style={{ animation: reduced ? undefined : 'var(--animate-rise)' }}
      >
        {children}
        <button
          type="button"
          // biome-ignore lint/a11y/noAutofocus: closing is the one thing to do while the card shows
          autoFocus
          aria-label={text('ui.btn.close')}
          onClick={onClose}
          data-testid={`${testId}-close`}
          className="absolute top-3 right-3 flex size-16 items-center justify-center rounded-full bg-cloud ring-4 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink active:brightness-95"
        >
          <icons.CloseIcon className="size-9" />
        </button>
      </div>
    </dialog>
  );
}

const UNWRAP_MS = 700;

/**
 * Opening a gift: the parcel unwraps, the piece shows large, and only then is `gift.opened`
 * written (guarded, once): the piece is the child's from that moment, so a reload after it never
 * loses the gift, and a reload before it leaves the parcel waiting. Then the grown-up's message
 * is said once with the device voice (`sayText`), or a short line when there is none, and where
 * the piece went. The message replays from its bubble until the card is closed.
 */
function GiftCard({
  gift,
  childId,
  guide,
  onOpened,
  onClose,
}: {
  gift: WaitingGift;
  childId: ChildId;
  guide: GuideId | undefined;
  onOpened: () => void;
  onClose: () => void;
}) {
  const { store } = useAppServices();
  const { audio } = useSpeech();
  const text = useNarrationText();
  const { textLabels } = useUiPreferences();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const closed = useRef(false);
  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    audio?.stop();
    onClose();
  }, [audio, onClose]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: once per card
  useEffect(() => {
    const t = window.setTimeout(
      () => {
        setOpen(true);
        void openGift(store, childId, gift.giftId)
          .then(async () => {
            onOpened();
            if (!audio || closed.current) return;
            if (gift.message) await audio.sayText(gift.message);
            else await audio.say('ui.gift.from-home');
            if (gift.decorId && !closed.current) await audio.say('ui.gift.placed');
          })
          .catch((e) => recordDiagnostic('gifts.open', e));
      },
      reduced ? 0 : UNWRAP_MS,
    );
    return () => window.clearTimeout(t);
  }, []);

  return (
    <TreatDialog
      label={text('ui.gift.from-home')}
      testId="gift-card"
      onClose={close}
      data={{ 'data-open': String(open), 'data-gift': gift.giftId }}
    >
      <span className="flex-none self-end">
        <Guide guide={guide} mood={open ? 'cheer' : 'talk'} height={150} />
      </span>
      <span className="relative flex flex-none flex-col items-center">
        {open && drawn(gift.decorId) ? (
          <span
            className={reduced ? '' : 'motion-entrance'}
            data-testid="gift-piece"
            style={{ animation: reduced ? undefined : 'var(--animate-rise)' }}
          >
            <DecorSvg id={gift.decorId} size={170} aria-hidden />
          </span>
        ) : null}
        <span
          className={open ? '' : reduced ? '' : 'motion-loop'}
          style={open || reduced ? undefined : { animation: 'var(--animate-pulse-soft)' }}
        >
          <GiftParcelArt open={open} size={open && gift.decorId ? 120 : 180} />
        </span>
      </span>
      {open && gift.message ? (
        <span className="flex max-w-[20rem] flex-col items-start gap-2 self-center">
          {textLabels ? (
            <button
              type="button"
              onClick={() => {
                audio?.stop();
                void audio?.sayText(gift.message ?? '').catch(() => {});
              }}
              className="rounded-card bg-cloud px-4 py-3 text-left font-display text-xl font-bold break-words text-ink ring-2 ring-sand-deep focus-visible:outline-4 focus-visible:outline-ink"
              data-testid="gift-message-text"
            >
              {gift.message}
            </button>
          ) : null}
          <ReplayButton
            onPress={() => {
              audio?.stop();
              void audio?.sayText(gift.message ?? '').catch(() => {});
            }}
          />
        </span>
      ) : null}
    </TreatDialog>
  );
}

/** A chest opening: its lid lifts, the guide says it is open, then the grown-up's words. */
function ChestCard({
  label,
  guide,
  onShown,
  onClose,
}: {
  label: string;
  guide: GuideId | undefined;
  onShown: () => void;
  onClose: () => void;
}) {
  const { audio } = useSpeech();
  const text = useNarrationText();
  const { textLabels } = useUiPreferences();
  const closed = useRef(false);
  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    audio?.stop();
    onClose();
  }, [audio, onClose]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per card
  useEffect(() => {
    onShown();
    let t = 0;
    void (async () => {
      if (audio) {
        await audio.say('ui.milestone.open');
        if (!closed.current) await audio.sayText(label);
        if (!closed.current) await audio.say('ui.milestone.ask');
      }
    })()
      .catch(() => {})
      .finally(() => {
        if (!closed.current) t = window.setTimeout(close, 4000);
      });
    return () => window.clearTimeout(t);
  }, []);
  return (
    <TreatDialog
      label={`${text('ui.milestone.open')} ${label}`}
      testId="milestone-card"
      onClose={close}
    >
      <span className="flex-none self-end">
        <Guide guide={guide} mood="cheer" height={150} />
      </span>
      <TreasureChestArt open size={200} />
      {textLabels ? (
        <span
          className="max-w-[18rem] self-center rounded-card bg-cloud px-4 py-3 font-display text-xl font-bold break-words text-ink ring-2 ring-sand-deep"
          data-testid="milestone-card-words"
        >
          {label}
        </span>
      ) : null}
    </TreatDialog>
  );
}

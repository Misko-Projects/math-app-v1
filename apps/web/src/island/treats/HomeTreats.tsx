// A grown-up's gift and treasure chest on the child's home (#25 slice 4; 05 §7), loaded on demand
// once the island holds a gift or a milestone. They stand in a row under the Home button (the hub
// gives the row a room of its own): things that wait, not timed cards. A gift never expires, never
// counts down and is never dropped; it waits until the child it is for taps it. One chest stands
// for every milestone still waiting; each milestone, once reached, opens with its own card, once
// for each child on this device (the home's moment queue, rank 2).
//
// Words: what the guide says over a grown-up's words is shown as words in every mode, as the
// guide's own line is (a kindergartner who reads, a grown-up reading over a shoulder, a muted
// tablet). Captions under the two buttons follow the other buttons: text mode only.

import type { ChildId, GuideId, IslandState, NarrationKey } from '@number-island/shared';
import {
  type DecorId as ArtDecorId,
  DECOR_IDS,
  DecorSvg,
  Guide,
  icons,
  ReplayButton,
  SpeechBubble,
  useNarrationText,
  useReducedMotion,
  useSpeech,
  useUiPreferences,
} from '@number-island/ui';
import { GiftParcelArt, TreasureChestArt } from '@number-island/ui/treats-art';
import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { useSyncState } from '@/app/hooks';
import type { HomeMoment } from '../homeMoments';
import { inTurn, type Turn } from '../inTurn';
import {
  type ChestLine,
  chestLines,
  markMilestoneSeen,
  milestoneSeen,
  openGift,
  readWaitingGifts,
  sayOncePerVisit,
  settleMilestones,
  type WaitingGift,
  waitingMilestones,
} from './treats';

const drawn = (id: string | null): id is ArtDecorId =>
  id !== null && (DECOR_IDS as readonly string[]).includes(id);

/**
 * How long words stay on screen for reading, from when they appear: 8 s, or 400 ms a word if that
 * is longer, at most 20 s. A voice that ends sooner (or a tablet with none) never cuts them short.
 */
export const readingMs = (words: string) =>
  Math.min(20_000, Math.max(8_000, words.split(/\s+/).filter(Boolean).length * 400));

const focusOn = (testId: string) =>
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)?.focus(),
  );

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
  /** The Decorate button's own check (`Decorate.canOpen`): whether it would open now. */
  canDecorate: () => boolean;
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
  canDecorate,
}: HomeTreatsProps) {
  const { store, content } = useAppServices();
  const { audio } = useSpeech();
  const text = useNarrationText();
  const { textLabels } = useUiPreferences();
  const reduced = useReducedMotion();
  // null until the log is first read: the guide waits for it, so a waiting gift is named first.
  const [gifts, setGifts] = useState<WaitingGift[] | null>(null);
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

  // Milestones reached by what just happened: an opening, a request or a build here (settleKey),
  // or what sync brought (a milestone set, a building, a sibling's learning on another tablet).
  // Each applied page moves the cursor (a run cut short never sets lastSyncAt).
  const sync = useSyncState();
  const syncedAt = `${sync?.cursor ?? ''}|${sync?.lastSyncAt ?? ''}`;
  const factsKey = [
    ...Object.values(island.buildings).map((b) => `${b.buildingId}:${b.level}`),
    ...Object.entries(island.milestones)
      .filter(([, m]) => m.reachedTs === null)
      .map(([id]) => id),
  ]
    .sort()
    .join(',');
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per settle key, facts or sync
  useEffect(() => {
    if (!Object.values(island.milestones).some((m) => m.reachedTs === null)) return;
    void import('@number-island/engine')
      .then((engine) => settleMilestones(engine, store, content.store.graph))
      .catch((e) => recordDiagnostic('milestones.settle', e));
  }, [settleKey, factsKey, syncedAt]);

  // Each reached milestone this child has not seen open here joins the queue once (two reached
  // together: two cards, one after the other).
  const queued = useRef(new Set<string>());
  useEffect(() => {
    const seen = milestoneSeen(childId);
    for (const [id, m] of Object.entries(island.milestones)) {
      if (m.reachedTs === null || seen.has(id) || queued.current.has(id)) continue;
      queued.current.add(id);
      addMoment({ kind: 'milestone', milestoneId: id });
    }
  }, [island.milestones, childId, addMoment]);

  const gift = gifts?.[0] ?? null;
  const tapped = useRef(new Set<string>());
  const waiting = waitingMilestones(island);
  const chestKey = waiting.map((m) => m.id).join(',');

  // The guide says a waiting gift's line, and the chest's first line, once per visit when the home
  // is free and nothing else is being said; a busy voice is tried again a moment later. The home
  // left before its turn came, it is not said over the next screen.
  const treatLine = useRef<Turn | null>(null);
  useEffect(() => () => treatLine.current?.drop(), []);
  const [tick, setTick] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: tick retries a busy voice
  useEffect(() => {
    // Not while a card shows (a gift's message or a chest's words are being said then).
    if (!free || current !== null || !audio || gifts === null || (!gift && chestKey === '')) return;
    // The manager reports whether a line is being said (the shared interface does not promise it).
    if ((audio as { speaking?: boolean }).speaking === true) {
      const t = window.setTimeout(() => setTick((n) => n + 1), 1500);
      return () => window.clearTimeout(t);
    }
    // In its turn (inTurn.ts): a card's line that came meanwhile waits for it, and it for that.
    const key =
      gift && sayOncePerVisit(sessionId, 'gift')
        ? 'ui.gift.here'
        : chestKey !== '' && sayOncePerVisit(sessionId, `chest:${chestKey}`)
          ? 'ui.milestone.closed'
          : null;
    if (key) treatLine.current = inTurn(audio, () => audio.say(key));
  }, [free, current, audio, gift?.giftId, chestKey, sessionId, tick]);

  // A line's words: a key with its building named, or the grown-up's own words.
  const lineWords = (l: ChestLine) =>
    'text' in l
      ? l.text
      : text(l.key, {
          ...l.vars,
          ...(l.building ? { building: text(`game.building.${l.building}` as NarrationKey) } : {}),
        });
  const [chestWords, setChestWords] = useState<string | null>(null);
  // The words' widest, in px: 20rem, or less where the column stands beside them (portrait, #236),
  // so they wrap 12 px clear of the Storehouse instead of running under it. Measured when they show
  // and again whenever the screen changes size while they do (a tablet turned to portrait).
  const words = useRef<HTMLSpanElement>(null);
  const [wordsRoom, setWordsRoom] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!chestWords) return;
    const measure = () => {
      const el = words.current;
      const column = el
        ?.closest('[data-testid="child-home"]')
        ?.querySelector('[data-testid="home-column"]');
      const at = column?.getBoundingClientRect();
      // Not laid out (jsdom): the class's 20rem.
      if (!el || !at || at.width === 0) return;
      const room = at.left - 12 - el.getBoundingClientRect().left;
      setWordsRoom(room < 320 ? room : null);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [chestWords]);
  // Which tap's words are showing: a later tap, or a tap anywhere, ends the earlier lines.
  const chestTap = useRef(0);
  const chestTimer = useRef(0);
  // The tap whose lines the voice is still saying (0: none). Only those lines are the chest's to
  // stop: once they are said, the voice may be saying something else (a chest card that opened).
  const chestSpeaking = useRef(0);
  useEffect(() => () => window.clearTimeout(chestTimer.current), []);
  useEffect(() => {
    if (!chestWords) return;
    // Any tap anywhere ends the words at once. The listener only watches (capture, passive),
    // so the tap still reaches what it was aimed at.
    const end = () => {
      if (chestSpeaking.current !== 0 && chestSpeaking.current === chestTap.current) audio?.stop();
      chestSpeaking.current = 0;
      chestTap.current += 1;
      window.clearTimeout(chestTimer.current);
      setChestWords(null);
    };
    window.addEventListener('pointerdown', end, { capture: true, passive: true });
    return () => window.removeEventListener('pointerdown', end, { capture: true });
  }, [chestWords, audio]);
  const tapChest = () => {
    const tap = ++chestTap.current;
    const lines = chestLines(waiting);
    // Each line ends as a sentence on screen (a grown-up's words may have no full stop).
    const shown = lines
      .map(lineWords)
      .map((w) => (/[.!?]$/.test(w.trim()) ? w.trim() : `${w.trim()}.`))
      .join(' ');
    setChestWords(shown);
    // The words stay long enough to read, and until the voice has said them if that is later
    // (a muted tablet's line ends at once): whichever comes last hides them.
    let voiceDone = !audio;
    let readDone = false;
    const hide = () => {
      if (chestTap.current === tap && voiceDone && readDone) setChestWords(null);
    };
    window.clearTimeout(chestTimer.current);
    chestTimer.current = window.setTimeout(() => {
      readDone = true;
      hide();
    }, readingMs(shown));
    if (!audio) return;
    audio.stop();
    chestSpeaking.current = tap;
    void (async () => {
      for (const l of lines) {
        if (chestTap.current !== tap) return;
        if ('text' in l) await audio.sayText(l.text);
        else
          await audio.say(
            l.key,
            l.building
              ? { ...l.vars, building: text(`game.building.${l.building}` as NarrationKey) }
              : l.vars,
          );
      }
    })()
      .catch(() => {})
      .finally(() => {
        if (chestSpeaking.current === tap) chestSpeaking.current = 0;
        voiceDone = true;
        hide();
      });
  };

  const showingGift = current?.kind === 'gift' && free;
  const showingChest = current?.kind === 'milestone' && free;
  // The card keeps the gift it opened: once `gift.opened` is written it is no longer waiting.
  const known = useRef(new Map<string, WaitingGift>());
  for (const g of gifts ?? []) known.current.set(g.giftId, g);
  const cardGift = current?.kind === 'gift' ? known.current.get(current.giftId) : undefined;
  const cardChest =
    current?.kind === 'milestone' ? island.milestones[current.milestoneId] : undefined;

  return (
    <>
      {gift ? (
        <TreatButton
          label={text('ui.gift.here')}
          caption={textLabels ? text('ui.gift.caption') : null}
          disabled={!free}
          onPress={() => {
            // A double tap opens the card once: each gift joins the queue once on this home.
            if (tapped.current.has(gift.giftId)) return;
            tapped.current.add(gift.giftId);
            addMoment({ kind: 'gift', giftId: gift.giftId });
          }}
          nudge={!reduced}
          compact={textLabels}
          testId="gift-parcel"
          data={{ 'data-gift': gift.giftId, 'data-count': String(gifts?.length ?? 0) }}
        >
          <GiftParcelArt size={textLabels ? 54 : 80} />
        </TreatButton>
      ) : null}
      {waiting.length > 0 ? (
        <span className="relative flex items-start gap-3">
          <TreatButton
            label={text('ui.milestone.closed')}
            caption={textLabels ? text('ui.milestone.caption') : null}
            disabled={!free}
            onPress={tapChest}
            nudge={false}
            compact={textLabels}
            testId="milestone-chest"
            data={{ 'data-milestones': chestKey, 'data-count': String(waiting.length) }}
          >
            <TreasureChestArt size={textLabels ? 54 : 80} />
            {waiting.length > 1 ? (
              <span
                className="absolute -top-1 -right-1 flex size-8 items-center justify-center rounded-full bg-paper font-display text-lg font-bold text-ink ring-2 ring-sand-deep"
                aria-hidden
              >
                {waiting.length}
              </span>
            ) : null}
          </TreatButton>
          {chestWords ? (
            // Beside the chest, over the map: it takes no room of its own (the land does not move).
            <span
              ref={words}
              className="ni-chest-words absolute top-0 left-full z-10 ml-3 w-max max-w-[20rem]"
              style={
                {
                  '--chest-mid': textLabels ? '32px' : '46px',
                  ...(wordsRoom === null ? {} : { maxWidth: wordsRoom }),
                } as CSSProperties
              }
              data-testid="milestone-words"
              aria-live="polite"
            >
              <SpeechBubble words={chestWords} tail="left" />
            </span>
          ) : null}
        </span>
      ) : null}
      {showingGift && cardGift ? (
        <GiftCard
          key={cardGift.giftId}
          gift={cardGift}
          childId={childId}
          guide={guide}
          canDecorate={canDecorate}
          onOpened={() => setWritten((n) => n + 1)}
          onFailed={() => tapped.current.delete(cardGift.giftId)}
          onClose={() => {
            closeMoment();
            focusOn('decor-open');
          }}
        />
      ) : showingGift ? (
        <Closer onClose={closeMoment} />
      ) : null}
      {showingChest && cardChest ? (
        <ChestCard
          key={current.milestoneId}
          label={cardChest.label}
          guide={guide}
          onShown={() => markMilestoneSeen(childId, current.milestoneId)}
          onClose={() => {
            closeMoment();
            focusOn(waiting.length > 0 ? 'milestone-chest' : 'island-change-look');
          }}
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
  caption,
  disabled,
  onPress,
  nudge,
  compact,
  testId,
  data,
  children,
}: {
  label: string;
  /** Shown under the button in text mode, as under the home's other buttons. */
  caption: string | null;
  disabled: boolean;
  onPress: () => void;
  nudge: boolean;
  /** Grade 2's captioned row: 64 px tiles (the kit's minimum target), so the row costs the map little. */
  compact: boolean;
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
    // Grade 2: the caption on one line beside its tile, so the row is only a tile tall (the map
    // gives up no more than 15% of its width to it at 960 × 600), 8 px clear of the tile's ring.
    <span className={compact ? 'flex items-center gap-3' : 'ni-iconbtn-wrap'}>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onPress}
        data-testid={testId}
        {...data}
        className={`relative flex ${compact ? 'size-[64px]' : 'size-[92px]'} items-center justify-center rounded-card bg-paper/85 shadow-soft ring-4 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink active:brightness-95 disabled:opacity-100`}
      >
        {children}
      </button>
      {caption ? (
        <span
          className={compact ? 'ni-caption max-w-none whitespace-nowrap text-left' : 'ni-caption'}
          aria-hidden
        >
          {caption}
        </span>
      ) : null}
    </span>
  );
}

/**
 * The frame of the gift and chest cards: modal over the home (the home behind is inert), closed by
 * its X, a tap outside the card or Escape, once `closable` (the gift card: once it is opened).
 */
function TreatDialog({
  label,
  testId,
  closable,
  onClose,
  children,
  data,
}: {
  label: string;
  testId: string;
  closable: boolean;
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
  const outside = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget && closable) onClose();
  };
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape and the X are the keyboard's ways out
    <dialog
      ref={dialog}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-center justify-center bg-ink/15 p-0 backdrop:bg-transparent open:flex"
      aria-label={label}
      onClick={outside}
      onCancel={(e) => {
        e.preventDefault();
        if (closable) onClose();
      }}
      data-testid={testId}
      data-closable={String(closable)}
      {...data}
    >
      <div
        className={`relative flex max-w-[min(56rem,calc(100vw-2rem))] items-center justify-center gap-5 rounded-[28px] bg-paper px-[calc(var(--target-min)+24px)] py-6 shadow-soft ring-4 ring-sand-deep ${reduced ? '' : 'motion-entrance'}`}
        style={{ animation: reduced ? undefined : 'var(--animate-rise)' }}
      >
        {children}
        <button
          type="button"
          // biome-ignore lint/a11y/noAutofocus: closing is the one thing to do while the card shows
          autoFocus
          aria-label={text('ui.btn.close')}
          onClick={() => closable && onClose()}
          aria-disabled={!closable}
          data-testid={`${testId}-close`}
          className="absolute top-3 right-3 flex size-[var(--target-min)] items-center justify-center rounded-full bg-cloud ring-4 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink active:brightness-95"
        >
          <icons.CloseIcon className="size-9" />
        </button>
      </div>
    </dialog>
  );
}

const UNWRAP_MS = 700;

/**
 * Opening a gift. `gift.opened` is written first, as the card appears (guarded, once): the card
 * cannot be closed until it is, so a close during the unwrapping never leaves the parcel waiting,
 * and a reload after it never loses the gift or doubles the piece. The parcel unwraps, the piece
 * shows large, then the grown-up's message is said once with the device voice (`sayText`), or a
 * short line when there is none, then where the piece went. The message shows as words and
 * replays from them until the card is closed.
 */
function GiftCard({
  gift,
  childId,
  guide,
  canDecorate,
  onOpened,
  onFailed,
  onClose,
}: {
  gift: WaitingGift;
  childId: ChildId;
  guide: GuideId | undefined;
  canDecorate: () => boolean;
  onOpened: () => void;
  /** The write failed: the parcel stays, and a tap tries again. */
  onFailed: () => void;
  onClose: () => void;
}) {
  const { store } = useAppServices();
  const { audio } = useSpeech();
  const text = useNarrationText();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const closed = useRef(false);
  const replayed = useRef(false);
  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    audio?.stop();
    onClose();
  }, [audio, onClose]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: once per card
  useEffect(() => {
    const write = openGift(store, childId, gift.giftId).then(
      () => {
        setSaved(true);
        onOpened();
      },
      (e) => {
        recordDiagnostic('gifts.open', e);
        onFailed();
        // The write failed: the parcel waits for another try, and the card can still be closed.
        setSaved(true);
        throw e;
      },
    );
    // The unwrapping ends with the card: a card already gone (or a test's screen torn down) never
    // opens later (#236).
    let unwrapping = 0;
    const unwrap = new Promise<void>((resolve) => {
      unwrapping = window.setTimeout(resolve, reduced ? 0 : UNWRAP_MS);
    });
    void unwrap.then(() => setOpen(true));
    // Said once it has opened, in its turn (inTurn.ts): a line already being said (the guide's)
    // ends first instead of being cut by the unwrapping. Gone before its turn, it says nothing.
    let turn: Turn | null = null;
    void Promise.all([write, unwrap])
      .then(() => {
        if (!audio || closed.current) return;
        turn = inTurn(audio, async () => {
          if (closed.current) return;
          // Replayed while it waited: the message was just said, only what follows it is left.
          if (gift.message) {
            if (!replayed.current) await audio.sayText(gift.message);
          } else await audio.say('ui.gift.from-home');
          // Where the decoration is, and whether the flower opens now: the Decorate button's own
          // check, read as the line is said (the session's time may have run out meanwhile).
          if (gift.decorId && !closed.current)
            await audio.say(canDecorate() ? 'ui.gift.placed' : 'ui.gift.placed-later');
        });
      })
      .catch(() => {});
    return () => {
      window.clearTimeout(unwrapping);
      turn?.drop();
    };
  }, []);

  const replay = () => {
    replayed.current = true;
    audio?.stop();
    void audio?.sayText(gift.message ?? '').catch(() => {});
  };
  return (
    <TreatDialog
      label={text('ui.gift.from-home')}
      testId="gift-card"
      closable={saved}
      onClose={close}
      data={{ 'data-open': String(open), 'data-saved': String(saved), 'data-gift': gift.giftId }}
    >
      <span className="flex-none">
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
          className={open || reduced ? '' : 'motion-loop'}
          style={open || reduced ? undefined : { animation: 'var(--animate-pulse-soft)' }}
        >
          <GiftParcelArt open={open} size={open && gift.decorId ? 120 : 180} />
        </span>
      </span>
      {open && gift.message ? (
        <span className="flex max-w-[20rem] flex-col items-center gap-2">
          <span data-testid="gift-message-text">
            <SpeechBubble words={gift.message} tail="left" onPress={replay} />
          </span>
          <ReplayButton onPress={replay} />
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
  const closed = useRef(false);
  const replayed = useRef(false);
  const timer = useRef(0);
  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    audio?.stop();
    onClose();
  }, [audio, onClose]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per card
  useEffect(() => {
    onShown();
    // Gone before it closed (its milestone removed meanwhile): its lines stop, and its timer can
    // never close the card that comes next.
    let alive = true;
    // A replay takes over: the card's own lines stop and it waits for the child to close it.
    const on = () => alive && !closed.current && !replayed.current;
    // It closes itself 4 s after the voice ends, but never before its words have had their reading
    // time (a muted tablet's lines end at once).
    const readUntil = Date.now() + readingMs(label);
    // It opened by itself: its lines take their turn (inTurn.ts), after whatever is being said.
    const turn = audio
      ? inTurn(audio, async () => {
          if (on()) await audio.say('ui.milestone.open');
          if (on()) await audio.sayText(label);
          if (on()) await audio.say('ui.milestone.ask');
        })
      : null;
    void (turn?.done ?? Promise.resolve()).finally(() => {
      if (on())
        timer.current = window.setTimeout(close, Math.max(0, readUntil - Date.now()) + 4000);
    });
    return () => {
      alive = false;
      turn?.drop();
      window.clearTimeout(timer.current);
      // Only its own lines (or the replay): a line ahead of its turn plays on.
      if (!closed.current && (turn?.speaking() || replayed.current)) audio?.stop();
    };
  }, []);
  // The treat again. A child who asked to hear it is listening: the card's own lines and its
  // closing timer end, and the X (or Escape, or a tap outside) closes it.
  const replay = () => {
    replayed.current = true;
    window.clearTimeout(timer.current);
    audio?.stop();
    void audio?.sayText(label).catch(() => {});
  };
  return (
    <TreatDialog
      label={`${text('ui.milestone.open')} ${label}`}
      testId="milestone-card"
      closable
      onClose={close}
    >
      <span className="flex-none">
        <Guide guide={guide} mood="cheer" height={150} />
      </span>
      <TreasureChestArt open size={200} />
      {/* As on the gift card: the words, and under them the button that says them again. */}
      <span className="flex max-w-[18rem] flex-col items-center gap-2">
        <span data-testid="milestone-card-words">
          <SpeechBubble words={label} tail="left" onPress={replay} />
        </span>
        <ReplayButton onPress={replay} />
      </span>
    </TreatDialog>
  );
}

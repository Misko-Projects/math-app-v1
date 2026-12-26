// The arrival moment (#25; 05 §5 Arrival): after the build, upgrade or road stone that brings a
// Pebbling, the newcomer is seen on the home and says its hello line once. Short and skippable: it
// goes after ARRIVAL_MS, one tap anywhere, or Escape / Enter (a modal dialog: the home behind it
// is inert, and the focus comes back to where it was). Two arrivals at once are one card. It never
// interrupts a request, a lesson, placing, construction, a sheet or the wind-down: a newcomer this
// tablet's own write brought waits until the island is free again (the write, the construction or
// the stone walk ends); one that came another way (a sibling's build by sync, a skill when the
// island opens) gets a card only if the home is free at that instant and no other card shows or
// waits, and otherwise only fills the book. When the card closes it tucks once toward the Book button (reduced motion: it simply goes).

import type { GameData, IslandState, ResidentId } from '@number-island/shared';
import { Pebbling, pebblingFromResident, useReducedMotion, useSpeech } from '@number-island/ui';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { afterRead, inTurn, type Turn } from './inTurn';

export const ARRIVAL_MS = 4000;
const TUCK_MS = 450;

/**
 * The newcomers to show: residents that appear in `island.residents` during this visit.
 * `broughtHere(id)` says whether this tablet's own build, upgrade or stone brought one; `writing`
 * is true while such a write is under way (who it brings is not known yet); `free` says whether
 * the home can show a card now.
 */
export function useArrivals(
  island: Pick<IslandState, 'residents'> | undefined,
  broughtHere: (id: string) => boolean,
  writing: boolean,
  free: boolean,
): {
  ids: ResidentId[] | null;
  /** A newcomer's card shows, or waits for the home to be free. */
  due: boolean;
  close: () => void;
} {
  const seen = useRef<Set<string> | null>(null);
  /** Newcomers seen during a write of this tablet's: decided when it ends. */
  const undecided = useRef<string[]>([]);
  const [pending, setPending] = useState<ResidentId[]>([]);
  const [ids, setIds] = useState<ResidentId[] | null>(null);
  const now = useRef({ broughtHere, writing, free, quiet: true });
  // `quiet`: no card shows and none waits. A newcomer from elsewhere never queues behind one.
  now.current = { broughtHere, writing, free, quiet: ids === null && pending.length === 0 };

  useEffect(() => {
    if (!island) return;
    const present = Object.keys(island.residents);
    if (seen.current === null) {
      // Whoever lives here when the island first opens is not news.
      seen.current = new Set(present);
      return;
    }
    const known = seen.current;
    const fresh = present.filter((id) => !known.has(id));
    if (fresh.length === 0) return;
    for (const id of fresh) known.add(id);
    if (now.current.writing) {
      undecided.current.push(...fresh);
      return;
    }
    // Brought here: shown when the home is free. From elsewhere: only if it is free right now and
    // no other card shows or waits (several arrivals written one by one are one card, not a row).
    const quiet = now.current.free && now.current.quiet;
    const keep = fresh.filter((id) => now.current.broughtHere(id) || quiet);
    if (keep.length > 0) {
      now.current.quiet = false;
      setPending((p) => [...p, ...(keep as ResidentId[])]);
    }
  }, [island]);

  useEffect(() => {
    if (writing || undecided.current.length === 0) return;
    // Seen while this tablet was writing: only the ones its write brought are news.
    const keep = undecided.current.filter((id) => now.current.broughtHere(id));
    undecided.current = [];
    if (keep.length > 0) setPending((p) => [...p, ...(keep as ResidentId[])]);
  }, [writing]);

  useEffect(() => {
    if (!free || writing || pending.length === 0 || ids !== null) return;
    setIds(pending);
    setPending([]);
  }, [free, writing, pending, ids]);

  return {
    ids,
    due: ids !== null || pending.length > 0,
    close: useCallback(() => setIds(null), []),
  };
}

export function ArrivalCard({
  gameData,
  ids,
  onClose,
  bookButton,
}: {
  gameData: Pick<GameData, 'residents'>;
  ids: readonly ResidentId[];
  onClose: () => void;
  /** Where the Book button is, for the card's one tuck toward it. */
  bookButton: () => HTMLElement | null;
}) {
  const { audio } = useSpeech();
  const reduced = useReducedMotion();
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLButtonElement>(null);
  const leaving = useRef(false);
  const residents = ids.flatMap((id) => gameData.residents.find((r) => r.id === id) ?? []);
  const first = residents[0];

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const to = bookButton()?.getBoundingClientRect();
    const el = card.current;
    const from = el?.getBoundingClientRect();
    if (reduced || !to || !from || !el?.animate) return onClose();
    const x = to.left + to.width / 2 - (from.left + from.width / 2);
    const y = to.top + to.height / 2 - (from.top + from.height / 2);
    // A script animation: it wins over the entrance's filled CSS animation.
    el.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${x}px, ${y}px) scale(0.2)`, opacity: 0.4 },
      ],
      { duration: TUCK_MS, easing: 'ease-in', fill: 'forwards' },
    );
    window.setTimeout(onClose, TUCK_MS);
  }, [bookButton, reduced, onClose]);

  // Modal while it shows: nothing behind it can be reached; closing returns the focus. Opened on
  // the next frame, not in the commit that mounts it: making the home inert restyles the whole
  // page, and stacked on the island's own commit that frame ran long (#34). The card is the same,
  // one frame later.
  useLayoutEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const open = () => {
      if (d.isConnected && !d.open) d.showModal?.();
    };
    const frame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(open) : null;
    if (frame === null) open();
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      d.close?.();
    };
  }, []);

  // Its hello, once (the first newcomer's when two came together), in its turn (inTurn.ts); it
  // goes by itself after ARRIVAL_MS once the hello is said (at most CARD_MAX_MS). Gone before its
  // turn came, it says nothing; gone at that cap, a hello that has begun is said to its end;
  // closed by the child (`hush`: now, not after the tuck) or with the home, it stops.
  const turn = useRef<Turn | null>(null);
  const hush = () => {
    if (leaving.current) return;
    turn.current?.drop();
    if (turn.current?.speaking()) audio?.stop();
  };
  const close = () => {
    hush();
    leave();
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per card
  useEffect(() => {
    const mine = first && audio ? inTurn(audio, () => audio.say(`res.${first.id}.hello`)) : null;
    turn.current = mine;
    const cancel = afterRead(mine, ARRIVAL_MS, leave);
    return () => {
      cancel();
      mine?.drop();
      if (!leaving.current && mine?.speaking()) audio?.stop();
    };
  }, []);

  if (!first) return null;
  const names = residents.map((r) => r.name).join(', ');
  return (
    // One tap anywhere closes it (the backdrop is the dialog itself); Escape too.
    // biome-ignore lint/a11y/useKeyWithClickEvents: the card inside is the keyboard's button
    <dialog
      ref={dialog}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-center justify-center bg-ink/15 p-0 backdrop:bg-transparent open:flex"
      aria-label={names}
      onClick={close}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      // The browser may close it without a cancel (Escape with no tap since): it is gone then.
      onClose={() => {
        // A stale close (an effect cleanup that ran before the dialog was opened again) is not one.
        if (leaving.current || dialog.current?.open) return;
        hush();
        leaving.current = true;
        onClose();
      }}
      data-testid="arrival"
      data-residents={ids.join(' ')}
    >
      <button
        ref={card}
        type="button"
        // biome-ignore lint/a11y/noAutofocus: the card is the one thing to do while it shows
        autoFocus
        aria-label={names}
        className={`flex items-end gap-2 rounded-[28px] bg-paper p-5 shadow-soft ring-4 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink ${reduced ? '' : 'motion-entrance'}`}
        style={{ animation: reduced ? undefined : 'var(--animate-rise)' }}
      >
        {residents.map((r) => (
          <Pebbling
            key={r.id}
            {...pebblingFromResident(r)}
            size={residents.length > 1 ? 150 : 200}
            pose="wave"
          />
        ))}
      </button>
    </dialog>
  );
}

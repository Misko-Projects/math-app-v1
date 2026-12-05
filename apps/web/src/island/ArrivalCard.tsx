// The arrival moment (#25; 05 §5 Arrival): after the build, upgrade or road stone that brings a
// Pebbling, the newcomer is seen on the home and says its hello line once. Short and skippable: it
// goes after ARRIVAL_MS or one tap anywhere; reduced motion shows it still. Two arrivals at once are
// one card. It never interrupts a request, a lesson, placing, a sheet or the wind-down: a newcomer
// this tablet built waits until the island is free again (the construction or the stone walk
// ends); one that came another way (a sibling's build by sync, a skill when the island opens)
// gets a card only if the home is free at that instant, and otherwise only fills the book. When
// the card closes it tucks once toward the Book button (reduced motion: it simply goes).

import type { GameData, IslandState, ResidentId } from '@number-island/shared';
import { Pebbling, pebblingFromResident, useReducedMotion, useSpeech } from '@number-island/ui';
import { useCallback, useEffect, useRef, useState } from 'react';

export const ARRIVAL_MS = 4000;
const TUCK_MS = 450;

/**
 * The newcomers to show: residents that appear in `island.residents` during this visit. `builtHere`
 * says whether this tablet's own build brought them; `free` whether the home can show a card now.
 */
export function useArrivals(
  island: Pick<IslandState, 'residents'> | undefined,
  builtHere: () => boolean,
  free: boolean,
): { ids: ResidentId[] | null; close: () => void } {
  const seen = useRef<Set<string> | null>(null);
  const [pending, setPending] = useState<ResidentId[]>([]);
  const [ids, setIds] = useState<ResidentId[] | null>(null);
  const freeNow = useRef(free);
  freeNow.current = free;

  useEffect(() => {
    if (!island) return;
    const now = Object.keys(island.residents);
    if (seen.current === null) {
      // Whoever lives here when the island first opens is not news.
      seen.current = new Set(now);
      return;
    }
    const known = seen.current;
    const fresh = now.filter((id) => !known.has(id));
    if (fresh.length === 0) return;
    for (const id of fresh) known.add(id);
    // Not built here and the home is busy: the book shows them, no moment.
    if (!builtHere() && !freeNow.current) return;
    setPending((p) => [...p, ...fresh]);
  }, [island, builtHere]);

  useEffect(() => {
    if (!free || pending.length === 0 || ids !== null) return;
    setIds(pending);
    setPending([]);
  }, [free, pending, ids]);

  return { ids, close: useCallback(() => setIds(null), []) };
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
  const card = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState<{ x: number; y: number } | null>(null);
  const residents = ids.flatMap((id) => gameData.residents.find((r) => r.id === id) ?? []);
  const first = residents[0];

  const leave = useCallback(() => {
    if (leaving) return;
    const to = bookButton()?.getBoundingClientRect();
    const from = card.current?.getBoundingClientRect();
    if (reduced || !to || !from) return onClose();
    setLeaving({
      x: to.left + to.width / 2 - (from.left + from.width / 2),
      y: to.top + to.height / 2 - (from.top + from.height / 2),
    });
    window.setTimeout(onClose, TUCK_MS);
  }, [leaving, bookButton, reduced, onClose]);

  // Its hello, once (the first newcomer's when two came together), then it goes by itself.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per card
  useEffect(() => {
    if (first) void audio?.say(`res.${first.id}.hello`).catch(() => {});
    const t = window.setTimeout(leave, ARRIVAL_MS);
    return () => window.clearTimeout(t);
  }, []);

  if (!first) return null;
  return (
    // One tap anywhere closes it.
    // biome-ignore lint/a11y/noStaticElementInteractions: the whole screen is the skip
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape and the timer close it too
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-ink/15"
      onClick={leave}
      data-testid="arrival"
      data-residents={ids.join(' ')}
    >
      <div
        ref={card}
        role="status"
        aria-label={residents.map((r) => r.name).join(', ')}
        className={`flex items-end gap-2 rounded-[28px] bg-paper p-5 shadow-soft ring-4 ring-sand-deep ${reduced ? '' : 'motion-entrance'}`}
        style={{
          animation: reduced ? undefined : 'var(--animate-rise)',
          transition: leaving
            ? `transform ${TUCK_MS}ms ease-in, opacity ${TUCK_MS}ms ease-in`
            : undefined,
          transform: leaving ? `translate(${leaving.x}px, ${leaving.y}px) scale(0.2)` : undefined,
          opacity: leaving ? 0.4 : 1,
        }}
      >
        {residents.map((r) => (
          <Pebbling
            key={r.id}
            {...pebblingFromResident(r)}
            size={residents.length > 1 ? 150 : 200}
            pose="wave"
          />
        ))}
      </div>
    </div>
  );
}

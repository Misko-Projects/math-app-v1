// The frame every home moment shares (#25; 05 §5, §7): a felt card over the home, modal while it
// shows (the home behind it is inert and the focus comes back), spoken once, and gone after
// MOMENT_MS, one tap anywhere, or Escape / Enter. When it closes it tucks once toward where its
// subject lives on the home (the Book, the jar, the buddy); with reduced motion it simply goes.

import type { AudioManager } from '@number-island/shared';
import { useReducedMotion, useSpeech } from '@number-island/ui';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { afterRead, inTurn, type Turn } from '../inTurn';

export const MOMENT_MS = 4000;
const TUCK_MS = 450;

export interface MomentDialogProps {
  /** The accessible name of the card (what it shows). */
  label: string;
  testId: string;
  /** Speaks the card's line once; the returned promise ends when it is said. */
  speak: (audio: AudioManager) => Promise<unknown>;
  onClose: () => void;
  /** Where the card tucks to as it goes (its subject on the home). */
  tuckTo?: () => HTMLElement | null;
  children: ReactNode;
  data?: Record<`data-${string}`, string>;
}

export function MomentDialog({
  label,
  testId,
  speak,
  onClose,
  tuckTo,
  children,
  data,
}: MomentDialogProps) {
  const { audio } = useSpeech();
  const reduced = useReducedMotion();
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLButtonElement>(null);
  const leaving = useRef(false);

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const to = tuckTo?.()?.getBoundingClientRect();
    const el = card.current;
    const from = el?.getBoundingClientRect();
    if (reduced || !to || !from || !el?.animate) return onClose();
    const x = to.left + to.width / 2 - (from.left + from.width / 2);
    const y = to.top + to.height / 2 - (from.top + from.height / 2);
    el.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${x}px, ${y}px) scale(0.2)`, opacity: 0.4 },
      ],
      { duration: TUCK_MS, easing: 'ease-in', fill: 'forwards' },
    );
    window.setTimeout(onClose, TUCK_MS);
  }, [tuckTo, reduced, onClose]);

  useLayoutEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal?.();
    return () => d?.close?.();
  }, []);

  // Its lines, once, in their turn (inTurn.ts). It goes by itself after MOMENT_MS once its lines
  // are said (at most CARD_MAX_MS); gone before its turn came, it says nothing; gone at that cap,
  // the lines it has begun are said to their end; closed by the child (a tap, Escape: `hush`) or
  // with the home, they stop.
  const turn = useRef<Turn | null>(null);
  // The child closes it: its lines end now, not after the tuck (and a waiting one never starts).
  const hush = () => {
    if (leaving.current) return;
    turn.current?.drop();
    if (turn.current?.speaking()) audio?.stop();
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per card
  useEffect(() => {
    const mine = audio ? inTurn(audio, () => speak(audio)) : null;
    turn.current = mine;
    const cancel = afterRead(mine, MOMENT_MS, leave);
    return () => {
      cancel();
      mine?.drop();
      if (!leaving.current && mine?.speaking()) audio?.stop();
    };
  }, []);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the card inside is the keyboard's button
    <dialog
      ref={dialog}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-center justify-center bg-ink/15 p-0 backdrop:bg-transparent open:flex"
      aria-label={label}
      onClick={() => {
        hush();
        leave();
      }}
      onCancel={(e) => {
        e.preventDefault();
        hush();
        leave();
      }}
      onClose={() => {
        if (leaving.current || dialog.current?.open) return;
        hush();
        leaving.current = true;
        onClose();
      }}
      data-testid={testId}
      {...data}
    >
      <button
        ref={card}
        type="button"
        // biome-ignore lint/a11y/noAutofocus: the card is the one thing to do while it shows
        autoFocus
        aria-label={label}
        className={`flex items-center justify-center gap-4 rounded-[28px] bg-paper p-5 shadow-soft ring-4 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink ${reduced ? '' : 'motion-entrance'}`}
        style={{ animation: reduced ? undefined : 'var(--animate-rise)' }}
      >
        {children}
      </button>
    </dialog>
  );
}

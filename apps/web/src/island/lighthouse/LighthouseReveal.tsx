// The Lighthouse's lamp lights as the family finishes building it (05 §6; #369), inside the
// construction step and no longer than it: a second of hammering, then dusk over the map, the lamp
// with its beams, and the children who made what it is built from. It is shown only where the
// Lighthouse was just built, goes with the step (Skip ends both), and leaves nothing behind: on the
// map the Lighthouse is lit at sunset, as before.

import type { AudioManager, NarrationKey } from '@number-island/shared';
import { BuildingArtView, SpeechBubble, useNarrationText } from '@number-island/ui';
import { useEffect, useRef, useState } from 'react';
import { buildClock, CONSTRUCTION_MS } from '../building/clock';
import { inTurn, type Turn } from '../inTurn';
import { ChildBadge, type FamilyMember } from '../shared/family';

const LINE = 'ui.project.lighthouse.up' as NarrationKey;
/** The hammer's time before the lamp lights. */
export const HAMMER_MS = 1000;
/** What is drawn of it, in the picture's own units: the tower and its beams. */
const LIT = { x: -106, y: -222, w: 212, h: 192 };
/** The beams fade into the dusk. */
const FADE = 'linear-gradient(90deg, transparent, #000 32%, #000 68%, transparent)';
/** Just before the step ends by itself: from here the line may finish, as every line does. */
const ENDING_MS = CONSTRUCTION_MS - 100;

export function LighthouseReveal({
  audio,
  level,
  makers,
}: {
  audio: AudioManager;
  /** Its level on the island now: an upgrade lights nothing new, so it keeps the hammer. */
  level: number | undefined;
  makers: readonly FamilyMember[];
}) {
  const t = useNarrationText();
  const [lit, setLit] = useState(false);
  const now = useRef(level);
  now.current = level;
  useEffect(() => {
    let turn: Turn | null = null;
    let ending = false;
    const timers = [
      buildClock.current.after(HAMMER_MS, () => {
        if (now.current !== 1) return;
        setLit(true);
        turn = inTurn(audio, () => audio.say(LINE));
      }),
      buildClock.current.after(ENDING_MS, () => {
        ending = true;
      }),
    ];
    return () => {
      for (const cancel of timers) cancel();
      // Skipped or left: the picture is gone, and its words with it.
      if (turn?.speaking() && !ending) audio.cancelSpeech?.();
      turn?.drop();
    };
  }, [audio]);
  if (!lit) return null;
  return (
    <div
      className="motion-entrance pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-sea-dark/80"
      style={{ animation: 'var(--animate-pop-in)' }}
      role="img"
      aria-label={[t(LINE), ...makers.map((m) => m.profile.name)].join(' ')}
      data-testid="lighthouse-reveal"
    >
      <div className="flex flex-col items-center gap-3">
        <BuildingArtView
          id="lighthouse"
          stage={1}
          size={240}
          crop={LIT}
          lighting="sunset"
          style={{ maskImage: FADE, WebkitMaskImage: FADE }}
        />
        {/* Its words: the guide's bubble still has the step's. */}
        <SpeechBubble words={t(LINE)} tail="none" />
        <span className="flex gap-3" data-part="makers" data-children={makers.length}>
          {makers.map((m) => (
            <ChildBadge key={m.profile.id} member={m} size={56} />
          ))}
        </span>
      </div>
    </div>
  );
}

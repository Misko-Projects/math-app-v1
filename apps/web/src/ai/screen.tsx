// The AI helper on a question screen (07 §7, 06 §6): the helper's drawing and its words, in the
// header next to the guide's bubble. It never covers the question, the answer controls or the
// hint button (they are in the stage below and at the header's right end), and it never takes
// the guide bubble's place: what that bubble holds (the question's words, or the hint's) stays
// readable. Its words are shown for every grade, the kindergartner's too.
//
// Loaded with the rest of `src/ai` only while the family's AI feedback is on.

import type { AiFeedbackLine, AudioManager, NarrationKey } from '@number-island/shared';
import { SpeechBubble, useNarrationText } from '@number-island/ui';
import { Glim } from '@number-island/ui/glim';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** The helper's introduction (07 §7), said before its first line to a child. */
export const HELPER_INTRO: readonly NarrationKey[] = ['ui.helper.hello', 'ui.helper.not-a-person'];

/**
 * The introduction is on show at least this long, then the line takes its place: a child who
 * cannot hear it (no voice, audio locked) can still read it.
 */
export const HELPER_INTRO_MIN_MS = 3500;

/** The words' sizes, largest first: 20, 18 and 16 px (`.ni-helper` in styles.css). */
export const HELPER_SIZES = ['l', 'm', 's'] as const;
export type HelperSize = (typeof HELPER_SIZES)[number];

/**
 * The helper's tallest, in px. It sits at the header's top (y 16 at 960×600), and the stage's
 * round cue starts at y 100 on a kindergartner's screen (108 from grade 1): 80 px keeps it 4 px
 * clear of the cue and leaves the header its height. The words take the largest size that fits;
 * the longest line the server lets through (`AI_TEXT_MAX_CHARS`) fits in 16 px.
 */
export const HELPER_MAX_HEIGHT_PX = 80;

/** The size to try after `size` when the words do not fit, or null at the smallest. */
export function smallerSize(size: HelperSize): HelperSize | null {
  return HELPER_SIZES[HELPER_SIZES.indexOf(size) + 1] ?? null;
}

type NarrationText = (key: NarrationKey, vars?: Record<string, string | number>) => string;

function tidy(text: string): string {
  const t = text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .trim();
  return t && !/[.!?]$/.test(t) ? `${t}.` : t;
}

/** The words the helper says and shows for a line (a lead-in phrase takes its number). */
export function helperWords(line: AiFeedbackLine, narrationText: NarrationText): string {
  if (line.mode === 'text') return tidy(line.text);
  return tidy(
    line.parts
      .map((p) => ('id' in p ? narrationText(p.id as NarrationKey) : String(p.number)))
      .join(' '),
  );
}

type HelperAudio = Pick<AudioManager, 'sayPhrases' | 'sayText'>;

/** The helper's lines are tagged, so dismissing it cancels them and nothing else. */
const HELPER = { helper: true } as const;

/** Says the helper's introduction in its voice. Resolves at once when nothing can speak. */
export async function sayIntro(audio: HelperAudio): Promise<void> {
  await audio
    .sayPhrases(
      HELPER_INTRO.map((id) => ({ id })),
      HELPER,
    )
    .catch(() => {});
}

/**
 * Says the line in the helper's voice: phrase mode from the phrase clips (`sayPhrases`), text
 * mode with the tablet's own voice (`sayText`). Both wait for the line in progress. Resolves when
 * it has been said, or at once when nothing can speak (no voice, audio locked).
 */
export async function sayLine(audio: HelperAudio, line: AiFeedbackLine): Promise<void> {
  const said =
    line.mode === 'phrases'
      ? audio.sayPhrases(line.parts, HELPER)
      : audio.sayText(line.text, HELPER);
  await said.catch(() => {});
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * The helper's turn: with `intro`, the introduction alone (said, and on show for at least
 * `HELPER_INTRO_MIN_MS`), then the line alone (`onLine` puts it on show) and said. Stops as soon as
 * the helper is gone (`alive` false): nothing more is shown or said.
 */
export async function playHelper(
  audio: HelperAudio,
  line: AiFeedbackLine,
  intro: boolean,
  hooks: { alive: () => boolean; onLine: () => void; wait?: (ms: number) => Promise<void> },
): Promise<void> {
  if (intro) {
    await Promise.all([sayIntro(audio), (hooks.wait ?? sleep)(HELPER_INTRO_MIN_MS)]);
    if (!hooks.alive()) return;
  }
  hooks.onLine();
  await sayLine(audio, line);
}

/**
 * The helper's turn on the play screen. What is on show (`showing`) and whether it talks
 * (`talking`) follow the turn. A helper that is gone (`alive` false: dismissed, or the screen
 * left any way) shows and says nothing more. The log is not written here: `HelperCard` records the
 * line once its words are committed to the screen.
 */
export async function runHelperTurn(
  audio: HelperAudio,
  helper: { line: AiFeedbackLine; intro: boolean },
  view: {
    alive: () => boolean;
    showing: (what: 'intro' | 'line') => void;
    talking: (on: boolean) => void;
    wait?: (ms: number) => Promise<void>;
  },
): Promise<void> {
  view.showing(helper.intro ? 'intro' : 'line');
  view.talking(true);
  await playHelper(audio, helper.line, helper.intro, {
    alive: view.alive,
    onLine: () => view.showing('line'),
    ...(view.wait ? { wait: view.wait } : {}),
  });
  if (view.alive()) view.talking(false);
}

export interface HelperCardProps {
  line: AiFeedbackLine;
  /** What is on show: the introduction (before a child's first line) or the line. */
  showing: 'intro' | 'line';
  /** Whether its words are being said now (the drawing talks). */
  talking: boolean;
  /** A tap on the helper says its line again. */
  onReplay: () => void;
  /**
   * The line's words are on screen (committed, never before): called once per line, with the
   * words shown. The log row and the event are written from here, so a helper dismissed or left
   * before its line shows records nothing.
   */
  onShown: (words: string) => void;
}

/** The helper and its words. */
export function HelperCard({ line, showing, talking, onReplay, onShown }: HelperCardProps) {
  const narrationText = useNarrationText();
  const shown =
    showing === 'intro'
      ? HELPER_INTRO.map((k) => narrationText(k)).join(' ')
      : helperWords(line, narrationText);
  // The largest size whose words fit (measured before the screen is painted).
  // New words start again from the largest size.
  const [fit, setFit] = useState<{ words: string; size: HelperSize }>({ words: shown, size: 'l' });
  const size = fit.words === shown ? fit.size : 'l';
  const card = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const height = card.current?.getBoundingClientRect().height ?? 0;
    const next = smallerSize(size);
    if (height > HELPER_MAX_HEIGHT_PX && next) setFit({ words: shown, size: next });
  }, [size, shown]);
  // Runs after the line's words are committed: once per line.
  const recorded = useRef<AiFeedbackLine | null>(null);
  const onShownNow = useRef(onShown);
  onShownNow.current = onShown;
  useEffect(() => {
    if (showing !== 'line' || recorded.current === line) return;
    recorded.current = line;
    onShownNow.current(shown);
  }, [showing, line, shown]);
  const [state, setState] = useState<'appear' | 'talk' | 'idle'>('appear');
  useEffect(() => {
    const t = setTimeout(() => setState('idle'), 600);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      ref={card}
      className="ni-helper flex min-w-0 flex-1 items-center gap-2 self-start"
      data-testid="ai-helper"
      data-mode={line.mode}
      data-size={size}
      data-showing={showing}
    >
      <span className="shrink-0" aria-hidden="true">
        <Glim
          size={size === 's' ? 44 : 56}
          state={state === 'appear' ? 'appear' : talking ? 'talk' : 'idle'}
        />
      </span>
      <SpeechBubble words={shown} tail="left" tone="sky" onPress={onReplay} className="min-w-0" />
    </div>
  );
}

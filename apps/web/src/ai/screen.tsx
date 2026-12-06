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
import { useEffect, useState } from 'react';

/** The helper's introduction (07 §7), said before its first line to a child. */
export const HELPER_INTRO: readonly NarrationKey[] = ['ui.helper.hello', 'ui.helper.not-a-person'];

/**
 * The words' size by length: the longest line the server accepts (28 words) fits the header at
 * 960×600 without making it taller (`.ni-helper` in styles.css).
 */
export function helperSize(words: string): 'l' | 'm' | 's' | 'xs' {
  if (words.length <= 60) return 'l';
  if (words.length <= 110) return 'm';
  return words.length <= 170 ? 's' : 'xs';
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

/**
 * Says the line in the helper's voice: phrase mode from the phrase clips (`sayPhrases`), text
 * mode with the tablet's own voice (`sayText`). Both wait for the line in progress. Resolves when
 * it has been said, or at once when nothing can speak (no voice, audio locked).
 */
export async function sayHelper(
  audio: Pick<AudioManager, 'sayPhrases' | 'sayText'>,
  line: AiFeedbackLine,
  intro: boolean,
): Promise<void> {
  const said: Promise<void>[] = [];
  if (intro) said.push(audio.sayPhrases(HELPER_INTRO.map((id) => ({ id }))));
  said.push(line.mode === 'phrases' ? audio.sayPhrases(line.parts) : audio.sayText(line.text));
  await Promise.all(said.map((p) => p.catch(() => {})));
}

export interface HelperCardProps {
  line: AiFeedbackLine;
  intro: boolean;
  /** Whether its words are being said now (the drawing talks). */
  talking: boolean;
  /** A tap on the helper says its line again. */
  onReplay: () => void;
}

/** The helper and its words. */
export function HelperCard({ line, intro, talking, onReplay }: HelperCardProps) {
  const narrationText = useNarrationText();
  const words = helperWords(line, narrationText);
  const introWords = intro ? HELPER_INTRO.map((k) => narrationText(k)).join(' ') : '';
  const shown = intro ? `${introWords} ${words}` : words;
  const size = helperSize(shown);
  const [state, setState] = useState<'appear' | 'talk' | 'idle'>('appear');
  useEffect(() => {
    const t = setTimeout(() => setState('idle'), 600);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      className="ni-helper flex min-w-0 flex-1 items-center gap-2"
      data-testid="ai-helper"
      data-mode={line.mode}
      data-size={size}
    >
      <span className="shrink-0" aria-hidden="true">
        <Glim
          size={size === 's' || size === 'xs' ? 44 : 56}
          state={state === 'appear' ? 'appear' : talking ? 'talk' : 'idle'}
        />
      </span>
      <SpeechBubble words={shown} tail="left" tone="sky" onPress={onReplay} className="min-w-0" />
    </div>
  );
}

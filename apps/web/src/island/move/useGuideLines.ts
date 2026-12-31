// The guide's words on the Move screens (#358, #359), and the one being said now: the picture it is
// about stands out with it.

import type { NarrationKey } from '@number-island/shared';
import { sayLines } from '@number-island/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';

/** `said` grows whenever `say` is to be said. */
export function useGuideLines(say: readonly NarrationKey[], said: number) {
  const { audio } = useAppServices();
  const [saying, setSaying] = useState<NarrationKey | null>(null);
  const turn = useRef(0);
  const now = useRef(say);
  now.current = say;
  const speak = useCallback(
    (lines: readonly NarrationKey[]) => {
      turn.current += 1;
      const mine = turn.current;
      const over = () => turn.current !== mine;
      audio.cancelSpeech();
      void sayLines(
        audio,
        lines.map((line) => ({ key: line })),
        {
          stopped: over,
          onLine: (i) => {
            if (!over()) setSaying(i === null ? null : (lines[i] ?? null));
          },
        },
      );
    },
    [audio],
  );
  useEffect(() => {
    if (said > 0) speak(now.current);
  }, [said, speak]);
  useEffect(
    () => () => {
      turn.current += 1;
    },
    [],
  );
  /** The screen is over: nothing more is said. */
  const hush = useCallback(() => {
    turn.current += 1;
    audio.cancelSpeech();
  }, [audio]);
  return { saying, speak, hush };
}

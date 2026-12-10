// The helper on a question screen (07 §7): the introduction alone first, then the line alone;
// nothing more once the helper is gone; and the words step down in size until they fit.

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AI_HELPER_NAME, type AiFeedbackLine, type NarrationKey } from '@number-island/shared';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HELPER_INTRO,
  HELPER_INTRO_MIN_MS,
  HELPER_MAX_HEIGHT_PX,
  HelperCard,
  helperWords,
  playHelper,
  runHelperTurn,
  smallerSize,
} from './screen';

afterEach(cleanup);

const LINE: AiFeedbackLine = { mode: 'text', text: 'Touch each one as you count.' };

function fakeAudio(fail = false) {
  const said: string[] = [];
  return {
    said,
    audio: {
      sayPhrases: vi.fn(async (parts: readonly { id?: string; number?: number }[]) => {
        said.push(parts.map((p) => p.id ?? String(p.number)).join(' '));
        if (fail) throw new Error('locked');
      }),
      sayText: vi.fn(async (text: string) => {
        said.push(text);
        if (fail) throw new Error('no voice');
      }),
    },
  };
}

describe('the helper’s turn', () => {
  it('with the introduction: says it, keeps it on show at least its time, then shows and says the line', async () => {
    const { audio, said } = fakeAudio();
    const steps: string[] = [];
    const waited: number[] = [];
    await playHelper(audio, LINE, true, {
      alive: () => true,
      onLine: () => steps.push(`line after ${said.length} said`),
      wait: async (ms) => {
        waited.push(ms);
      },
    });
    expect(waited).toEqual([HELPER_INTRO_MIN_MS]);
    expect(said).toEqual([HELPER_INTRO.join(' '), LINE.mode === 'text' ? LINE.text : '']);
    expect(steps).toEqual(['line after 1 said']);
  });

  it('with no voice or audio locked, still shows the introduction for its time and then the line', async () => {
    const { audio } = fakeAudio(true);
    const steps: string[] = [];
    await playHelper(audio, LINE, true, {
      alive: () => true,
      onLine: () => steps.push('line'),
      wait: async (ms) => {
        steps.push(`wait ${ms}`);
      },
    });
    expect(steps).toEqual([`wait ${HELPER_INTRO_MIN_MS}`, 'line']);
  });

  it('stops once the helper is gone: no line is shown or said after the introduction', async () => {
    const { audio, said } = fakeAudio();
    const onLine = vi.fn();
    await playHelper(audio, LINE, true, { alive: () => false, onLine, wait: async () => {} });
    expect(onLine).not.toHaveBeenCalled();
    expect(said).toEqual([HELPER_INTRO.join(' ')]);
  });

  it('without the introduction: the line at once, phrases from their clips', async () => {
    const { audio, said } = fakeAudio();
    const onLine = vi.fn();
    const phrases: AiFeedbackLine = { mode: 'phrases', parts: [{ id: 'ph.kind.good-try' }] };
    await playHelper(audio, phrases, false, { alive: () => true, onLine });
    expect(onLine).toHaveBeenCalledTimes(1);
    expect(said).toEqual(['ph.kind.good-try']);
    expect(audio.sayText).not.toHaveBeenCalled();
  });

  it('on the play screen: the introduction, then the line, then quiet', async () => {
    const { audio, said } = fakeAudio();
    const steps: string[] = [];
    await runHelperTurn(
      audio,
      { line: LINE, intro: true },
      {
        alive: () => true,
        showing: (what) => steps.push(`showing ${what}`),
        talking: (on) => steps.push(`talking ${on}`),
        wait: async () => {
          steps.push(`intro said: ${said.length}`);
        },
      },
    );
    expect(steps).toEqual([
      'showing intro',
      'talking true',
      'intro said: 1',
      'showing line',
      'talking false',
    ]);
  });

  it('on the play screen: dismissed or left during the introduction, the line is never shown or said', async () => {
    const { audio, said } = fakeAudio();
    let alive = true;
    const showing: string[] = [];
    const talking: boolean[] = [];
    await runHelperTurn(
      audio,
      { line: LINE, intro: true },
      {
        alive: () => alive,
        showing: (what) => showing.push(what),
        talking: (on) => talking.push(on),
        // The child dismisses the helper, or the screen goes away, while the introduction is on.
        wait: async () => {
          alive = false;
        },
      },
    );
    expect(showing).toEqual(['intro']);
    expect(talking).toEqual([true]);
    expect(said).toEqual([HELPER_INTRO.join(' ')]);
  });

  it('a lead-in phrase takes its number in the words shown', () => {
    const text = (k: NarrationKey) => (k === 'ph.on.count-on-from' ? 'Count on from' : k);
    expect(
      helperWords({ mode: 'phrases', parts: [{ id: 'ph.on.count-on-from' }, { number: 7 }] }, text),
    ).toBe('Count on from 7.');
    expect(helperWords({ mode: 'text', text: ' Look  again ' }, text)).toBe('Look again.');
  });
});

/** The play screen's part: the card is up until dismissed; what it shows comes from the turn. */
function Host({
  onShown,
  control,
}: {
  onShown: (words: string) => void;
  control: { show?: (what: 'intro' | 'line') => void; dismiss?: () => void };
}) {
  const [up, setUp] = useState(true);
  const [showing, setShowing] = useState<'intro' | 'line'>('intro');
  control.show = setShowing;
  control.dismiss = () => setUp(false);
  return up ? (
    <HelperCard
      line={LINE}
      showing={showing}
      talking={false}
      onReplay={() => {}}
      onShown={onShown}
    />
  ) : null;
}

describe('the helper card’s log', () => {
  it('records the line once, with its words, after they are committed to the screen', () => {
    // At the moment it is called, the card in the DOM already holds the words it records.
    const onScreen: (string | null | undefined)[] = [];
    const shown = vi.fn(() => {
      onScreen.push(screen.queryByTestId('ai-helper')?.textContent);
    });
    const control: Parameters<typeof Host>[0]['control'] = {};
    render(<Host onShown={shown} control={control} />);
    expect(shown).not.toHaveBeenCalled(); // the introduction is not the line
    act(() => control.show?.('line'));
    expect(screen.getByTestId('ai-helper').textContent).toContain('Touch each one as you count.');
    expect(shown).toHaveBeenCalledTimes(1);
    expect(shown).toHaveBeenCalledWith('Touch each one as you count.');
    expect(onScreen).toHaveLength(1);
    expect(onScreen[0]).toContain('Touch each one as you count.');
    act(() => control.show?.('line'));
    expect(shown).toHaveBeenCalledTimes(1);
  });

  it('a dismissal before the line commits records nothing, and its words never show', () => {
    const shown = vi.fn();
    const control: Parameters<typeof Host>[0]['control'] = {};
    render(<Host onShown={shown} control={control} />);
    // The introduction ends (the line is queued) and a tap dismisses the helper before React
    // commits that update.
    act(() => {
      control.show?.('line');
      control.dismiss?.();
    });
    expect(screen.queryByTestId('ai-helper')).toBeNull();
    expect(screen.queryByText(/Touch each one/)).toBeNull();
    expect(shown).not.toHaveBeenCalled();
  });

  it('a screen left during the introduction records nothing', () => {
    const shown = vi.fn();
    const control: Parameters<typeof Host>[0]['control'] = {};
    const { unmount } = render(<Host onShown={shown} control={control} />);
    unmount();
    expect(shown).not.toHaveBeenCalled();
  });
});

describe('the helper card', () => {
  it('shows the introduction alone, then the line alone', () => {
    const { rerender } = render(
      <HelperCard
        line={LINE}
        showing="intro"
        talking={false}
        onReplay={() => {}}
        onShown={() => {}}
      />,
    );
    const card = screen.getByTestId('ai-helper');
    expect(card.dataset.showing).toBe('intro');
    expect(card.textContent).not.toContain('Touch each one');
    rerender(
      <HelperCard
        line={LINE}
        showing="line"
        talking={false}
        onReplay={() => {}}
        onShown={() => {}}
      />,
    );
    expect(card.dataset.showing).toBe('line');
    expect(card.textContent).toContain('Touch each one as you count.');
  });

  it('steps the words down a size while the card is taller than it may be, and stops at 16 px', () => {
    const heights: Record<string, number> = { l: 120, m: 96, s: 76 };
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        const h = heights[this.dataset.size ?? 'l'] ?? 0;
        return {
          height: h,
          width: 300,
          top: 0,
          left: 0,
          bottom: h,
          right: 300,
          x: 0,
          y: 0,
        } as DOMRect;
      });
    render(
      <HelperCard
        line={LINE}
        showing="line"
        talking={false}
        onReplay={() => {}}
        onShown={() => {}}
      />,
    );
    expect(screen.getByTestId('ai-helper').dataset.size).toBe('s');
    expect(heights.s).toBeLessThanOrEqual(HELPER_MAX_HEIGHT_PX);
    spy.mockRestore();
    expect(smallerSize('s')).toBeNull();
  });

  it('a short line keeps the largest size', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      height: 56,
    } as DOMRect);
    render(
      <HelperCard
        line={LINE}
        showing="line"
        talking={false}
        onReplay={() => {}}
        onShown={() => {}}
      />,
    );
    act(() => {});
    expect(screen.getByTestId('ai-helper').dataset.size).toBe('l');
  });
});

describe('the helper’s name', () => {
  const root = resolve(__dirname, '../../../..');
  it('is said in ui.helper.hello and nowhere else in the narration', () => {
    const yaml = readFileSync(resolve(root, 'packages/content/narration/phrases.yaml'), 'utf8');
    const hello = /^ui\.helper\.hello:\n\s+text: "(.*)"$/m.exec(yaml)?.[1] ?? '';
    expect(hello).toContain(AI_HELPER_NAME);
    const lines = yaml.split('\n').filter((l) => /^\s+text:/.test(l) && l.includes(AI_HELPER_NAME));
    expect(lines).toEqual([`  text: "${hello}"`]);
  });

  it('every sentence of the app and the server takes it from AI_HELPER_NAME: no other literal holds it', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
        const p = resolve(dir, d.name);
        if (d.isDirectory()) return files(p);
        return /\.(ts|tsx)$/.test(d.name) && !/\.test\.tsx?$/.test(d.name) ? [p] : [];
      });
    const offending: string[] = [];
    for (const f of [
      ...files(resolve(root, 'apps/web/src')),
      ...files(resolve(root, 'apps/api/src')),
    ]) {
      readFileSync(f, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          const code = line.trim();
          // Comments, and the drawing's component (`<Glim …/>`, its import) are not words shown.
          if (/^(\/\/|\*|\/\*)/.test(code)) return;
          const words = code.replace(/import \{ \w+ \} from '[^']+';|<\w+\b/g, '');
          if (words.includes(AI_HELPER_NAME)) offending.push(`${f}:${i + 1}`);
        });
    }
    expect(offending).toEqual([]);
  });
});

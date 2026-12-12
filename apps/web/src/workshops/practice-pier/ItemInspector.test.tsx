import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type { ResponseValue } from '@number-island/shared';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { ItemInspector } from './ItemInspector';
import { inspectEngine } from './itemReadout';

// The widget itself is covered by its stories; here a stand-in sends the responses the test picks.
let send: (r: ResponseValue) => void = () => {};
vi.mock('@number-island/ui', async (original) => ({
  ...(await original<typeof import('@number-island/ui')>()),
  WidgetHost: ({ onResponse }: { onResponse: (r: ResponseValue) => void }) => {
    send = onResponse;
    return <div data-testid="widget" />;
  },
}));

const { graph, gameData } = fixtureContent();

beforeAll(() => {
  const compiled = compileContent(readContentFiles()).content;
  if (!compiled) throw new Error('the fixture content does not compile');
  engine.initContent({
    templates: compiled.templates,
    narration: compiled.narration,
    misconceptions: compiled.misconceptions,
  });
});

afterEach(() => cleanup());

/**
 * One fixed item (#35): a story template about the resident who asked, seed 1, at the median
 * target (no target given). The engine is the route's (PierPage's InspectedTemplate): the item
 * names the resident as the runner does, so the pinned prompt shows Nib, not "@resident".
 */
const TEMPLATE = 'ADD.20.t4';

describe('the Inspect view (03 §10.1 step 9)', () => {
  it('shows the read-out and the verdict, the full verdict also in the read-out', () => {
    const t = graph.templates[TEMPLATE];
    if (!t) throw new Error(`${TEMPLATE} is not in the content`);
    render(
      <ItemInspector
        engine={inspectEngine(engine, gameData.residents)}
        graph={graph}
        template={t}
        initial={{ templateId: t.id, seed: 1, target: null }}
        onLeave={() => {}}
      />,
    );
    expect(screen.getByTestId('readout-prompt').textContent).toBe(
      'Nib has 5 red and 3 white shells. How many in all?',
    );
    for (const id of ['readout-hints', 'readout-difficulty']) {
      expect(screen.getByTestId(id).textContent, id).not.toBe('');
    }
    expect(screen.getByTestId('readout-hints').textContent).not.toContain('@');
    expect(screen.getByTestId('readout-answer').textContent).toContain('number 8');
    expect(screen.getByTestId('pier-verdict').dataset.verdict).toBe('none');
    expect(screen.getByTestId('readout-verdict').textContent).toBe('Waiting for an answer');

    // A wrong answer, then the right one: the strip and the read-out both say so, with the
    // feedback line rendered (and its key).
    act(() => send({ kind: 'number', value: 9 }));
    expect(screen.getByTestId('pier-verdict').dataset.verdict).toBe('again');
    expect(screen.getByTestId('readout-verdict').textContent).toBe(
      "✗ Not yet (try 1): Let's look again. Then tap the number. (fb.number-pad.retry)",
    );
    act(() => send({ kind: 'number', value: 8 }));
    expect(screen.getByTestId('pier-verdict').dataset.verdict).toBe('accepted');
    expect(screen.getByTestId('readout-verdict').textContent).toBe(
      "✓ Accepted (try 2): That's it! Great thinking. (fb.correct.3)",
    );
    expect(screen.getByTestId('pier-verdict').title).toBe(
      screen.getByTestId('readout-verdict').textContent,
    );

    // A new seed is a new item: the verdicts start again.
    fireEvent.click(screen.getByRole('button', { name: 'Seed up' }));
    expect((screen.getByLabelText('Seed') as HTMLInputElement).value).toBe('2');
    expect(screen.getByTestId('pier-verdict').dataset.verdict).toBe('none');

    // Read-out off: the section is hidden, the verdict stays in view.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Read-out' }));
    expect(document.querySelector<HTMLElement>('section[aria-label="Read-out"]')?.hidden).toBe(
      true,
    );
    expect(screen.getByTestId('pier-verdict')).toBeTruthy();
  });
});

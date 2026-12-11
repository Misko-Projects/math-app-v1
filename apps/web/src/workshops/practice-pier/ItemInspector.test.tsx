import { compileContent } from '@number-island/content';
import { readContentFiles } from '@number-island/content/node';
import * as engine from '@number-island/engine';
import type { ResponseValue } from '@number-island/shared';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fixtureContent } from '@/data/store.test-support';
import { ItemInspector } from './ItemInspector';
import { inspectItem, targetRange } from './itemReadout';

// The widget itself is covered by its stories; here a stand-in sends the responses the test picks.
let send: (r: ResponseValue) => void = () => {};
vi.mock('@number-island/ui', async (original) => ({
  ...(await original<typeof import('@number-island/ui')>()),
  WidgetHost: ({ onResponse }: { onResponse: (r: ResponseValue) => void }) => {
    send = onResponse;
    return <div data-testid="widget" />;
  },
}));

const graph = fixtureContent().graph;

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

/** A template whose answer is one number, so a wrong and a right response are easy to make. */
const numberTemplate = Object.values(graph.templates).find(
  (t) => inspectItem(engine, t, 1, targetRange(graph, t.id).median).answer.kind === 'number',
);

describe('the Inspect view (03 §10.1 step 9)', () => {
  it('shows the read-out and the verdict, the full verdict also in the read-out', () => {
    const t = numberTemplate;
    if (!t) throw new Error('no template with a number answer in the fixture content');
    // With no target the view aims at the template's median difficulty.
    const item = inspectItem(engine, t, 1, targetRange(graph, t.id).median);
    if (item.answer.kind !== 'number') throw new Error('not a number answer');
    const value = item.answer.value;
    render(
      <ItemInspector
        engine={engine}
        graph={graph}
        template={t}
        initial={{ templateId: t.id, seed: 1, target: null }}
        onLeave={() => {}}
      />,
    );
    for (const id of ['readout-prompt', 'readout-hints', 'readout-answer', 'readout-difficulty']) {
      expect(screen.getByTestId(id).textContent, id).not.toBe('');
    }
    expect(screen.getByTestId('readout-answer').textContent).toContain(`number ${value}`);
    expect(screen.getByTestId('pier-verdict').dataset.verdict).toBe('none');
    expect(screen.getByTestId('readout-verdict').textContent).toBe('Waiting for an answer');

    // A wrong answer, then the right one: the strip and the read-out both say so.
    act(() => send({ kind: 'number', value: value + 1 }));
    expect(screen.getByTestId('pier-verdict').dataset.verdict).toBe('again');
    expect(screen.getByTestId('readout-verdict').textContent).toMatch(/^✗ Not yet \(try 1\)/);
    act(() => send({ kind: 'number', value }));
    expect(screen.getByTestId('pier-verdict').dataset.verdict).toBe('accepted');
    expect(screen.getByTestId('readout-verdict').textContent).toMatch(/^✓ Accepted \(try 2\)/);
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

// The dev Content Browser's Inspect view (03 §10.1 step 9): one template, a seed field and a
// difficulty target, the real widget for the item they make, and the read-out a reviewer checks:
// the prompt's narration text, the hint ladder, the answer, the difficulty breakdown, and the
// engine's verdict on each response. Dev flag only (the Practice Pier's `?browse`); never a child.

import type { ItemTemplate, ResponseValue, SkillGraph } from '@number-island/shared';
import { createDemoController, HomeButton, WidgetHost } from '@number-island/ui';
import { useMemo, useState } from 'react';
import { PlayFrame, PlayItemScreen } from '../play/PlayScreen';
import {
  answerText,
  difficultyBreakdown,
  feedbackText,
  hintLines,
  type Inspect,
  inspectItem,
  type ReadoutEngine,
  targetRange,
} from './itemReadout';

interface Verdict {
  n: number;
  correct: boolean;
  detail: string;
}

const signed = (x: number) => `${x < 0 ? '−' : '+'} ${Math.abs(x)}`;

export function ItemInspector({
  engine,
  graph,
  template,
  initial,
  onLeave,
}: {
  engine: ReadoutEngine;
  graph: SkillGraph;
  template: ItemTemplate;
  initial: Inspect;
  onLeave: () => void;
}) {
  const range = targetRange(graph, template.id);
  const [seed, setSeed] = useState(initial.seed);
  const [target, setTarget] = useState(initial.target ?? range.median);
  const [verdicts, setVerdicts] = useState<Verdict[]>([]);
  // The child view's Next: the same item again, its widget new (a fresh key).
  const [round, setRound] = useState(0);
  const [readout, setReadout] = useState(initial.readout !== false);
  const item = useMemo(
    () => inspectItem(engine, template, seed, target),
    [engine, template, seed, target],
  );
  const demo = useMemo(() => createDemoController(), []);
  const breakdown = difficultyBreakdown(engine, template, item);
  const itemKey = `${template.id}:${seed}:${target}`;

  const respond = (r: ResponseValue) => {
    const c = engine.checkResponse(item, r);
    setVerdicts((v) => [
      ...v.slice(-2),
      {
        n: (v.at(-1)?.n ?? 0) + 1,
        correct: c.correct,
        detail: [feedbackText(engine, c.feedback), ...c.misconceptionIds]
          .filter(Boolean)
          .join(' · '),
      },
    ]);
  };
  const reset = (next: () => void) => {
    setVerdicts([]);
    next();
  };
  const last = verdicts.at(-1);
  const field = 'h-11 rounded-pill border-[3px] border-sand-deep bg-paper px-3 text-ink';
  const step = `${field} min-w-11 font-bold`;

  const readoutToggle = (
    <label className="flex shrink-0 items-center gap-2 font-body text-[1rem] text-ink">
      <input
        type="checkbox"
        checked={readout}
        onChange={(e) => setReadout(e.target.checked)}
        className="size-6"
      />
      Read-out
    </label>
  );
  const verdictText = last
    ? `${last.correct ? '✓ Accepted' : '✗ Not yet'} (try ${last.n})${last.detail ? `: ${last.detail}` : ''}`
    : 'Waiting for an answer';
  // The strip may cut a long verdict short; the read-out repeats it in full.
  const verdict = (
    <output
      data-testid="pier-verdict"
      data-verdict={last ? (last.correct ? 'accepted' : 'again') : 'none'}
      title={verdictText}
      className={`w-0 min-w-0 flex-1 truncate rounded-card border-[3px] px-3 py-1 font-body text-[1.125rem] font-bold ${
        last?.correct ? 'border-leaf bg-leaf/15 text-ink' : 'border-sand-deep bg-paper text-ink'
      }`}
    >
      {verdictText}
    </output>
  );

  // `&readout=child`: the child's own play screen, nothing of the inspector's on it; the cue says
  // the verdict, and "next" after a right answer shows the item afresh.
  if (initial.child) {
    return (
      <PlayItemScreen
        item={item}
        tier={template.tier}
        itemKey={`${itemKey}:${round}`}
        phase={last?.correct ? 'feedback' : 'answer'}
        cue={last ? { kind: last.correct ? 'right' : 'again', say: undefined } : null}
        demo={demo}
        progress={{ done: 0, total: 1 }}
        onLeave={onLeave}
        onNext={() => reset(() => setRound((r) => r + 1))}
        onResponse={respond}
        onInteract={() => {}}
      />
    );
  }

  // Read-out off: the widget gets the whole workshop area (as a child sees it); the verdict and
  // the toggle sit in the top bar. Read-out on: seed and target above, the read-out beside.
  return (
    <PlayFrame
      testId="pier-inspect"
      phase={last ? (last.correct ? 'accepted' : 'again') : 'answer'}
      top={
        <>
          {/* No caption: the dev header is the same for every grade (a G1+ child sees one, 06 §5). */}
          <HomeButton onPress={onLeave} caption={false} />
          <h1
            className={`min-w-0 truncate font-display text-[1.125rem] font-bold text-ink ${readout ? 'flex-1' : 'max-w-[16rem]'}`}
          >
            {template.id} {template.format} ({template.tier})
          </h1>
          {!readout && (
            <>
              {readoutToggle}
              {verdict}
            </>
          )}
        </>
      }
    >
      <div className="flex size-full min-h-0 flex-col gap-2">
        {readout && (
          <div className="flex shrink-0 items-center gap-3">
            <div className="flex shrink-0 items-center gap-2 font-body text-[1rem] text-ink">
              <span>Seed</span>
              <button
                type="button"
                className={step}
                onClick={() => reset(() => setSeed((s) => Math.max(1, s - 1)))}
                aria-label="Seed down"
              >
                −
              </button>
              <input
                aria-label="Seed"
                type="number"
                min={1}
                value={seed}
                onChange={(e) =>
                  reset(() => setSeed(Math.max(1, Math.floor(Number(e.target.value) || 1))))
                }
                className={`${field} w-16`}
              />
              <button
                type="button"
                className={step}
                onClick={() => reset(() => setSeed((s) => s + 1))}
                aria-label="Seed up"
              >
                +
              </button>
              <label className="ml-2 flex items-center gap-2">
                Target
                <input
                  type="range"
                  min={range.min}
                  max={range.max}
                  step={0.05}
                  value={target}
                  onChange={(e) => reset(() => setTarget(Number(e.target.value)))}
                  className="w-28"
                />
                <output className="w-12 tabular-nums">{target.toFixed(2)}</output>
              </label>
            </div>
            {readoutToggle}
            {verdict}
          </div>
        )}
        <div
          className={`grid min-h-0 flex-1 gap-3 ${readout ? 'grid-cols-[minmax(0,1fr)_22rem]' : 'grid-cols-1'}`}
        >
          <div className="min-h-0 min-w-0">
            <WidgetHost
              className="size-full"
              config={item.widget}
              tier={template.tier}
              itemKey={itemKey}
              disabled={last?.correct === true}
              demo={demo}
              onResponse={respond}
              onInteract={() => {}}
            />
          </div>
          <section
            aria-label="Read-out"
            hidden={!readout}
            className="min-h-0 overflow-y-auto rounded-card border-[3px] border-sand-deep bg-paper/80 px-3 py-2 font-body text-[0.8125rem] leading-tight text-ink"
          >
            <h2 className="font-bold">Narration</h2>
            <p data-testid="readout-prompt">{item.prompt.text}</p>
            <p className="text-ink-soft">{item.prompt.narration}</p>
            <h2 className="mt-1.5 font-bold">Hints</h2>
            <ol data-testid="readout-hints" className="flex flex-col gap-0.5">
              {hintLines(engine, item).map((h) => (
                <li key={h.level}>
                  <b>
                    {h.level} {h.kind}:
                  </b>{' '}
                  {h.text}
                  {h.extras.length > 0 && (
                    <span className="text-ink-soft"> [{h.extras.join(', ')}]</span>
                  )}
                </li>
              ))}
            </ol>
            <h2 className="mt-1.5 font-bold">Answer</h2>
            <p data-testid="readout-answer" className="break-words">
              {answerText(item)}
            </p>
            <h2 className="mt-1.5 font-bold">Difficulty</h2>
            <p data-testid="readout-difficulty">
              {breakdown.total.toFixed(2)} = base {breakdown.base}
              {breakdown.terms.map((t) => (
                <span key={t.feature}>
                  {' '}
                  {signed(t.weight)} × {t.value} <span className="text-ink-soft">{t.feature}</span>
                </span>
              ))}
            </p>
            <p className="text-ink-soft">
              target {target.toFixed(2)} (range {range.min} … {range.max}, median {range.median})
            </p>
            <h2 className="mt-1.5 font-bold">Verdict</h2>
            <p data-testid="readout-verdict" className="break-words">
              {verdictText}
            </p>
          </section>
        </div>
      </div>
    </PlayFrame>
  );
}

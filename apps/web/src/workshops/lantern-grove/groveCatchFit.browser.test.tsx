// Lantern Grove's standing lantern (#368) in the real play screen, in Chromium: for every template
// that counts fireflies, with its largest sets, before an answer, after a right one and after a
// wrong one with the longest line, in both age modes. The lantern covers nothing the child reads or
// taps, is drawn whole and in front, and neither it, the beads nor the string move between
// questions and answers.
//
// Named "layout fit" so that `stories (fit K)` runs it (ci.yml FIT_K); seeds unused.
// `VITE_FIT_SHOTS=catch` saves a picture of each state of the tallest question beside this file.

import type { GeneratedItem, ItemTemplate } from '@number-island/shared';
import { type AgeMode, planLine, UiProvider } from '@number-island/ui';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { type Cue, PlayItemScreen, type SpokenLine } from '../play/PlayScreen';
import {
  ageModeOf,
  type Box,
  CONTROLS,
  content,
  groveTally,
  itemOf,
  longestLine,
  paintedBox,
  root,
  SHOTS,
  SLACK_PX,
  settle,
  setupFitHarness,
  setViewport,
} from '../practice-pier/pierFitHarness';
import { countsFireflies } from './catch';
import { groveDressing } from './dressing';
import { POST_GAP } from './GroveCatch';
import { GroveBottom, groveGround } from './GroveScene';
import { lanternGrove } from './index';

setupFitHarness();

/** The viewports, and how tall the lantern is there. */
const VIEWPORTS = [
  ['960x600', 50],
  ['1280x800', 78],
  ['800x1280', 78],
] as const;
/** The most a request has: ten questions, and as many lanterns on the string. */
const MOST = 10;
const SEEDS = 40;
const STATES = ['closed', 'lit', 'empty'] as const;
type State = (typeof STATES)[number];

let key = 0;

/** The request a question is in: its length, how much of it is done, the lanterns on its string. */
interface Request {
  done: number;
  total: number;
  reward: number;
}
/** The longest request, at its last question: once that is answered, every bead is done. */
const longest = (state: State): Request => ({
  done: state === 'lit' ? MOST : MOST - 1,
  total: MOST,
  reward: MOST,
});

function show(item: GeneratedItem, ageMode: AgeMode, state: State, request = longest(state)) {
  const { answer: _answer, ...presented } = item;
  const { widget } = item;
  const cue: Cue | null =
    state === 'closed'
      ? null
      : {
          kind: state === 'lit' ? 'right' : 'again',
          say: state === 'lit' ? 'fb.correct.1' : 'fb.retry',
        };
  const count = widget.format === 'tap-count' ? widget.set.count : numberOf(item);
  const line: SpokenLine | null = state === 'empty' ? (longestLine(item) ?? null) : null;
  key += 1;
  root.render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(k, vars) => planLine(content.narration, k, vars)?.text}
    >
      <PlayItemScreen
        workshop={lanternGrove.id}
        ground={groveGround}
        dressing={groveDressing}
        bottom={
          <GroveBottom
            {...request}
            tally={groveTally(Math.min(3, request.reward))}
            moment={{
              key,
              phase: state === 'lit' ? 'feedback' : 'answer',
              cue,
              given: cue && {
                widget,
                response:
                  widget.format === 'tap-count'
                    ? { kind: 'number', value: count }
                    : { kind: 'state', value: { count, removed: 0 } },
              },
              question: { templateId: item.templateId, widget },
            }}
          />
        }
        item={presented}
        tier={item.tier}
        itemKey={key}
        phase={state === 'lit' ? 'feedback' : 'answer'}
        cue={cue}
        line={line}
        picture={null}
        progress={request}
        onLeave={() => {}}
        onNext={() => {}}
        onHint={() => {}}
        onReplayPrompt={() => {}}
        onClosePicture={() => {}}
        onResponse={() => {}}
        onInteract={() => {}}
      />
    </UiProvider>,
  );
}

const numberOf = (item: GeneratedItem) =>
  item.widget.format === 'make-set' ? item.widget.target : 0;

/** How many things a question draws at most: what makes it tall. */
const drawn = ({ widget: w }: GeneratedItem): number =>
  w.format === 'tap-count'
    ? w.set.count
    : w.format === 'make-set'
      ? w.source.supply + (w.start ?? 0)
      : 0;

/** For each layout of a template, its item with the most things among the first seeds. */
function largest(template: ItemTemplate): GeneratedItem[] {
  const best = new Map<string, GeneratedItem>();
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    const item = itemOf({ template: template.id, seed });
    if (!countsFireflies(template.id, item.widget)) continue;
    const layout = item.widget.format === 'tap-count' ? item.widget.set.layout : 'make';
    const old = best.get(layout);
    if (!old || drawn(item) > drawn(old)) best.set(layout, item);
  }
  return [...best.values()];
}

const one = (selector: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`no ${selector} on screen`);
  return el;
};
const meet = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > SLACK_PX &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > SLACK_PX;

/** Everything painted that a child reads or taps, but the lantern: controls, words and pictures. */
function* readOrTapped(): Generator<[string, Box]> {
  const frame = one('[data-testid="pier"]');
  const place = one('[data-testid="grove-catch"]');
  const ground = (el: Element) => !el.closest('[data-testid="pier-stage"]');
  for (const el of frame.querySelectorAll<HTMLElement>(`${CONTROLS}, svg, img, canvas`)) {
    if (place.contains(el) || el.contains(place)) continue;
    // Scenery around the mat (moss, ferns, stars) is neither read nor tapped.
    if (ground(el) && !el.matches(CONTROLS) && !el.closest('[role="img"], [role="progressbar"]'))
      continue;
    const box = paintedBox(el);
    if (box) yield [`${el.tagName} ${el.getAttribute('aria-label') ?? el.className}`, box];
  }
  const words = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
  for (let n = words.nextNode(); n; n = words.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent?.trim() || !el || place.contains(el) || el.closest('.sr-only')) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const box = paintedBox(el, range.getBoundingClientRect());
    if (box) yield [`"${n.textContent.trim()}"`, box];
  }
}

describe.each(VIEWPORTS)('the standing lantern, layout fit at %s (#368)', (viewport, height) => {
  it('covers nothing, is whole and in front, and nothing moves around it', async () => {
    await setViewport(viewport);
    const templates = Object.values(content.store.graph.templates)
      .filter((t) => (lanternGrove.formats as readonly string[]).includes(t.format))
      .sort((a, b) => a.id.localeCompare(b.id));
    const wrong: string[] = [];
    const places = new Set<string>();
    const closed = new Set<string>();
    let tallest = { id: '', px: 0, item: null as GeneratedItem | null };
    let played = 0;
    let seen = 0;
    for (const template of templates) {
      const items = largest(template);
      if (items.length > 0) played += 1;
      for (const item of items) {
        const own = ageModeOf(template);
        for (const mode of new Set<AgeMode>([own, 'k'])) {
          for (const state of STATES) {
            const what = `${template.id} seed ${item.seed} ${mode} ${state}`;
            show(item, mode, state);
            const stage = await settle(template.id);
            if (!stage) throw new Error(`${what}: nothing on screen`);
            // What it stands for is on the screen: the question really draws fireflies.
            if (drawn(item) > 0 && !stage.querySelector('svg[data-sprite="firefly"]'))
              wrong.push(`${what}: no fireflies drawn`);
            const svg = one('[data-catch]');
            expect(svg.dataset.catch, what).toBe(state);
            const r = svg.getBoundingClientRect();
            const box: Box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
            for (const [name, other] of readOrTapped()) {
              seen += 1;
              if (meet(box, other)) wrong.push(`${what}: over ${name}`);
            }
            const widget = one('.ni-widget');
            const content = widget.firstElementChild?.getBoundingClientRect();
            if (content && content.height > tallest.px)
              tallest = { id: what, px: content.height, item };
            if (Math.abs(r.height - height) > 0.5) wrong.push(`${what}: ${r.height} px tall`);
            if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0)
              wrong.push(`${what}: not whole on the screen`);
            // In front wherever it is drawn: the roof, the posts, the base and the glass.
            for (const [x, y] of [
              [r.left + r.width / 2, r.top + r.height * 0.18],
              [r.left + 6, r.top + r.height / 2],
              [r.right - 6, r.top + r.height / 2],
              [r.left + r.width / 2, r.bottom - 5],
              [r.left + r.width / 2, r.top + r.height / 2],
            ] as const) {
              const top = document.elementFromPoint(x, y);
              if (!svg.contains(top)) wrong.push(`${what}: ${top?.tagName} in front at ${x},${y}`);
            }
            const tray = one('[data-testid="grove-tray"]').getBoundingClientRect();
            const beads = one('.ni-grove-beads').getBoundingClientRect();
            if (tray.left - r.right < POST_GAP - 0.5)
              wrong.push(`${what}: ${tray.left - r.right} px to the string`);
            if (r.left - beads.right < 8)
              wrong.push(`${what}: ${r.left - beads.right} px to the beads`);
            places.add([beads.left, beads.top, tray.left, tray.top, r.right, r.bottom].join());
            if (state === 'closed') closed.add([r.left, r.top, r.width, r.height].join());
          }
        }
      }
    }
    console.info(
      `standing lantern at ${viewport}: ${played} templates, ${seen} things checked, tallest ${tallest.id} ${Math.round(tallest.px)} px`,
    );
    expect(played).toBeGreaterThan(12);
    expect([...new Set(wrong)]).toEqual([]);
    expect([...places], 'the lantern, the beads and the string keep one place').toHaveLength(1);
    expect([...closed], 'closed, it has one size and place').toHaveLength(1);
    // Every length of request, all its beads done, with as many lanterns or up to two fewer (a
    // lesson's practice questions make none): the beads never reach the lantern at its widest.
    const drawnTwenty = itemOf({ template: 'CNT.05.t1', seed: 1 });
    if (drawnTwenty.widget.format !== 'tap-count') throw new Error('CNT.05.t1 counts a set');
    const { widget } = drawnTwenty;
    const twenty = { ...drawnTwenty, widget: { ...widget, set: { ...widget.set, count: 20 } } };
    for (let total = 1; total <= MOST; total += 1) {
      for (let reward = Math.max(1, total - 2); reward <= total; reward += 1) {
        show(twenty, 'k', 'lit', { done: total, total, reward });
        await settle('CNT.05.t1');
        const r = one('[data-catch="lit"]').getBoundingClientRect();
        const room = r.left - one('.ni-grove-beads').getBoundingClientRect().right;
        if (room < 8) wrong.push(`${total} questions, ${reward} lanterns: ${room} px to the beads`);
      }
    }
    expect(wrong).toEqual([]);
    show(twenty, 'k', 'closed');
    await settle('CNT.05.t1');
    // A question without fireflies: the place is free, the beads and the string stay where they are.
    const [beadsAt, trayAt] = ['.ni-grove-beads', '[data-testid="grove-tray"]'].map((s) => {
      const b = one(s).getBoundingClientRect();
      return [b.left, b.top, b.width];
    });
    show(itemOf({ template: 'CNT.03.t1', seed: 1 }), 'k', 'closed');
    await settle('CNT.03.t1');
    expect(document.querySelector('[data-testid="grove-catch"]')).toBeNull();
    for (const [s, at] of [
      ['.ni-grove-beads', beadsAt],
      ['[data-testid="grove-tray"]', trayAt],
    ] as const) {
      const b = one(s).getBoundingClientRect();
      expect([b.left, b.top, b.width], s).toEqual(at);
    }
    if (SHOTS.includes('catch') && tallest.item) {
      for (const state of STATES) {
        show(tallest.item, 'k', state);
        await settle(tallest.item.templateId);
        await page.screenshot({ path: `__fit__/grove-catch-${viewport}-${state}.png` });
      }
    }
  });
});

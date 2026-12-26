// The Practice Pier's bench and summary (#364), in Chromium at the supported viewports and in both
// age modes, for the most a request makes, two products, decor, and nothing: the bench stays under
// the mat (the widget's room is the plain pier's, to the pixel) and shows no goods; on the summary everything drawn is inside the panel, the groups never meet, and every piece is large
// enough to count. For every resident who can ask at the pier.
//
// Named "layout fit" so that `stories (fit K)` runs it (ci.yml FIT_K); seeds unused, a few seconds.
// `VITE_FIT_SHOTS=delivery` saves a picture of each case beside this file (`decor`: of each piece of
// decor too).

import type { ResidentDef } from '@number-island/shared';
import {
  type AgeMode,
  BigButton,
  HomeButton,
  icons,
  inkBox,
  planLine,
  ReplayButton,
  SpeechBubble,
  UiProvider,
} from '@number-island/ui';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Beads, PlayFrame, PlayItemScreen } from '../play/PlayScreen';
import { type Delivery, deliveryLine } from './delivery';
import { PierParade } from './PierParade';
import { PierBottom } from './PierScene';
import {
  content,
  frame,
  itemOf,
  root,
  SHOTS,
  SLACK_PX,
  settle,
  setupFitHarness,
} from './pierFitHarness';

setupFitHarness();

const VIEWPORTS = ['960x600', '1280x800', '1440x900', '800x1280'] as const;
const MODES = ['k', 'g1-up'] as const satisfies readonly AgeMode[];
/** The most items the planner puts in a request, and so the most units it pays. */
const MOST = 10;
const TOTAL = 12;

const CASES: Record<string, Delivery> = {
  most: { goods: [{ id: 'brick', n: MOST }], decor: [] },
  one: { goods: [{ id: 'plank', n: 1 }], decor: [] },
  'two products': {
    goods: [
      { id: 'glass', n: 5 },
      { id: 'beam', n: 5 },
    ],
    decor: [],
  },
  'goods and decor': {
    goods: [
      { id: 'glass', n: 5 },
      { id: 'beam', n: 5 },
    ],
    decor: ['telescope'],
  },
  decor: { goods: [], decor: ['telescope'] },
  nothing: { goods: [], decor: [] },
};

const data = () => content.store.gameData;
const artOf = (id: string) => data().decor.find((d) => d.id === id)?.art ?? '';
const resident = (id: string) => data().residents.find((r) => r.id === id);

async function render(ageMode: AgeMode, children: ReactNode) {
  root.render(
    <UiProvider
      ageMode={ageMode}
      reducedMotion
      narrationText={(key, vars) => planLine(content.narration, key, vars)?.text}
    >
      {children}
    </UiProvider>,
  );
  for (let i = 0; i < 6; i += 1) await frame();
}

const find = (selector: string) => {
  const el = document.querySelector(selector);
  if (!el) throw new Error(`nothing at ${selector}`);
  return el;
};
const box = (selector: string) => find(selector).getBoundingClientRect();
/**
 * What a picture draws, never its empty box. A Pebbling's swinging limbs each hold an unpainted
 * circle (`Pivot`: the swing's centre), which `inkBox` counts: it is taken out while measuring.
 */
const drawn = (el: Element) => {
  const svg = el.matches('svg') ? el : el.querySelector('svg');
  const centres = [
    ...(svg?.querySelectorAll<SVGElement>('circle[fill="none"]:not([stroke])') ?? []),
  ];
  for (const c of centres) c.style.display = 'none';
  const ink = svg && inkBox(svg as SVGSVGElement);
  for (const c of centres) c.style.display = '';
  if (!ink) throw new Error('nothing drawn');
  return { ...ink, width: ink.right - ink.left, height: ink.bottom - ink.top };
};
/** The panel inside its dashed stitching: its border (3), the stitching's inset (6) and line (1.5). */
const insideStitches = (panel: DOMRect): Edges => ({
  left: panel.left + 10.5,
  right: panel.right - 10.5,
  top: panel.top + 10.5,
  bottom: panel.bottom - 10.5,
});
/** A column of the screen's painted pixels per x given, from `top` to `bottom`. */
async function painted(xs: readonly number[], top: number, bottom: number): Promise<number[]> {
  const png = await page.screenshot({ save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.drawImage(image, 0, 0);
  // The picture covers the test's frame, at the scale the browser shows it.
  const k = image.width / window.innerWidth;
  return xs.flatMap((x) => [
    ...ctx.getImageData(Math.round(x * k), Math.ceil(top * k), 1, Math.floor((bottom - top) * k))
      .data,
  ]);
}
type Edges = { left: number; right: number; top: number; bottom: number };
const inside = (a: Edges, b: Edges) =>
  a.left >= b.left - SLACK_PX &&
  a.right <= b.right + SLACK_PX &&
  a.top >= b.top - SLACK_PX &&
  a.bottom <= b.bottom + SLACK_PX;

const bench = (ageMode: AgeMode, friend: ResidentDef | undefined, cheer = false) =>
  render(
    ageMode,
    <PlayFrame
      top={<HomeButton onPress={() => {}} />}
      testId="pier"
      workshop="practice-pier"
      bottom={<PierBottom done={3} total={TOTAL} friend={friend} cheer={cheer} />}
    >
      <span />
    </PlayFrame>,
  );

/** The look-again ring round the mat (PlayFrame's `ring-[6px]`), px. */
const RING = 6;
const STATES = ['work', 'wrong', 'hint', 'right'] as const;
/** A real question on the pier's screen, in each state a try can bring. */
async function question(ageMode: AgeMode, state: (typeof STATES)[number]) {
  const item = itemOf({ template: 'ADD.06.t1', seed: 1 });
  const { answer: _answer, ...presented } = item;
  const picture = item.hints.find((h) => h.overlay && h.overlay.kind !== 'none')?.overlay;
  if (state === 'hint' && !picture) throw new Error('no hint picture');
  await render(
    ageMode,
    <PlayItemScreen
      bottom={
        <PierBottom done={3} total={TOTAL} friend={resident('nib')} cheer={state === 'right'} />
      }
      item={presented}
      tier={item.tier}
      itemKey={state}
      phase={state === 'right' ? 'feedback' : 'answer'}
      cue={
        state === 'right'
          ? { kind: 'right', say: 'fb.correct.1' }
          : state === 'work'
            ? null
            : { kind: 'again', say: 'fb.retry' }
      }
      line={null}
      picture={state === 'hint' ? (picture ?? null) : null}
      progress={{ done: 3, total: TOTAL }}
      onLeave={() => {}}
      onNext={() => {}}
      onHint={() => {}}
      onReplayPrompt={() => {}}
      onClosePicture={() => {}}
      onResponse={() => {}}
      onInteract={() => {}}
    />,
  );
  await settle(item.templateId);
}

const summary = (ageMode: AgeMode, friend: ResidentDef | undefined, delivery: Delivery) =>
  render(
    ageMode,
    <PlayFrame
      top={<HomeButton onPress={() => {}} />}
      testId="pier-summary"
      shore="full"
      workshop="practice-pier"
    >
      <div className="flex h-full flex-col items-center justify-center gap-8">
        <div className="flex items-center gap-5">
          <SpeechBubble say={deliveryLine(delivery)} tail="none" tone="sun" showText />
          <ReplayButton onPress={() => {}} />
        </div>
        <PierParade
          friend={friend}
          delivery={delivery}
          decorArt={delivery.decor.map(artOf)}
          products={data().materials}
          done={3}
          total={TOTAL}
        />
        <BigButton
          label="ui.btn.okay"
          icon={<icons.CheckIcon tone="light" />}
          tone="leaf"
          showLabel
          onPress={() => {}}
        />
      </div>
    </PlayFrame>,
  );

const shot = async (name: string) => {
  if (SHOTS.length > 0)
    await page.screenshot({ path: `__screenshots__/${name.replaceAll(' ', '-')}.png` });
};

describe.each(VIEWPORTS)("the Pier's delivery layout fit at %s", (viewport) => {
  const [width, height] = viewport.split('x').map(Number) as [number, number];

  it('the bench takes no room from the mat, and its friend and beads are inside it', async () => {
    await page.viewport(width, height);
    for (const mode of MODES) {
      await render(
        mode,
        <PlayFrame
          top={<HomeButton onPress={() => {}} />}
          testId="pier"
          bottom={<Beads done={3} total={TOTAL} />}
        >
          <span />
        </PlayFrame>,
      );
      const plain = box('[data-testid="pier-stage"]').toJSON();
      await bench(mode, resident('nib'));
      const mat = box('[data-testid="pier-stage"]');
      expect(mat.toJSON(), `${mode}: the mat`).toEqual(plain);
      const b = box('[data-testid="pier-bench"]');
      expect(b.top - mat.bottom, `${mode}: clear of the mat`).toBeGreaterThanOrEqual(8);
      expect(height - b.bottom, `${mode}: clear of the screen's edge`).toBeGreaterThanOrEqual(4);
      expect(
        box('[data-testid="pier-friend"] svg').width,
        `${mode}: friend`,
      ).toBeGreaterThanOrEqual(38);
      expect(inside(box('[data-testid="pier-progress"]'), b), `${mode}: the beads`).toBe(true);
      expect(Math.abs((b.left + b.right) / 2 - width / 2), `${mode}: centred`).toBeLessThanOrEqual(
        1,
      );
      expect(document.querySelectorAll('[data-piece]'), `${mode}: goods`).toHaveLength(0);
      await shot(`bench ${viewport} ${mode}`);
    }
  });

  it('the bench never meets the look-again ring round the mat: at work, wrong, hint, right', async () => {
    await page.viewport(width, height);
    const failing: string[] = [];
    for (const mode of MODES)
      for (const state of STATES) {
        await question(mode, state);
        const stage = find('[data-testid="pier-stage"]');
        const ringed = getComputedStyle(stage).boxShadow.includes(`0px 0px 0px ${RING}px`);
        if (ringed !== (state === 'wrong' || state === 'hint'))
          failing.push(`${mode}, ${state}: ring ${ringed}`);
        const mat = stage.getBoundingClientRect();
        const b = box('[data-testid="pier-bench"]');
        if (b.top < mat.bottom + RING) failing.push(`${mode}, ${state}: ${b.top - mat.bottom} px`);
        if (height - b.bottom < 4) failing.push(`${mode}, ${state}: at the screen's edge`);
        await shot(`state ${viewport} ${mode} ${state}`);
      }
    expect(failing).toEqual([]);
  });

  it("the mat's shadow does not fall on the bench", async () => {
    await page.viewport(width, height);
    for (const mode of MODES) {
      await bench(mode, resident('nib'));
      const b = box('[data-testid="pier-bench"]');
      const mat = find('[data-testid="pier-stage"]') as HTMLElement;
      // Past the round corners, border and all: the same pixels with and without the shadow.
      const xs = [b.left + 24, b.right - 24];
      const lit = await painted(xs, b.top + 1, b.bottom - 1);
      mat.style.boxShadow = 'none';
      expect(await painted(xs, b.top + 1, b.bottom - 1), mode).toEqual(lit);
      mat.style.boxShadow = '';
    }
  });

  it('every piece of decor is drawn whole, inside the stitching, on the ground', async () => {
    await page.viewport(width, height);
    const failing: string[] = [];
    const goods = CASES['goods and decor']?.goods ?? [];
    for (const { id } of data().decor) {
      await summary('g1-up', resident('nib'), { goods, decor: [id] });
      const art = drawn(find('[data-decor-piece]'));
      const room = insideStitches(box('[data-testid="pier-parade"]'));
      for (const side of ['left', 'top'] as const)
        if (art[side] < room[side]) failing.push(`${id}: ${side} ${art[side] - room[side]}`);
      for (const side of ['right', 'bottom'] as const)
        if (art[side] > room[side]) failing.push(`${id}: ${side} ${art[side] - room[side]}`);
      if (Math.max(art.width, art.height) < 44) failing.push(`${id}: too small`);
      const house = box('[data-testid="pier-parade"] [data-part="storehouse"]');
      if (art.left < house.right) failing.push(`${id}: over the Storehouse`);
      if (SHOTS.includes('decor')) await shot(`summary ${viewport} g1-up decor ${id}`);
    }
    expect(failing).toEqual([]);
  });

  it('on the summary everything drawn is inside the panel and no two groups meet', async () => {
    await page.viewport(width, height);
    const failing: string[] = [];
    for (const mode of MODES)
      for (const [name, delivery] of Object.entries(CASES)) {
        await summary(mode, resident('nib'), delivery);
        const what = `${name}, ${mode}`;
        const stage = find('[data-testid="pier-stage"]');
        if (stage.scrollHeight > stage.clientHeight + SLACK_PX) failing.push(`${what}: scrolls`);
        if (stage.scrollWidth > stage.clientWidth + SLACK_PX)
          failing.push(`${what}: ${stage.scrollWidth - stage.clientWidth} px too wide`);
        const room = stage.getBoundingClientRect();
        for (const el of stage.querySelectorAll('button, .ni-bubble, [data-testid="pier-parade"]'))
          if (!inside(el.getBoundingClientRect(), room))
            failing.push(`${what}: ${el.className.slice(0, 40)} leaves the mat`);
        // Nothing but the request's own goods is there to count.
        for (const crate of stage.querySelectorAll('[data-part="crate"]'))
          if (crate.getBoundingClientRect().width > 0) failing.push(`${what}: a crate is drawn`);
        const panel = box('[data-testid="pier-parade"]');
        const groups = [
          '[data-testid="pier-friend"]',
          '[data-testid="pier-parade"] [data-product]',
          '[data-testid="pier-parade"] [data-part="storehouse"]',
          '[data-testid="pier-parade-decor"]',
          '[data-testid="pier-parade"] [data-testid="pier-progress"]',
        ].flatMap((s) => [...document.querySelectorAll(s)]);
        for (const g of groups)
          if (!inside(g.getBoundingClientRect(), panel))
            failing.push(`${what}: ${g.outerHTML.slice(0, 60)} leaves the panel`);
        for (const el of document.querySelectorAll('[data-testid="pier-parade"] svg'))
          if (!inside(drawn(el), panel))
            failing.push(
              `${what}: a drawing is cut (${el.getAttribute('data-pebbling') ?? 'art'})`,
            );
        // The friend, the Storehouse and the decor stand on the boards: feet below their edge.
        const edge = box('.ni-pier-panel__boards').top;
        for (const s of [
          '[data-testid="pier-friend"]',
          '[data-part="storehouse"]',
          '[data-decor-piece]',
        ])
          for (const el of document.querySelectorAll(`[data-testid="pier-parade"] ${s}`))
            if (drawn(el).bottom < edge + 3)
              failing.push(`${what}: ${s} floats ${edge - drawn(el).bottom} px over the boards`);
        groups.forEach((a, i) => {
          for (const b of groups.slice(i + 1)) {
            const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
            const meet =
              p.left < q.right - SLACK_PX &&
              q.left < p.right - SLACK_PX &&
              p.top < q.bottom - SLACK_PX &&
              q.top < p.bottom - SLACK_PX;
            if (meet) failing.push(`${what}: two groups meet`);
          }
        });
        for (const p of document.querySelectorAll('[data-testid="pier-parade"] [data-piece]')) {
          const ink = drawn(p);
          if (Math.max(ink.width, ink.height) < 22) failing.push(`${what}: a piece is too small`);
        }
        await shot(`summary ${viewport} ${mode} ${name}`);
      }
    expect(failing).toEqual([]);
  });

  it('every resident fits the bench and the summary', async () => {
    await page.viewport(width, height);
    const failing: string[] = [];
    const delivery = CASES['goods and decor'] as Delivery;
    for (const friend of data().residents) {
      for (const cheer of [false, true]) {
        await bench('k', friend, cheer);
        const b = box('[data-testid="pier-bench"]');
        const onBench = drawn(find('[data-testid="pier-friend"]'));
        const what = `${friend.id}${cheer ? ', cheering' : ''}`;
        if (!inside(onBench, b)) failing.push(`${what}: past the bench`);
        const beads = box('[data-testid="pier-progress"]');
        if (onBench.right > beads.left + SLACK_PX) failing.push(`${what}: over the beads`);
      }
      await summary('k', friend, delivery);
      const panel = box('[data-testid="pier-parade"]');
      if (!inside(drawn(find('[data-testid="pier-friend"]')), panel))
        failing.push(`${friend.id}: past the panel`);
    }
    expect(failing).toEqual([]);
  });
});

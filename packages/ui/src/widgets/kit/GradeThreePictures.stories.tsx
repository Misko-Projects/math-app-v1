import type { StimulusSpec } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { OPEN_END_W, OPEN_PART_W } from './barModel';
import { RECT_PAIR_GAP } from './rectangles';
import { StimulusView } from './StimulusView';

/**
 * Pictures of numbers grade 3–4 prompts say (#239): rectangles said by their sides (MEA.06.t3,
 * MEA.11.t2, MEA.13.t3, MEA.14.t3/t4), the balance riddle (PUZ.05.t2), the quotition tape
 * (MUL.10.t4), the picture graph with its key (DAT.07.t4) and tenths and hundredths beside the
 * flat that is one whole (DEC.02.t4). Each story takes the smallest, the largest or the widest case
 * the template draws and checks that every numeral is at least 40 px (48 where the pad's digits
 * set it), nothing is clipped or overlapping, the numbers given are shown, and the accessible name
 * says them and never the answer.
 */

const meta = {
  title: 'Widgets/Kit/Said pictures, grades 3–4',
  parameters: { ui: { stage: 'centered' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const fontPx = (el: Element) => Number.parseFloat(getComputedStyle(el).fontSize);
const overlaps = (a: DOMRect, b: DOMRect) =>
  a.left < b.right - 0.5 &&
  b.left < a.right - 0.5 &&
  a.top < b.bottom - 0.5 &&
  b.top < a.bottom - 0.5;

/** Every numeral element: at least `min` px, drawn whole, inside the picture, none overlapping. */
async function numeralsLegible(pic: HTMLElement, selector: string, min = 48) {
  const els = [...pic.querySelectorAll<HTMLElement>(selector)];
  await expect(els.length).toBeGreaterThan(0);
  const outer = pic.getBoundingClientRect();
  const boxes = els.map((el) => el.getBoundingClientRect());
  for (const [i, el] of els.entries()) {
    await expect(fontPx(el)).toBeGreaterThanOrEqual(min);
    await expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth + 1);
    const r = boxes[i] as DOMRect;
    await expect(r.left).toBeGreaterThanOrEqual(outer.left - 2);
    await expect(r.right).toBeLessThanOrEqual(outer.right + 2);
    await expect(r.top).toBeGreaterThanOrEqual(outer.top - 1);
    await expect(r.bottom).toBeLessThanOrEqual(outer.bottom + 1);
    for (const other of boxes.slice(i + 1)) await expect(overlaps(r, other)).toBe(false);
  }
}

const nameOf = (pic: HTMLElement) => pic.getAttribute('aria-label') ?? '';
const said = (n: number | string) =>
  // A whole number, not a piece of a longer one or of a decimal; a full stop after it is fine.
  new RegExp(`(?<!\\d|\\d\\.)${String(n).replace('.', '\\.')}(?!\\d|\\.\\d)`);
const mentions = (text: string, n: number | string) => said(n).test(text);
/** The name says `n` (a failure prints the name). */
const says = (name: string, n: number | string) => expect(name).toMatch(said(n));
/** The name never says `n`. */
const saysNot = (name: string, n: number | string) => expect(name).not.toMatch(said(n));
const pictureIn = (root: HTMLElement, selector: string) => {
  const pic = root.querySelector<HTMLElement>(selector);
  if (!pic) throw new Error(`no ${selector}`);
  return pic;
};

// ---------- rectangles ----------

type Rects = Extract<StimulusSpec, { kind: 'rectangles' }>;

async function checkRects(root: HTMLElement, spec: Rects, answer: number) {
  const pic = pictureIn(root, '.ni-rects');
  await numeralsLegible(pic, '.ni-rects__side, .ni-rects__tagnum, .ni-rects__area');
  // Rectangles meet but never overlap their own labels; no grid line anywhere.
  await expect(pic.querySelectorAll('.ni-rects__rect')).toHaveLength(spec.rects.length);
  await expect(pic.querySelectorAll('line, [class*="grid"]')).toHaveLength(0);
  const told = spec.rects.flatMap((r) => [r.w, r.h]).filter((v) => v !== '?');
  const sides = [...pic.querySelectorAll('.ni-rects__side')].map((s) => s.textContent);
  for (const v of told) await expect(sides).toContain(String(v));
  const name = nameOf(pic);
  for (const v of told) await says(name, v as number);
  if (typeof spec.around === 'number') await says(name, spec.around);
  if (typeof spec.area === 'number') await says(name, spec.area);
  if (!told.includes(answer) && spec.around !== answer && spec.area !== answer) {
    await saysNot(name, answer);
    await expect(mentions(pic.textContent ?? '', answer)).toBe(false);
  }
  // Not to scale but shaped like the numbers: of two told sides, the longer is drawn at least
  // 1.2 times as long (1.6 times at double or more); a flat felt shape, never a raised key.
  const rects = [...pic.querySelectorAll<HTMLElement>('.ni-rects__rect')];
  for (const [i, r] of spec.rects.entries()) {
    const el = rects[i] as HTMLElement;
    const box = el.getBoundingClientRect();
    await expect(getComputedStyle(el).boxShadow).toBe('none');
    await expect(Number.parseFloat(getComputedStyle(el).borderTopLeftRadius)).toBeLessThanOrEqual(
      6,
    );
    if (typeof r.w === 'number' && typeof r.h === 'number' && r.w !== r.h) {
      const [a, b] = r.w < r.h ? [box.width, box.height] : [box.height, box.width];
      const [lo, hi] = r.w < r.h ? [r.w, r.h] : [r.h, r.w];
      await expect(b / a).toBeGreaterThanOrEqual((hi >= 2 * lo ? 1.6 : 1.2) - 0.01);
    }
  }
}

const around: Rects = { kind: 'rectangles', rects: [{ w: 5, h: 3 }], around: '?' };
/** MEA.06.t3 "5 units by 3 units, how far around?" in kindergarten mode. */
export const RectanglesAroundKindergarten: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={around} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkRects(canvasElement, around, 16),
};

const tallest: Rects = { kind: 'rectangles', rects: [{ w: 2, h: 18 }], around: '?' };
/** The largest side drawn ("a 2 by 18"), the around tag "?". */
export const RectanglesTallest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={tallest} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkRects(canvasElement, tallest, 40),
};

const missing: Rects = { kind: 'rectangles', rects: [{ w: 10, h: '?' }], around: 28 };
/**
 * MEA.11.t2: one side 10, the side next to it "?", 28 around (the widest tag). The "?" side is
 * 1.5 times the told side whatever it hides, crossed by a break mark (a cut in the felt).
 */
export const RectanglesMissingSide: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={missing} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => {
    await checkRects(canvasElement, missing, 4);
    const pic = pictureIn(canvasElement, '.ni-rects');
    const rect = (pic.querySelector('.ni-rects__rect') as HTMLElement).getBoundingClientRect();
    await expect(rect.height / rect.width).toBeCloseTo(1.5, 1);
    const cut = pic.querySelector('.ni-rects__break') as SVGElement;
    await expect(cut).not.toBeNull();
    // The cut runs across the whole rectangle at its middle, through both "?" edges.
    const band = cut.getBoundingClientRect();
    await expect(Math.abs(band.width - rect.width)).toBeLessThan(1);
    await expect(Math.abs(band.top + band.height / 2 - (rect.top + rect.height / 2))).toBeLessThan(
      1,
    );
  },
};

const thin: Rects = { kind: 'rectangles', rects: [{ w: 1, h: 8 }], area: '?' };
/** The smallest side ("a 1 by 8"), squares inside "?". */
export const RectanglesSmallest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={thin} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => {
    await checkRects(canvasElement, thin, 8);
    // The "?" sits inside its 64 px rectangle.
    const pic = pictureIn(canvasElement, '.ni-rects');
    const q = (pic.querySelector('.ni-rects__area') as HTMLElement).getBoundingClientRect();
    const r = (pic.querySelector('.ni-rects__rect') as HTMLElement).getBoundingClientRect();
    await expect(q.left).toBeGreaterThanOrEqual(r.left - 1);
    await expect(q.right).toBeLessThanOrEqual(r.right + 1);
  },
};

const two: Rects = {
  kind: 'rectangles',
  rects: [
    { w: 4, h: 10 },
    { w: 6, h: 9 },
  ],
};
/**
 * MEA.13.t3's widest: two rectangles side by side with a clear gap (never one figure), bottoms level,
 * 10 and 9 down, in kindergarten mode.
 */
export const RectanglesTwoWidest: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={two} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => {
    await checkRects(canvasElement, two, 94);
    const pic = pictureIn(canvasElement, '.ni-rects');
    const [a, b] = [...pic.querySelectorAll<HTMLElement>('.ni-rects__rect')].map((r) =>
      r.getBoundingClientRect(),
    ) as [DOMRect, DOMRect];
    await expect(Math.abs(a.bottom - b.bottom)).toBeLessThan(1);
    await expect(b.left - a.right).toBeGreaterThanOrEqual(RECT_PAIR_GAP - 1);
  },
};

const sameArea: Rects = {
  kind: 'rectangles',
  rects: [
    { w: 6, h: 6 },
    { w: 12, h: 3 },
  ],
  around: '?',
  area: 36,
};
/**
 * MEA.14.t3's widest: "a 6 by 6 and a 12 by 3 both have 36 squares inside": both rectangles, 36
 * inside each, "?" around the second (30, never drawn), in kindergarten mode.
 */
export const RectanglesSameAreaWidest: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={sameArea} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => {
    await checkRects(canvasElement, sameArea, 30);
    const pic = pictureIn(canvasElement, '.ni-rects');
    const rects = [...pic.querySelectorAll<HTMLElement>('.ni-rects__rect')].map((r) =>
      r.getBoundingClientRect(),
    );
    const inside = [...pic.querySelectorAll<HTMLElement>('.ni-rects__area')];
    await expect(inside.map((a) => a.textContent)).toEqual(['36', '36']);
    // The "?" tag is the second rectangle's: under it.
    const tag = (pic.querySelector('.ni-rects__tag') as HTMLElement).getBoundingClientRect();
    const second = rects[1] as DOMRect;
    await expect(Math.abs(tag.left - second.left)).toBeLessThan(1);
    await expect(tag.top).toBeGreaterThanOrEqual(second.bottom);
  },
};

const insideTags: Rects = {
  kind: 'rectangles',
  rects: [
    { w: 5, h: 4 },
    { w: 1, h: 20 },
  ],
  around: '?',
  area: 20,
};
/**
 * MEA.14.t3's tallest: "a 5 by 4 and a 1 by 20 both have 20 squares inside". The 20 does not fit
 * the 1 by 20 strip, so both rectangles carry it on an "inside" tag under them (never one inside
 * and one on a tag), and neither rectangle is widened for it; "?" around the second (42).
 */
export const RectanglesInsideTags: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={insideTags} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => {
    await checkRects(canvasElement, insideTags, 42);
    const pic = pictureIn(canvasElement, '.ni-rects');
    await expect(pic.querySelectorAll('.ni-rects__area')).toHaveLength(0);
    const inside = [...pic.querySelectorAll<HTMLElement>('.ni-rects__tag[data-measure="inside"]')];
    await expect(inside.map((tag) => tag.textContent)).toEqual(['20', '20']);
    const [first, second] = [...pic.querySelectorAll<HTMLElement>('.ni-rects__rect')].map((r) =>
      r.getBoundingClientRect(),
    ) as [DOMRect, DOMRect];
    for (const [i, rect] of [first, second].entries()) {
      const tag = (inside[i] as HTMLElement).getBoundingClientRect();
      await expect(Math.abs(tag.left - rect.left)).toBeLessThan(1);
      await expect(tag.top).toBeGreaterThanOrEqual(rect.bottom);
    }
    // The strip stays a strip: far narrower than the numeral it could not hold.
    await expect(second.height / second.width).toBeGreaterThanOrEqual(1.6);
  },
};

const sameAround: Rects = {
  kind: 'rectangles',
  rects: [
    { w: 6, h: 6 },
    { w: 1, h: 11 },
  ],
  around: 24,
  area: '?',
};
/**
 * MEA.14.t4's narrowest: "a 6 by 6 and a 1 by 11 are both 24 units around": 24 under each, "?"
 * inside the 1 by 11 (11, said as its side), the tag under the 6 by 6 clear of the thin one.
 */
export const RectanglesSameAroundNarrowest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={sameAround} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => {
    await checkRects(canvasElement, sameAround, 11);
    const pic = pictureIn(canvasElement, '.ni-rects');
    const tags = [...pic.querySelectorAll<HTMLElement>('.ni-rects__tag')].map((tag) =>
      tag.getBoundingClientRect(),
    ) as [DOMRect, DOMRect];
    await expect(tags).toHaveLength(2);
    await expect(tags[0].right).toBeLessThan(tags[1].left);
    const q = pic.querySelector('.ni-rects__area') as HTMLElement;
    await expect(q.textContent).toBe('?');
    const second = pic.querySelectorAll('.ni-rects__rect')[1]?.getBoundingClientRect();
    await expect(q.getBoundingClientRect().left).toBeGreaterThanOrEqual((second?.left ?? 0) - 1);
  },
};

// ---------- balance ----------

type Bal = Extract<StimulusSpec, { kind: 'balance' }>;

async function checkBalance(root: HTMLElement, spec: Bal, answer: number) {
  const pic = pictureIn(root, '.ni-balpic');
  const scales = pic.querySelectorAll('.ni-balpic__scale');
  await expect(scales).toHaveLength(2);
  const [clue, ask] = [...scales] as [HTMLElement, HTMLElement];
  const on = (scale: HTMLElement, sprite: string) =>
    scale.querySelectorAll(`.ni-balpic__item[data-sprite="${sprite}"]`);
  await expect(on(clue, spec.heavy)).toHaveLength(1);
  await expect(on(clue, spec.light)).toHaveLength(spec.per);
  await expect(on(ask, spec.heavy)).toHaveLength(spec.pan.heavy);
  await expect(on(ask, spec.light)).toHaveLength(spec.pan.light);
  await expect(ask.querySelectorAll('.ni-bal__tile--box[data-empty="true"]')).toHaveLength(1);
  // Both beams level: no tilt to read the answer from.
  for (const beam of pic.querySelectorAll<HTMLElement>('.ni-bal__beam')) {
    await expect(beam.style.transform).not.toMatch(/rotate/);
  }
  const name = nameOf(pic);
  for (const n of [spec.per, spec.pan.heavy, spec.pan.light]) {
    await says(name, n);
  }
  if (![1, spec.per, spec.pan.heavy, spec.pan.light].includes(answer)) {
    await saysNot(name, answer);
  }
  // Nothing spills out of the picture.
  const outer = pic.getBoundingClientRect();
  for (const el of pic.querySelectorAll<HTMLElement>('.ni-balpic__item, .ni-bal__tile')) {
    const r = el.getBoundingClientRect();
    await expect(r.left).toBeGreaterThanOrEqual(outer.left - 2);
    await expect(r.right).toBeLessThanOrEqual(outer.right + 1);
  }
}

const riddle: Bal = {
  kind: 'balance',
  heavy: 'crab',
  light: 'shell',
  per: 2,
  pan: { heavy: 2, light: 1 },
};
/** PUZ.05.t2 "1 crab weighs the same as 2 shells … 2 crabs and 1 shell?" in kindergarten mode. */
export const BalanceRiddleKindergarten: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={riddle} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkBalance(canvasElement, riddle, 5),
};

const fullest: Bal = {
  kind: 'balance',
  heavy: 'crab',
  light: 'shell',
  per: 4,
  pan: { heavy: 1, light: 2 },
};
/** The fullest pans: 4 shells on the clue, 3 things on the question. */
export const BalanceRiddleFullest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={fullest} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkBalance(canvasElement, fullest, 6),
};

// ---------- quotition tape ----------

type Bar = Extract<StimulusSpec, { kind: 'bar-model' }>;

async function checkOpen(root: HTMLElement, spec: Bar, answer: number) {
  const pic = pictureIn(root, '.ni-bar');
  await numeralsLegible(pic, '.ni-bar__piece[data-kind="known"], .ni-bar__whole');
  const pieces = [...pic.querySelectorAll<HTMLElement>('.ni-bar__piece')];
  await expect(pieces).toHaveLength(2);
  // Fixed widths, whatever the numbers: nothing to measure the count off.
  await expect(pieces[0]?.offsetWidth).toBe(OPEN_PART_W);
  await expect(pieces[1]?.offsetWidth).toBe(OPEN_END_W);
  await expect(pieces[1]?.textContent).toBe('');
  const name = nameOf(pic);
  await says(name, spec.whole as number);
  await says(name, spec.parts[0] as number);
  if (answer !== spec.parts[0]) await saysNot(name, answer);
}

const open: Bar = { kind: 'bar-model', parts: [10], whole: 40, open: true };
/** MUL.10.t4 "40 crabs, 10 in each basket" in kindergarten mode. */
export const OpenTapeKindergarten: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={open} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkOpen(canvasElement, open, 4),
};

const openWidest: Bar = { kind: 'bar-model', parts: [10], whole: 100, open: true };
const openSmallest: Bar = { kind: 'bar-model', parts: [2], whole: 4, open: true };
/** The widest whole (100) and the smallest tape (4 in 2s) draw the same two widths. */
export const OpenTapeWidestAndSmallest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div data-case="widest">
        <StimulusView spec={openWidest} maxWidth={640} maxHeight={300} />
      </div>
      <div data-case="smallest">
        <StimulusView spec={openSmallest} maxWidth={640} maxHeight={300} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await checkOpen(pictureIn(canvasElement, '[data-case="widest"]'), openWidest, 10);
    await checkOpen(pictureIn(canvasElement, '[data-case="smallest"]'), openSmallest, 2);
  },
};

const tenParts: Bar = {
  kind: 'bar-model',
  parts: Array.from({ length: 10 }, () => '?' as const),
  whole: 100,
};
/** MUL.10.t5's most: 100 shared among 10, blank equal parts and one "?" over the first. */
export const EqualPartsTen: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={tenParts} maxWidth={366} maxHeight={218} />,
  play: async ({ canvasElement }) => {
    const pic = pictureIn(canvasElement, '.ni-bar');
    await numeralsLegible(pic, '.ni-bar__whole');
    const pieces = [...pic.querySelectorAll<HTMLElement>('.ni-bar__piece')];
    await expect(pieces).toHaveLength(10);
    for (const p of pieces) await expect(p.textContent).toBe('');
    const asked = [...pic.querySelectorAll('.ni-bar__whole')].map((w) => w.textContent);
    await expect(asked.sort()).toEqual(['100', '?']);
    // The whole and the 10 parts are said by the prompt (and here 10 is the answer too).
    await says(nameOf(pic), 100);
    await says(nameOf(pic), 10);
    await expect(nameOf(pic)).not.toMatch(/equal/i);
    // The parts' amounts are not drawn, and the name says so (#239).
    await expect(nameOf(pic)).toMatch(/The amount in each part is not drawn\./);
    // Laid out in 366 px, not scaled: the whole's numeral stays 48 px.
    await expect(pic.offsetWidth).toBeLessThanOrEqual(366);
  },
};

// ---------- picture graph ----------

type Chart = Extract<StimulusSpec, { kind: 'chart' }>;
const graph = (scale: 2 | 5, a: number, b: number): Chart => ({
  kind: 'chart',
  chart: {
    kind: 'picture',
    orientation: 'horizontal',
    categories: [
      { id: 'fish', label: 'noun.fish.many', value: a * scale },
      { id: 'crab', label: 'noun.crab.many', value: b * scale },
    ],
    scale,
    axisMax: scale * Math.max(5, a, b),
  },
});

async function checkGraph(root: HTMLElement, spec: Chart, units: [number, number]) {
  const pic = pictureIn(root, '.ni-chart');
  // The key "= 2" at 40 px; no other numeral (no totals, no axis).
  await numeralsLegible(pic, '.ni-chart__key', 40);
  await expect(pic.querySelector('.ni-chart__keytext')?.textContent).toBe(`= ${spec.chart.scale}`);
  const text = (pic.textContent ?? '').replace(/=\s*\d+/, '');
  await expect(text).not.toMatch(/\d/);
  const name = nameOf(pic);
  for (const [i, c] of spec.chart.categories.entries()) {
    await says(name, units[i] as number);
    if (c.value !== spec.chart.scale && !units.includes(c.value)) {
      await saysNot(name, c.value);
    }
  }
}

const shippedGraph = graph(2, 6, 3);
/** DAT.07.t4 "Each picture is 2. Fish 6 pictures, crabs 3" in kindergarten mode. */
export const PictureGraphKindergarten: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={shippedGraph} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkGraph(canvasElement, shippedGraph, [6, 3]),
};

const widestGraph = graph(5, 10, 9);
/** The widest rows (10 and 9 pictures, each 5), in text mode. */
export const PictureGraphWidest: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={widestGraph} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkGraph(canvasElement, widestGraph, [10, 9]),
};

// ---------- tenths and hundredths ----------

type BaseTen = Extract<StimulusSpec, { kind: 'base-ten' }>;
const decimal = (tens: number, ones: number): BaseTen => ({
  kind: 'base-ten',
  hundreds: 0,
  tens,
  ones,
  wholeIs: 'flat',
});

async function checkDecimal(root: HTMLElement, spec: BaseTen) {
  const pic = pictureIn(root, '.ni-baseten');
  await numeralsLegible(pic, '.ni-baseten__wholetext');
  await expect(pic.querySelectorAll('.ni-baseten__whole .ni-baseten__block')).toHaveLength(1);
  await expect(pic.querySelectorAll('.ni-baseten__block--rod')).toHaveLength(spec.tens);
  await expect(pic.querySelectorAll('.ni-baseten__unit')).toHaveLength(spec.ones);
  const name = nameOf(pic);
  await says(name, spec.tens);
  await says(name, spec.ones);
  // Never the decimal itself.
  await expect(name).not.toMatch(/0?\.\d/);
}

const eightFour = decimal(8, 4);
/** DEC.02.t4 "8 tenths and 4 hundredths": the flat "= 1", 8 rods, 4 small cubes. */
export const TenthsAndHundredths: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={eightFour} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkDecimal(canvasElement, eightFour),
};

const nineNine = decimal(9, 9);
/** The widest: 9 rods and 9 small cubes, in kindergarten mode. */
export const TenthsAndHundredthsWidest: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={nineNine} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => checkDecimal(canvasElement, nineNine),
};

// ---------- the digit a prompt names ----------

const lookAt: StimulusSpec = {
  kind: 'expression',
  expr: { tokens: [{ t: 'num', v: 914086, mark: 5 }] },
};
/** PV.20.t4 "Look at 914,086. What is the 9 worth?": the number, its 9 marked, never 900,000. */
export const DigitMarked: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={lookAt} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => {
    const num = pictureIn(canvasElement, '.ni-expr__num');
    const marks = [...num.querySelectorAll('.ni-expr__mark')];
    await expect(marks.map((m) => m.textContent)).toEqual(['9']);
    const hidden = num.querySelector('.ni-visually-hidden')?.textContent ?? '';
    await expect((num.textContent ?? '').replace(hidden, '').replace(/\D/g, '')).toBe('914086');
    await expect(fontPx(marks[0] as Element)).toBe(fontPx(num));
    // A screen reader hears the number and which digit is marked, never 900,000.
    const read = num.textContent ?? '';
    await expect(read).toMatch(/914,?086/);
    await expect(read).toMatch(/\b9\b.*marked/i);
    await expect(read.replace(/,/g, '')).not.toContain('900000');
    await barUnderDigitOnly(marks[0] as HTMLElement);
  },
};

/**
 * The mark's bar: one rounded bar centred under the marked digit, narrower than it (so never under
 * a comma or a digit beside it), the same for every digit.
 */
async function barUnderDigitOnly(mark: HTMLElement) {
  const bar = getComputedStyle(mark, '::after');
  await expect(bar.content).not.toBe('none');
  await expect(Number.parseFloat(bar.width)).toBeLessThan(mark.getBoundingClientRect().width);
  await expect(Number.parseFloat(bar.borderTopLeftRadius)).toBeGreaterThan(0);
  await expect(getComputedStyle(mark).textDecorationLine).toBe('none');
}

const besideComma: StimulusSpec = {
  kind: 'expression',
  expr: { tokens: [{ t: 'num', v: 997141, mark: 3 }] },
};
/** PV.20.t4 "Look at 997,141. What is the 7 worth?": the 7 just before the comma, its bar its own. */
export const DigitMarkedBesideComma: Story = {
  globals: { ageMode: 'k' },
  render: () => <StimulusView spec={besideComma} maxWidth={640} maxHeight={300} />,
  play: async ({ canvasElement }) => {
    const num = pictureIn(canvasElement, '.ni-expr__num');
    const marks = [...num.querySelectorAll<HTMLElement>('.ni-expr__mark')];
    await expect(marks.map((m) => m.textContent)).toEqual(['7']);
    await barUnderDigitOnly(marks[0] as HTMLElement);
  },
};

// ---------- the two-step bar on the number pad ----------

const twoStep: StimulusSpec = {
  kind: 'bar-model',
  parts: [5, 5, 5, 5],
  whole: null,
  lower: { parts: [18, '?'], whole: null },
};
/**
 * MDA.20.t4 (a 4, b 5, c 18) on the number pad: 4 fives, then 18 of them and "?", and no step
 * numbers, so no "1" or
 * "2" the prompt never says (the answer here is 2).
 */
export const TwoStepBarNoSteps: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <StimulusView spec={twoStep} maxWidth={640} maxHeight={300} barSteps={false} />,
  play: async ({ canvasElement }) => {
    const pic = pictureIn(canvasElement, '.ni-bar');
    await expect(pic.querySelectorAll('.ni-bar__badge')).toHaveLength(0);
    await expect(mentions(pic.textContent ?? '', 2)).toBe(false);
    await expect(mentions(pic.textContent ?? '', 1)).toBe(false);
    // Its name says the bars as drawn, never "bar 2" (the answer).
    const name = nameOf(pic);
    await saysNot(name, 2);
    await says(name, 18);
    // The four baskets of five: "4 parts of 5".
    await says(name, 4);
    await says(name, 5);
  },
};

import { stateChecker } from '@number-island/engine';
import {
  type QuadForm,
  quadAttributes,
  type ResponseValue,
  type ShapeCard,
  type WidgetConfig,
} from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { areaBox, expectFitsArea, inArea } from '../../test-support/areaStory';
import { keyRectsAfterEach } from '../../test-support/evidence';
import { expectTargetGaps, expectTargetSize, spyAudio } from '../../test-support/storyHelpers';
import { findWidget, renderWidget } from '../../test-support/widgetStory';
import type { ConfigFor } from '../types';
import type { WidgetHostProps } from '../WidgetHost';

/**
 * `shape-sort` with grade 3 quadrilaterals (geo.identify `quads3`, GEO.13 and GEO.14, #17 slice
 * 6e): every card is an exact form drawn with its equal-side ticks and square-corner boxes, turned
 * with the shape, and named by those attributes, never by its kind. Configs follow the generator
 * (forms, turns, the four light felts); the responses pass the engine's checkers.
 */

type Config = ConfigFor<'shape-sort'>;

const card = (id: string, form: QuadForm, rotationDeg = 0, scale = 1, color = 'yellow') => {
  const a = quadAttributes(form);
  const c: ShapeCard = {
    id,
    shape: a.kind,
    form,
    rotationDeg,
    scale,
    color,
    props: {
      sides: 4,
      corners: 4,
      rightAngles: a.rightAngles,
      equalSides: a.equalSides,
      parallelPairs: a.parallelPairs,
      curved: false,
      closed: true,
      solid: false,
    },
  };
  return { id, card: c };
};

/** GEO.14.t3: rectangles, rhombuses and squares into three exclusive bins. */
const family: Config = {
  format: 'shape-sort',
  mode: 'sort',
  bigCards: true,
  cards: [
    card('c0', 'square', 45, 1, 'green'),
    card('c1', 'rect-3-2', 0, 1, 'tan'),
    card('c2', 'rhombus-70', 20, 1, 'orange'),
    card('c3', 'square', 0, 1, 'yellow'),
  ],
  bins: [
    {
      id: 'rect',
      label: 'gen.geo.quads.bin.rect-only',
      rule: {
        all: [
          { prop: 'rightAngles', op: '==', value: 4 },
          { prop: 'equalSides', op: '==', value: false },
        ],
      },
    },
    {
      id: 'rhombus',
      label: 'gen.geo.quads.bin.rhombus-only',
      rule: {
        all: [
          { prop: 'rightAngles', op: '==', value: 0 },
          { prop: 'equalSides', op: '==', value: true },
        ],
      },
    },
    {
      id: 'both',
      label: 'gen.geo.quads.bin.both',
      rule: {
        all: [
          { prop: 'rightAngles', op: '==', value: 4 },
          { prop: 'equalSides', op: '==', value: true },
        ],
      },
    },
  ],
};

/** GEO.14.t1: tap every rectangle (a square among the hits; turned and resized cards). */
const findRect: Config = {
  format: 'shape-sort',
  mode: 'find-all',
  bins: null,
  cards: [
    card('c0', 'kite', 300, 1.15, 'orange'),
    card('c1', 'square', 45, 0.85, 'yellow'),
    card('c2', 'rhombus-70', 160, 1, 'green'),
    card('c3', 'rect-3-2', 250, 1.15, 'tan'),
    card('c4', 'trapezoid-iso', 20, 1, 'orange'),
    card('c5', 'quad', 0, 0.85, 'yellow'),
  ],
};

const meta = {
  title: 'Widgets/Shape sort/Grade 3 quadrilaterals',
  args: {
    config: family as WidgetConfig,
    tier: 'pictorial',
    disabled: false,
    onResponse: fn(),
    onInteract: fn(),
  },
  parameters: { ui: { stage: 'centered' } },
  render: renderWidget,
  afterEach: [keyRectsAfterEach('.ni-ssort')],
} satisfies Meta<WidgetHostProps>;

export default meta;
type Story = StoryObj<typeof meta>;

const ROOT = '.ni-ssort';
const pad = (root: HTMLElement, bin: string) =>
  root.querySelector(`[data-bin="${bin}"] > .ni-ssort__pad`) as HTMLElement;
const cardEl = (root: HTMLElement, id: string) =>
  root.querySelector(`.ni-ssort__card[data-id="${id}"]`) as HTMLElement;
const inBin = (root: HTMLElement, bin: string) =>
  [...root.querySelectorAll(`[data-bin="${bin}"] .ni-ssort__card`)].map((e) =>
    e.getAttribute('data-id'),
  );
const lastResponse = (spy: unknown) => {
  const calls = (spy as ReturnType<typeof fn>).mock.calls;
  return calls[calls.length - 1]?.[0] as ResponseValue;
};
/** A card's name holds no kind ("square" only in "square corners"). */
const NAMES = /rectangle|rhombus|kite|trapezoid|quadrilateral|diamond|square(?! corners)/i;

/** Each card's marks: a box per square corner, the ticks its sides call for, turned with it. */
async function expectMarks(root: HTMLElement, config: Config) {
  for (const { id, card: c } of config.cards) {
    const s = c as ShapeCard;
    const svg = cardEl(root, id).querySelector('svg.ni-shape') as SVGSVGElement;
    await expect(svg.querySelectorAll('.ni-shape__box')).toHaveLength(s.props.rightAngles);
    const g = svg.querySelector('g[transform]');
    if (s.rotationDeg) await expect(g?.getAttribute('transform')).toBe(`rotate(${s.rotationDeg})`);
    if (s.rotationDeg) await expect(g?.querySelector('.ni-shape__form-marks')).not.toBeNull();
  }
}

/**
 * The family sort at 960 × 600: one-line bin names at 32 px, attribute names, every mark; the
 * keyboard places the square on its corner in "both", taps place the rest; a tap is silent (the
 * name is what is asked). The response passes sort.byRule.
 */
export const FamilySortLandscapeMin: Story = {
  render: inArea('landscapeMin'),
  parameters: { ui: { audio: spyAudio() } },
  play: async ({ canvasElement, args, parameters }) => {
    const root = await findWidget(canvasElement, ROOT);
    const audio = (parameters as { ui: { audio: ReturnType<typeof spyAudio> } }).ui.audio;
    const labels = [...root.querySelectorAll<HTMLElement>('.ni-ssort__label')];
    await expect(labels.map((l) => l.textContent)).toEqual([
      'only a rectangle',
      'only a rhombus',
      'both',
    ]);
    for (const l of labels) {
      await expect(Number.parseFloat(getComputedStyle(l).fontSize)).toBeGreaterThanOrEqual(32);
      // One line, inside its bin.
      await expect(l.getBoundingClientRect().height).toBeLessThan(32 * 1.5);
      const bin = l.closest('.ni-ssort__bin') as HTMLElement;
      await expect(l.getBoundingClientRect().width).toBeLessThanOrEqual(
        bin.getBoundingClientRect().width,
      );
    }
    await expect(cardEl(root, 'c0')).toHaveAccessibleName(
      'Shape 1: 4 sides, all the same length, 4 square corners',
    );
    await expect(cardEl(root, 'c1')).toHaveAccessibleName(
      'Shape 2: 4 sides, opposite sides the same length, 4 square corners',
    );
    await expect(cardEl(root, 'c2')).toHaveAccessibleName(
      'Shape 3: 4 sides, all the same length, no square corners',
    );
    // One card size everywhere (bigCards); the 96 px floor is asserted on the play screen itself
    // (pierFit, slice 6e), whose fonts and area this story frame does not reproduce.
    const faceOf = (id: string) =>
      (cardEl(root, id).querySelector('svg.ni-shape') as SVGSVGElement).getBoundingClientRect()
        .width;
    const trayFace = faceOf('c1');
    for (const c of root.querySelectorAll('.ni-ssort__card'))
      await expect(c.getAttribute('aria-label') ?? '').not.toMatch(NAMES);
    await expectMarks(root, family);
    await userEvent.click(cardEl(root, 'c3'));
    await expect(audio.say).not.toHaveBeenCalled();
    await userEvent.click(pad(root, 'both'));
    // Keyboard: Enter picks up, arrows move between bins, Enter drops.
    cardEl(root, 'c0').focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(document.activeElement).toBe(pad(root, 'rect')));
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    await waitFor(() => expect(inBin(root, 'both')).toEqual(['c3', 'c0']));
    for (const [id, bin] of [
      ['c1', 'rect'],
      ['c2', 'rhombus'],
    ] as const) {
      await userEvent.click(cardEl(root, id));
      await userEvent.click(pad(root, bin));
    }
    const box = areaBox(canvasElement);
    // Once the moved cards have flown to their bins.
    await waitFor(() =>
      expectFitsArea(box, [...root.querySelectorAll('.ni-ssort__card, .ni-ssort__label')]),
    );
    for (const id of ['c0', 'c1', 'c2', 'c3']) await expect(faceOf(id)).toBeCloseTo(trayFace, 0);
    await expectMarks(root, family);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    const r = lastResponse(args.onResponse);
    const target = {
      cards: family.cards.map((c) => ({ id: c.id, props: { ...(c.card as ShapeCard).props } })),
      bins: (family.bins ?? []).map((b) => ({ id: b.id, rule: b.rule })),
    };
    await expect(
      stateChecker('sort.byRule')?.check(target, (r as { value: Record<string, unknown> }).value),
    ).toBe(true);
  },
};

/**
 * Tap every rectangle at 960 × 600: the square on its corner (drawn smaller) and the turned,
 * larger 3 by 2 rectangle are the hits; Space picks with the keyboard; targets and gaps hold.
 */
export const FindRectanglesLandscapeMin: Story = {
  args: { config: findRect as WidgetConfig },
  render: inArea('landscapeMin'),
  play: async ({ canvasElement, args }) => {
    const root = await findWidget(canvasElement, ROOT);
    const cards = [...root.querySelectorAll('.ni-ssort__card')];
    for (const c of cards) await expectTargetSize(c, 'g1-up');
    await expectTargetGaps(cards);
    for (const c of cards) await expect(c.getAttribute('aria-label') ?? '').not.toMatch(NAMES);
    await expect(cardEl(root, 'c5')).toHaveAccessibleName(
      'Shape 6: 4 sides, no two the same length, no square corners',
    );
    await expectMarks(root, findRect);
    cardEl(root, 'c1').focus();
    await userEvent.keyboard(' ');
    await userEvent.click(cardEl(root, 'c3'));
    await expect(cardEl(root, 'c1')).toHaveAttribute('aria-pressed', 'true');
    await expectFitsArea(areaBox(canvasElement), cards);
    await userEvent.click(within(root).getByRole('button', { name: 'Check' }));
    await expect(lastResponse(args.onResponse)).toEqual({
      kind: 'state',
      value: { ids: ['c1', 'c3'] },
    });
  },
};

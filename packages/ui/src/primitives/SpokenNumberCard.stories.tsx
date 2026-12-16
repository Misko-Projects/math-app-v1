import type { CountPic, SpokenCard } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { HomeButton } from './presets';
import { SpeechBubble } from './SpeechBubble';
import { SpokenNumberCard } from './SpokenNumberCard';

// K27 (#240): the numbers a prompt says, beside the speaker in the play screen's top bar, while the
// prompt's words are not on screen. One story per token kind, the widest cards in a bar, and text
// mode (no card). The play screen itself (apps/web `PlayItemScreen`) is measured in its fit test.

const num = (v: number, extra: object = {}) => ({ t: 'num', v, ...extra }) as const;
const sign = (v: '+' | '−' | '×' | '=' | '?' | '>' | '<') => ({ t: 'sign', v }) as const;

/** The play screen's top bar: Home, the speaker bubble and the card, 96 px tall. */
function Bar({ card }: { card: SpokenCard }) {
  return (
    <header
      className="flex min-h-24 w-[912px] items-center gap-4"
      data-testid="story-bar"
      style={{ background: 'var(--color-sky-light, #c8d8e6)', padding: '0 0' }}
    >
      <HomeButton onPress={() => {}} />
      <div className="flex min-w-0 flex-1 items-center self-stretch">
        <SpeechBubble say="game.guide.welcome" tail="left" />
        <SpokenNumberCard card={card} />
      </div>
    </header>
  );
}

const meta = {
  title: 'Primitives/SpokenNumberCard',
  component: Bar,
  parameters: { ui: { textLabels: false } },
} satisfies Meta<typeof Bar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The card: named by what it shows, on one line, not a button, numerals at the floor or more. */
async function expectCard(canvasElement: HTMLElement, name: string) {
  const card = await waitFor(() => {
    const el = canvasElement.querySelector<HTMLElement>('[data-spoken-card]');
    if (!el) throw new Error('no card yet');
    return el;
  });
  await expect(card).toHaveAccessibleName(name);
  await expect(within(card).queryByRole('button')).toBeNull();
  await expect(card.closest('button')).toBeNull();
  const lines = [...card.querySelectorAll<HTMLElement>('.ni-spoken__line')];
  if (card.querySelector('.ni-spoken__pic')) {
    // A count's card: every numeral, sign and picture on the card's one centre line (#240).
    const box = card.getBoundingClientRect();
    const mid = box.top + box.height / 2;
    for (const el of card.querySelectorAll('.ni-spoken__num, .ni-spoken__sign, .ni-spoken__pic')) {
      const r = el.getBoundingClientRect();
      await expect(Math.abs(r.top + r.height / 2 - mid)).toBeLessThanOrEqual(1);
    }
  } else {
    const bottoms = new Set(lines.map((l) => Math.round(l.getBoundingClientRect().bottom)));
    await expect(bottoms.size).toBe(1);
  }
  for (const n of card.querySelectorAll<HTMLElement>('.ni-spoken__num')) {
    await expect(Number.parseFloat(getComputedStyle(n).fontSize)).toBeGreaterThanOrEqual(34);
  }
  const bar = canvasElement.querySelector<HTMLElement>('[data-testid="story-bar"]');
  if (bar) {
    const b = bar.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    await expect(c.top - b.top).toBeGreaterThanOrEqual(8);
    await expect(b.bottom - c.bottom).toBeGreaterThanOrEqual(8);
    await expect(b.height).toBe(96);
    await expect(c.height).toBeLessThanOrEqual(80);
    const bubble = bar.querySelector('.ni-bubble')?.getBoundingClientRect();
    if (bubble) await expect(Math.round(c.left - bubble.right)).toBe(12);
  }
  return card;
}

export const WidestNumbers: Story = {
  args: { card: { tokens: [num(587236), num(100000)] } },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '587,236 100,000');
    // Two numbers with no sign between them are kept apart by a stitch.
    await expect(card.querySelectorAll('.ni-spoken__sep')).toHaveLength(1);
  },
};

export const Num: Story = {
  args: { card: { tokens: [num(4.07, { places: 2 }), num(5826, { mark: 2 })] } },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '4.07 5,826, The 8 is marked.');
    await expect(card.querySelector('.ni-expr__mark')?.textContent).toBe('8');
  },
};

export const Move: Story = {
  args: {
    card: {
      tokens: [
        { t: 'move', v: -60 },
        { t: 'move', v: 15, unit: 'min' },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '−60 Add 15 minutes');
    const ways = [...card.querySelectorAll<HTMLElement>('.ni-spoken__move')].map(
      (m) => m.dataset.way,
    );
    await expect(ways).toEqual(['back', 'on']);
    await expect(card.querySelector('[data-pic="clock"]')).not.toBeNull();
    // Each hop is bold and centred over its own number, the clock beside it.
    for (const m of card.querySelectorAll<HTMLElement>('.ni-spoken__move')) {
      const hop = m.querySelector('.ni-spoken__hop')?.getBoundingClientRect();
      const n = m.querySelector('.ni-spoken__num')?.getBoundingClientRect();
      if (!hop || !n) throw new Error('a move without its hop or number');
      await expect(Math.abs(hop.left + hop.width / 2 - (n.left + n.width / 2))).toBeLessThan(1);
      await expect(hop.bottom).toBeLessThanOrEqual(n.top + 1);
      // The hop button's solid arc, drawn at least 3 px wide.
      const arc = m.querySelector<SVGGraphicsElement>('.ni-spoken__arc');
      const svg = arc?.ownerSVGElement;
      if (!arc || !svg) throw new Error('a hop without its arc');
      await expect(getComputedStyle(arc).strokeDasharray).toBe('none');
      const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      await expect(
        Number.parseFloat(getComputedStyle(arc).strokeWidth) * scale,
      ).toBeGreaterThanOrEqual(3);
    }
    // The clock face about the numerals' cap height.
    const fontPx = Number.parseFloat(
      getComputedStyle(card.querySelector('.ni-spoken__num') as Element).fontSize,
    );
    const clock = card.querySelector('[data-pic="clock"]')?.getBoundingClientRect();
    await expect(clock?.width ?? 0).toBeGreaterThanOrEqual(fontPx * 0.6);
  },
};

export const Money: Story = {
  args: {
    card: {
      tokens: [
        { t: 'money', cents: 79, style: 'cents' },
        { t: 'money', cents: 195, style: 'dollars' },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '79¢ $1.95');
    // The tray's silver coin (a quarter), never a copper one.
    await expect(card.querySelectorAll('[data-coin="quarter"]')).toHaveLength(2);
    // A little over the numerals' cap height, with 6 px of felt above and below it.
    const fontPx = Number.parseFloat(
      getComputedStyle(card.querySelector('.ni-spoken__num') as Element).fontSize,
    );
    const c = card.getBoundingClientRect();
    for (const coin of card.querySelectorAll('[data-coin="quarter"]')) {
      const r = coin.getBoundingClientRect();
      await expect(r.width).toBeGreaterThanOrEqual(fontPx * 0.8);
      await expect(r.top - c.top).toBeGreaterThanOrEqual(15);
      await expect(c.bottom - r.bottom).toBeGreaterThanOrEqual(15);
    }
  },
};

export const Time: Story = {
  args: {
    card: {
      tokens: [
        { t: 'time', h: 10, m: 10 },
        { t: 'time', h: 10, m: 55 },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    await expectCard(canvasElement, '10:10 10:55');
  },
};

export const Count: Story = {
  args: {
    card: {
      tokens: [
        { t: 'count', v: 4, pic: 'rectangle' },
        { t: 'count', v: 2, pic: 'square' },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '4 rectangles, 2 squares');
    const pics = [...card.querySelectorAll<SVGElement>('[data-pic]')];
    await expect(pics.map((p) => p.dataset.pic)).toEqual(['rectangle', 'square']);
    // The pieces in the puzzle grid's own felt, the same gap from each numeral.
    await expect(pics.map((p) => p.querySelector('rect')?.getAttribute('fill'))).toEqual([
      'var(--piece-rectangle)',
      'var(--piece-square)',
    ]);
    const gaps = pics.map((p) => {
      const n = p.parentElement?.querySelector('.ni-spoken__num')?.getBoundingClientRect();
      return Math.round(p.getBoundingClientRect().left - (n?.right ?? 0));
    });
    await expect(gaps[0]).toBe(gaps[1]);
  },
};

export const Sign: Story = {
  args: { card: { tokens: [num(10), sign('+'), sign('?'), sign('='), num(100)] } },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '10 + ? = 100');
    // An equation stays one piece: no stitch inside it.
    await expect(card.querySelectorAll('.ni-spoken__sep')).toHaveLength(0);
    // The same gap on each side of the "?".
    const signs = [...card.querySelectorAll('.ni-spoken__sign')].map((s) =>
      s.getBoundingClientRect(),
    );
    const nums = [...card.querySelectorAll('.ni-spoken__num')].map((n) =>
      n.getBoundingClientRect(),
    );
    const q = signs[1];
    if (!q) throw new Error('no "?"');
    await expect(
      Math.abs(q.left - (signs[0]?.right ?? 0) - ((signs[2]?.left ?? 0) - q.right)),
    ).toBeLessThan(1);
    await expect(
      Math.abs((signs[0]?.left ?? 0) - (nums[0]?.right ?? 0) - (q.left - (signs[0]?.right ?? 0))),
    ).toBeLessThan(1);
  },
};

/**
 * #240: a count's pictures, each at least the numerals' cap height with strokes of 2.5 px or more,
 * 6 px after its numeral; returns them in order.
 */
async function expectPics(card: HTMLElement, pics: string[]) {
  const svgs = [...card.querySelectorAll<SVGSVGElement>('svg[data-pic]')];
  await expect(svgs.map((p) => p.dataset.pic)).toEqual(pics);
  const fontPx = Number.parseFloat(
    getComputedStyle(card.querySelector('.ni-spoken__num') as Element).fontSize,
  );
  for (const svg of svgs) {
    const r = svg.getBoundingClientRect();
    await expect(Math.max(r.width, r.height)).toBeGreaterThanOrEqual(fontPx * 0.65);
    const scale = r.width / svg.viewBox.baseVal.width;
    for (const el of svg.querySelectorAll<SVGGraphicsElement>('path, rect, ellipse')) {
      const w = Number.parseFloat(getComputedStyle(el).strokeWidth) * scale;
      if (getComputedStyle(el).stroke !== 'none') await expect(w).toBeGreaterThanOrEqual(2.5);
    }
    const n = svg.parentElement?.querySelector('.ni-spoken__num')?.getBoundingClientRect();
    await expect(Math.round(r.left - (n?.right ?? 0))).toBe(6);
  }
  return svgs;
}

const count = (v: number, pic: CountPic) => ({ t: 'count', v, pic }) as const;

/** fraction-cut: "Cut it into 8 equal parts. Then fill 8 parts." An empty and a filled wedge. */
export const Parts: Story = {
  args: { card: { tokens: [count(8, 'part'), count(8, 'filled')] } },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '8 equal parts, fill 8 parts');
    await expectPics(card, ['part', 'filled']);
  },
};

/** shape-sort: a side, a side as long as the others, a square corner, a flat face. */
export const SidesCornersFaces: Story = {
  args: {
    card: {
      tokens: [count(6, 'side'), count(4, 'same-side'), count(4, 'corner')],
    },
  },
  play: async ({ canvasElement }) => {
    const card = await expectCard(
      canvasElement,
      '6 sides, 4 sides the same length, 4 square corners',
    );
    await expectPics(card, ['side', 'same-side', 'corner']);
  },
};

export const Faces: Story = {
  args: { card: { tokens: [count(2, 'face')] } },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '2 flat faces');
    await expectPics(card, ['face']);
  },
};

/** area-tiles: "3 rows and 4 columns" at its widest; the column, the tallest picture, fits 80 px. */
export const RowsAndColumns: Story = {
  args: { card: { tokens: [count(4, 'row'), count(5, 'column')] } },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '4 rows, 5 columns');
    const [row, column] = await expectPics(card, ['row', 'column']);
    const r = row?.getBoundingClientRect();
    const c = column?.getBoundingClientRect();
    // A row lies across, a column stands up: never one for the other.
    await expect((r?.width ?? 0) > (r?.height ?? 0) * 1.8).toBe(true);
    await expect((c?.height ?? 0) > (c?.width ?? 0) * 1.8).toBe(true);
  },
};

/** array-build and equal-groups: a number after rows or groups is how many in each, never the product. */
export const RowsAndGroups: Story = {
  args: { card: { tokens: [count(5, 'group'), num(9), sign('='), num(45)] } },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '5 groups of 9 = 45');
    await expectPics(card, ['group']);
  },
};

export const RowsOf: Story = {
  args: { card: { tokens: [count(5, 'row'), num(5)] } },
  play: async ({ canvasElement }) => {
    await expectCard(canvasElement, '5 rows of 5');
  },
};

/** array-build's garden: "a garden of 24 squares", a garden square beside the number. */
export const GardenSquares: Story = {
  args: { card: { tokens: [count(24, 'tile')] } },
  play: async ({ canvasElement }) => {
    const card = await expectCard(canvasElement, '24 squares');
    await expectPics(card, ['tile']);
  },
};

/** Text mode: the bubble shows the prompt's words (they carry the numerals) and there is no card. */
export const TextMode: Story = {
  args: { card: { tokens: [num(587236), num(100000)] } },
  parameters: { ui: { textLabels: true } },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('.ni-bubble__text')).not.toBeNull());
    await expect(canvasElement.querySelector('[data-spoken-card]')).toBeNull();
  },
};

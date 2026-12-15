import type { SpokenCard } from '@number-island/shared';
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
  const bottoms = new Set(lines.map((l) => Math.round(l.getBoundingClientRect().bottom)));
  await expect(bottoms.size).toBe(1);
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
    const card = await expectCard(canvasElement, '−60 +15');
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
      const arc = m.querySelector<SVGElement>('.ni-spoken__arc');
      if (arc)
        await expect(Number.parseFloat(getComputedStyle(arc).strokeWidth)).toBeGreaterThanOrEqual(
          2.5,
        );
    }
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
    const card = await expectCard(canvasElement, '4 2');
    const pics = [...card.querySelectorAll<SVGElement>('[data-pic]')];
    await expect(pics.map((p) => p.dataset.pic)).toEqual(['rectangle', 'square']);
    // The pieces in the puzzle grid's own felt, the same gap from each numeral.
    await expect(pics.map((p) => p.querySelector('rect')?.getAttribute('fill'))).toEqual([
      'var(--color-sunshine)',
      'var(--color-shallows)',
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

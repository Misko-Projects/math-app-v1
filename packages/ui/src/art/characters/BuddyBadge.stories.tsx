import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { BuddyWithBadge } from './BuddyBadge';
import type { PebblingSpec } from './pebbling';

/**
 * Art Gallery: the mastery badge on each of the seven starter buddies (05 §5, §10). The rosette is
 * pinned at the buddy's lower front corner and never covers its face (eyes, mouth or cheeks).
 * The specs are the starters of residents.yaml (`starterBuddy: true`).
 */
const STARTERS: { id: string; spec: PebblingSpec }[] = [
  { id: 'nib', spec: { species: 'hermit-crab', palette: 'coral', number: 1 } },
  { id: 'tuck', spec: { species: 'snail', palette: 'leaf', number: 2 } },
  { id: 'bimi', spec: { species: 'seal', palette: 'sun', number: 3 } },
  { id: 'wim', spec: { species: 'puffin', palette: 'sky', number: 4 } },
  { id: 'seela', spec: { species: 'seahorse', palette: 'sea', number: 5 } },
  { id: 'kesi', spec: { species: 'crab', palette: 'sand', number: 2 } },
  { id: 'fig', spec: { species: 'starfish', palette: 'wood', number: 4 } },
];

const meta = {
  title: 'Art Gallery/Characters/Buddy badge',
  parameters: { ui: { stage: 'padded' } },
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-end' }}>
      {STARTERS.map((s) => (
        <div key={s.id} data-starter={s.id}>
          <BuddyWithBadge spec={s.spec} size={190} />
        </div>
      ))}
    </div>
  ),
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Box = { left: number; top: number; right: number; bottom: number };
const overlaps = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The rosette's drawn disc and tails (inset from its square box), never on a face part. */
export const AllSevenStarters: Story = {
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll('[data-starter]');
    await expect(cells.length).toBe(7);
    for (const cell of cells) {
      const badge = cell.querySelector('[data-part="badge"]') as SVGElement;
      const r = badge.getBoundingClientRect();
      // The petals reach 3/64 to 61/64 across and 3/64 down; the tails end at the bottom.
      const drawn = {
        left: r.left + r.width * 0.05,
        top: r.top + r.height * 0.05,
        right: r.right - r.width * 0.05,
        bottom: r.bottom,
      };
      const face = cell.querySelectorAll(
        '[data-part="eye"], [data-part="mouth"], [data-part="cheeks"]',
      );
      await expect(face.length).toBeGreaterThan(0);
      for (const part of face) {
        const p = part.getBoundingClientRect();
        await expect(
          overlaps(drawn, p),
          `${cell.getAttribute('data-starter')}: the badge covers its ${part.getAttribute('data-part')}`,
        ).toBe(false);
      }
    }
  },
};

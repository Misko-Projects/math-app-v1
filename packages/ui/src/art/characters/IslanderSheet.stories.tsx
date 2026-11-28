import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { FELT_SCENE, PALETTE } from '../../tokens/tokens';
import { Guide } from '../guides/Guide';
import { Pebbling, type PebblingProps } from './Pebbling';
import type { PebblingPalette, PebblingSpecies } from './pebbling';

/**
 * The islanders as the home shows them (felt slice 6): each on the home's lower sea band, at the
 * size the request card draws it (112 px) and at 2x, beside the two guides. Every shipped species
 * and family look is here, so a sheet capture shows the whole cast at its largest drawn size.
 */
const meta: Meta = {
  title: 'Art Gallery/Characters/Islander sheet',
  parameters: { layout: 'fullscreen' },
};
export default meta;

type Row = { label: string } & Pick<PebblingProps, 'species' | 'palette' | 'number' | 'family'>;

const row = (
  label: string,
  species: PebblingSpecies,
  palette: PebblingPalette,
  number: number,
  family?: PebblingProps['family'],
): Row => ({ label, species, palette, number, family });

/** The whole shipped cast: every species and family look, in a palette the game data uses. */
const LOOK_ROWS: readonly Row[] = [
  row('Ten Turtles, 30 (sea)', 'turtle', 'sea', 30, 'tens'),
  row('Ten Turtles, 50 (sun)', 'turtle', 'sun', 50, 'tens'),
  row('Ten Turtles, 60 (leaf)', 'turtle', 'leaf', 60, 'tens'),
  row('Ten Turtles, 80 (sky)', 'turtle', 'sky', 80, 'tens'),
  row('Ten Turtle + seal, 13', 'seal', 'leaf', 13, 'tens'),
  row('Seal, 3 (sun)', 'seal', 'sun', 3),
  row('Seal, 8 (sky)', 'seal', 'sky', 8),
  row('Crab, 6 (wood)', 'crab', 'wood', 6),
  row('Crab, 2 (sand)', 'crab', 'sand', 2),
  row('Hermit crab, 1 (coral)', 'hermit-crab', 'coral', 1),
  row('Snail, 2 (leaf)', 'snail', 'leaf', 2),
  row('Starfish, 5 (sun)', 'starfish', 'sun', 5),
  row('Puffin, 7 (sunshine)', 'puffin', 'sunshine', 7),
  row('Seahorse, 5 (sea)', 'seahorse', 'sea', 5),
  row('Seahorse, 9 (coral)', 'seahorse', 'coral', 9),
  row('Whale, 4 (sea)', 'whale', 'sea', 4),
  row('Clockfish, 6 (sea)', 'clockfish', 'sea', 6, 'clock'),
  row('Coin Clam, 25 (sunshine)', 'clam', 'sunshine', 25, 'coin'),
  row('Half-Crab, 1/2 (coral)', 'crab', 'coral', 0.5, 'fraction'),
  row('Hundred Whale, 100 (sea)', 'whale', 'sea', 100, 'hundreds'),
];

function Sheet({ rows, scale }: { rows: readonly Row[]; scale: number }) {
  return (
    <div
      style={{
        background: FELT_SCENE.day['sea-band-deep'],
        padding: 16,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 16 * scale,
        alignItems: 'flex-end',
      }}
      data-testid="islander-sheet"
    >
      <figure style={{ margin: 0 }}>
        <Guide guide="shelly" height={120 * scale} />
      </figure>
      <figure style={{ margin: 0 }}>
        <Guide guide="22" height={120 * scale} />
      </figure>
      {rows.map((r) => (
        <figure key={r.label} style={{ margin: 0, textAlign: 'center' }}>
          <Pebbling
            species={r.species}
            palette={r.palette}
            number={r.number}
            family={r.family}
            pose="idle"
            size={112 * scale}
          />
          <figcaption
            style={{
              color: PALETTE.ink,
              background: PALETTE.paper,
              font: '12px sans-serif',
              marginTop: 4,
              padding: '0 4px',
            }}
          >
            {r.label}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export const LookCheck: StoryObj = {
  render: () => (
    <div data-reduced-motion="true">
      <Sheet rows={LOOK_ROWS} scale={1} />
      <Sheet rows={LOOK_ROWS} scale={2} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('svg[data-pebbling]').length).toBe(
      LOOK_ROWS.length * 2,
    );
    // No seam comes within 0.35 of a pitch of a ten-frame's bed (nothing dashed beside the maths).
    for (const critter of canvasElement.querySelectorAll<SVGGElement>('[data-critter]')) {
      const bed = critter.querySelector<SVGRectElement>('[data-part="ten-frame"] > rect');
      if (!bed) continue;
      const b = bed.getBoundingClientRect();
      const pitch = (b.width * 22) / 122;
      const r = b.height * 0.36;
      for (const seam of critter.querySelectorAll<SVGPathElement>('[data-part="seam"]')) {
        const m = seam.getScreenCTM();
        if (!m) continue;
        const len = seam.getTotalLength();
        for (let s = 0; s <= len; s += 2) {
          const p = seam.getPointAtLength(s);
          const x = m.a * p.x + m.c * p.y + m.e;
          const y = m.b * p.x + m.d * p.y + m.f;
          // Distance from the point to the bed's rounded rectangle.
          const dx = Math.max(Math.abs(x - (b.left + b.width / 2)) - (b.width / 2 - r), 0);
          const dy = Math.max(Math.abs(y - (b.top + b.height / 2)) - (b.height / 2 - r), 0);
          const d = Math.hypot(dx, dy) - r;
          await expect(d, critter.getAttribute('data-critter') ?? '').toBeGreaterThanOrEqual(
            0.35 * pitch - 0.5,
          );
        }
      }
    }
  },
};

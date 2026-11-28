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
export const LOOK_ROWS: readonly Row[] = [
  row('Ten Turtles, 30 (sea)', 'turtle', 'sea', 30, 'tens'),
  row('Ten Turtles, 50 (sun)', 'turtle', 'sun', 50, 'tens'),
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
          <figcaption style={{ color: PALETTE.cloud, font: '12px sans-serif', marginTop: 4 }}>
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
  },
};

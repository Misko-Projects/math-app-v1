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

/** The look-check three, plus a Ten Turtle row of several and a teen. */
export const LOOK_ROWS: readonly Row[] = [
  row('Ten Turtles, 30 (Tenley)', 'turtle', 'sea', 30, 'tens'),
  row('Ten Turtles, 50', 'turtle', 'sea', 50, 'tens'),
  row('Ten Turtle + seal friend, 13 (Wendle)', 'seal', 'leaf', 13, 'tens'),
  row('Seal, 7 (Bimi)', 'seal', 'sun', 7),
  row('Seal, 4 (Ottie)', 'seal', 'sky', 4),
  row('Crab, 6 (Kesi)', 'crab', 'sand', 6),
  row('Crab, 3 (Hobb)', 'crab', 'wood', 3),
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

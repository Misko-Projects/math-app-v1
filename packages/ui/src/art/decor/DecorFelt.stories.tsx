import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { FELT_SCENE, feltColor } from '../../tokens/tokens';
import { DECOR, DECOR_IDS, type DecorId, DecorPiece, DecorSvg } from '.';
import type { DecorGround } from './felt';

/**
 * Felt decor (slice 7): every piece at its two tiers. On the map a piece is drawn in the felt scene
 * at the home's scale (0.29 px per unit at 960 × 600, a plot is 29 px; 0.54 at 1280 × 800) on
 * sand and on grass, as a silhouette with one lift for the layer; in the tray it is the 60 px
 * appliqué picture on its paper button, with grain and a stitched seam.
 */

const MAP_SCALES = [
  { label: 'map 960', px: 0.29 },
  { label: 'map 1280', px: 0.54 },
] as const;

function MapCell({ id, px, ground }: { id: DecorId; px: number; ground: DecorGround }) {
  const v = DECOR[id].viewBox;
  const pad = 14;
  const w = v.w + 2 * pad;
  const h = v.h + 2 * pad;
  return (
    <svg
      className="ni-art ni-felt-scene"
      viewBox={`${v.x - pad} ${v.y - pad} ${w} ${h}`}
      width={Math.round(w * px)}
      height={Math.round(h * px)}
      style={{ ['--felt-u' as string]: (1 / px).toFixed(3), display: 'block' }}
      aria-hidden="true"
      data-map-cell={`${id}:${ground}`}
    >
      <rect
        x={v.x - pad}
        y={v.y - pad}
        width={w}
        height={h}
        fill={ground === 'sand' ? feltColor('sand') : FELT_SCENE.day.grass}
      />
      <g className="ni-decor-map">
        <DecorPiece id={id} ground={ground} />
      </g>
    </svg>
  );
}

function Sheet({ ids }: { ids: readonly DecorId[] }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
        gap: 12,
        padding: 16,
        background: 'var(--color-paper)',
      }}
    >
      {ids.map((id) => (
        <figure
          key={id}
          data-cell={id}
          style={{
            gridColumn: DECOR[id].footprint[0] > 1 ? 'span 2' : undefined,
            margin: 0,
            display: 'flex',
            alignItems: 'flex-end',
            gap: 10,
            padding: 8,
            borderRadius: 14,
            background: 'var(--color-horizon)',
          }}
        >
          {MAP_SCALES.map((m) => (
            <div key={m.label} style={{ display: 'flex', gap: 4, alignItems: 'flex-end' }}>
              <MapCell id={id} px={m.px} ground="sand" />
              <MapCell id={id} px={m.px} ground="grass" />
            </div>
          ))}
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: 18,
              background: 'var(--color-paper)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 'none',
            }}
          >
            <DecorSvg id={id} size={60} />
          </div>
          <figcaption style={{ fontSize: 11, color: 'var(--color-ink)', width: 54 }}>
            {id}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

const meta = {
  title: 'Art Gallery/Decor in felt',
  parameters: { layout: 'fullscreen', controls: { disable: true } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The six pieces of the look check (a tree, a shore piece, a built thing, flowers, a lamp, an umbrella). */
export const LookCheckSix: Story = {
  render: () => (
    <Sheet
      ids={['palm-tree', 'tide-pool', 'windmill', 'tulip-patch', 'lamp-post', 'beach-umbrella']}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-map-cell]').length).toBe(24);
  },
};

/**
 * The tray as decorate mode draws it (apps/web DecorTray: 80 px paper buttons 12 px apart, a 60 px
 * picture each, ring sand-deep when spare, leaf when placed, sunshine in hand) over the felt sea.
 */
export const TrayStrip: Story = {
  render: () => {
    const ids: DecorId[] = [
      'palm-tree',
      'tide-pool',
      'windmill',
      'tulip-patch',
      'lamp-post',
      'beach-umbrella',
    ];
    const rings = ['sand-deep', 'leaf', 'sunshine', 'sand-deep', 'sand-deep', 'leaf'];
    return (
      <div
        className="ni-art ni-felt-scene"
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 12,
          padding: 28,
          background: 'var(--felt-sea)',
        }}
      >
        {ids.map((id, i) => (
          <div
            key={id}
            data-tray-item={id}
            style={{
              width: 80,
              height: 80,
              borderRadius: 18,
              background: 'var(--color-paper)',
              boxShadow: `0 0 0 4px var(--color-${rings[i]}), var(--shadow-soft)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <DecorSvg id={id} size={60} />
          </div>
        ))}
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-tray-item] svg').length).toBe(6);
  },
};

/** Every decoration at its map and tray sizes. */
export const EveryPiece: Story = {
  render: () => <Sheet ids={DECOR_IDS} />,
  play: async ({ canvasElement }) => {
    // No grey ground ellipse and no gloss anywhere: nothing is drawn see-through but the glows.
    const faded = [...canvasElement.querySelectorAll('[data-decor] [opacity]')].filter(
      (e) => !e.closest('[data-glow]'),
    );
    await expect(faded.map((e) => e.closest('[data-decor]')?.getAttribute('data-decor'))).toEqual(
      [],
    );
  },
};

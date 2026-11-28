import type { DecorDef } from '@number-island/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DecorLayer from './DecorLayer';
import type { DecorItem } from './rules';

// Felt slice 7: placed decor is felt in the scene's own palette (no `ni-art` pin), with one lift
// for the whole layer, and each piece's edge rule follows the ground under it.
const piece = (id: string, pos: [number, number]): DecorItem => ({
  instanceId: `${id}-1`,
  def: { id, art: `decor/${id}`, footprint: [1, 1] } as unknown as DecorDef,
  pos,
});

describe('the decor layer on the felt island', () => {
  it('draws in the scene palette with one lift for the layer', () => {
    const html = renderToStaticMarkup(
      <DecorLayer items={[]} selected={null} terrain={new Map()} />,
    );
    expect(html).toMatch(/<g data-layer="decor" class="ni-decor-map">/);
    expect(html).not.toMatch(/ni-art/);
  });

  it('gives each piece the edge rule of the ground it stands on', () => {
    const terrain = new Map([
      ['2,3', 'grass' as const],
      ['4,3', 'sand' as const],
      ['5,3', 'meadow' as const],
      ['6,3', 'rock' as const],
    ]);
    const html = renderToStaticMarkup(
      <DecorLayer
        items={[
          piece('palm-tree', [2, 3]),
          piece('tide-pool', [4, 3]),
          piece('round-bush', [5, 3]),
          piece('rock-pile', [6, 3]),
        ]}
        selected={null}
        terrain={terrain}
      />,
    );
    const grounds = [...html.matchAll(/data-decor="([a-z-]+)"[^>]*data-ground="(\w+)"/g)].map(
      (m) => `${m[1]}:${m[2]}`,
    );
    expect(grounds.sort()).toEqual([
      'palm-tree:grass',
      'rock-pile:sand',
      'round-bush:grass',
      'tide-pool:sand',
    ]);
  });
});

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Sky } from './Sky';

describe('felt sky (slice 5)', () => {
  it('draws its clouds in the scene’s own units, so every stitch is the same thread', () => {
    const html = renderToStaticMarkup(
      createElement(
        'svg',
        null,
        createElement(Sky, { width: 1400, horizon: 120, lighting: 'day' }),
      ),
    );
    // --felt-u is set for the scene's scale: a scale transform under it would thin a stitch.
    // Every cloud and the sun carry a fine stitch, and the cloud bank its own.
    expect(html.match(/class="ni-felt-stitch ni-felt-fine"/g)?.length).toBe(4);
    expect(html.match(/class="ni-felt-stitch"/g)?.length).toBe(1);
    expect(html).not.toMatch(/transform="[^"]*scale/);
  });
});

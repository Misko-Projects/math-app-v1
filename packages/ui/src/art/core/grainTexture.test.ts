import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { GrainTile } from './GrainTile';
import { createTexture } from './grainTexture';

/** A texture whose loads the test ends by hand. */
function byHand() {
  const loads: { ok: () => void; fail: () => void }[] = [];
  const texture = createTexture(
    () =>
      new Promise<void>((resolve, reject) => {
        loads.push({ ok: () => resolve(), fail: () => reject(new Error('404')) });
      }),
  );
  return { texture, loads };
}
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('the felt texture is drawn only once it has loaded (#390)', () => {
  it('is not asked for until a drawing needs it, then shows in every drawing', async () => {
    const { texture, loads } = byHand();
    expect(loads).toHaveLength(0);
    expect(texture.usable()).toBe(false);
    const drawings = [vi.fn(), vi.fn()];
    for (const drawing of drawings) texture.subscribe(drawing);
    expect(loads, 'one request for all of them').toHaveLength(1);
    expect(texture.usable()).toBe(false);
    loads[0]?.ok();
    await settled();
    expect(texture.usable()).toBe(true);
    for (const drawing of drawings) expect(drawing).toHaveBeenCalledOnce();
    texture.subscribe(vi.fn());
    expect(loads, 'not asked for again').toHaveLength(1);
  });

  it('stays out when it fails, and the next drawing asks again', async () => {
    const { texture, loads } = byHand();
    const first = vi.fn();
    texture.subscribe(first);
    loads[0]?.fail();
    await settled();
    expect(texture.usable()).toBe(false);
    expect(first).not.toHaveBeenCalled();
    expect(loads, 'a failure alone never asks again').toHaveLength(1);
    texture.subscribe(vi.fn());
    expect(loads).toHaveLength(2);
    loads[1]?.ok();
    await settled();
    expect(texture.usable()).toBe(true);
    expect(first, 'a drawing already on screen gets it too').toHaveBeenCalledOnce();
  });

  it('is taken out again when a drawing cannot show it after all', async () => {
    const { texture, loads } = byHand();
    const drawing = vi.fn();
    texture.subscribe(drawing);
    loads[0]?.ok();
    await settled();
    texture.failed();
    expect(texture.usable()).toBe(false);
    expect(drawing).toHaveBeenCalledTimes(2);
  });

  it('leaves alone a drawing that is gone', async () => {
    const { texture, loads } = byHand();
    const drawing = vi.fn();
    texture.subscribe(drawing)();
    loads[0]?.ok();
    await settled();
    expect(drawing).not.toHaveBeenCalled();
  });

  it('is in static markup, which nothing can load it for', () => {
    const html = renderToStaticMarkup(createElement(GrainTile, { size: 96 }));
    expect(html).toMatch(/^<image href="[^"]*felt-grain[^"]*" width="96" height="96"/);
  });
});

describe('every felt drawing takes the texture through <GrainTile>', () => {
  const root = fileURLToPath(new URL('../../../../../', import.meta.url));
  const files = ['packages/ui/src', 'apps/web/src'].flatMap((dir) =>
    readdirSync(`${root}${dir}`, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .map((f) => `${dir}/${f.replaceAll('\\', '/')}`),
  );
  const using = (what: RegExp) =>
    files.filter((f) => what.test(readFileSync(`${root}${f}`, 'utf8'))).sort();

  it('no other file draws an SVG <image> or imports the texture', () => {
    expect(files.length).toBeGreaterThan(300);
    // A bare <image> shows the browser's broken-image icon when its file does not load.
    expect(using(/<image\s/)).toEqual(['packages/ui/src/art/core/GrainTile.tsx']);
    expect(using(/from '[^']*felt-grain\.webp'/)).toEqual([
      'packages/ui/src/art/core/GrainTile.tsx',
    ]);
  });
});

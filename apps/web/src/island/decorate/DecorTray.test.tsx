import type { DecorDef } from '@number-island/shared';
import { DECOR_IDS } from '@number-island/ui';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DecorTray, { TRAY_ICON } from './DecorTray';
import type { DecorItem } from './rules';

// The decor tray: every piece's picture sits inside its 80 px button, in a 60 × 60 box with an
// even margin, with its proportions kept (a tall windmill, lamp, palm or kite is fitted by its
// height). Read from the drawn markup: the picture's width and its viewBox.
const item = (id: string): DecorItem => ({
  instanceId: `${id}-1`,
  def: { id, art: `decor/${id}`, footprint: [1, 1] } as unknown as DecorDef,
  pos: null,
});

describe('the decor tray', () => {
  it('fits every piece in the icon box, proportions kept', () => {
    const html = renderToStaticMarkup(
      <DecorTray
        items={DECOR_IDS.map(item)}
        selected={null}
        width={DECOR_IDS.length * 92}
        onSelect={() => {}}
        onPutAway={() => {}}
        onDone={() => {}}
      />,
    );
    const pictures = [
      ...html.matchAll(
        /data-decor-item="([^"]+)-1"[^>]*>\s*<svg[^>]*?viewBox="([^"]+)"[^>]*?width="([^"]+)"/g,
      ),
    ];
    expect(pictures.map((m) => m[1])).toEqual([...DECOR_IDS]);
    const tooBig: string[] = [];
    for (const [, id, viewBox, width] of pictures) {
      const [, , w, h] = (viewBox ?? '').split(' ').map(Number) as [number, number, number, number];
      const drawnW = Number(width);
      const drawnH = (drawnW * h) / w;
      if (drawnW > TRAY_ICON + 0.01 || drawnH > TRAY_ICON + 0.01)
        tooBig.push(`${id} ${drawnW.toFixed(1)} × ${drawnH.toFixed(1)}`);
      // Each piece fills the box one way: no piece is drawn smaller than it has to be.
      expect(Math.max(drawnW, drawnH)).toBeCloseTo(TRAY_ICON, 1);
    }
    expect(tooBig).toEqual([]);
  });
});

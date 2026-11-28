import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DecorLayer from './DecorLayer';

// Felt slice 5: the island scene is felt, the decor is redrawn in a later slice. Placed decor keeps
// the palette it is drawn for (the legacy art palette, `.ni-art`), as in its tray picture.
describe('the decor layer on the felt island', () => {
  it('pins the decor palette on its own group', () => {
    const html = renderToStaticMarkup(<DecorLayer items={[]} selected={null} />);
    expect(html).toMatch(/<g data-layer="decor" class="ni-art">/);
  });
});

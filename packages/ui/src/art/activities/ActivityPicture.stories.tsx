import { ITEM_FORMATS } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { picturesOffRule } from '../../test-support/pictureInk';
import { ActivityPicture } from './ActivityPicture';

/**
 * Art Gallery: what a request has the child do (#363), one picture per item format, as a request
 * card's ticket draws it beside the place's emblem.
 */
const meta = {
  title: 'Art Gallery/Activities',
  parameters: { layout: 'padded' },
} satisfies Meta;
export default meta;

type Story = StoryObj<typeof meta>;

function Sheet({ size }: { size: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, max-content)', gap: 16 }}>
      {ITEM_FORMATS.map((format) => (
        <figure key={format} style={{ margin: 0, width: 96, textAlign: 'center' }}>
          <span
            data-format={format}
            style={{
              display: 'inline-block',
              width: size,
              height: size,
              background: 'var(--color-cloud)',
            }}
          >
            <ActivityPicture format={format} />
          </span>
          <figcaption style={{ fontSize: 12 }}>{format}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/** How many colours a picture paints, fills and strokes together (four and its felt edge's). */
function colours(svg: SVGSVGElement) {
  const all = new Set<string>();
  for (const n of svg.querySelectorAll('path, ellipse, circle, rect')) {
    const s = getComputedStyle(n);
    if (s.fill !== 'none' && s.fill !== '') all.add(s.fill);
    if (s.stroke !== 'none' && s.stroke !== '') all.add(s.stroke);
  }
  return all.size;
}

/**
 * The emblems' rules at the smallest size a card draws them (30 px): each fills at least 70 % of
 * its box on its longer side, centred within 1 px, nothing painted past it, no line under 2.5 px,
 * at most four colours and one felt edge.
 */
export const Smallest: Story = {
  render: () => <Sheet size={30} />,
  play: async ({ canvasElement }) => {
    const pictures = [...canvasElement.querySelectorAll<HTMLElement>('[data-format]')].map(
      (el) => ({
        name: el.dataset.format ?? '',
        svg: el.querySelector('svg'),
        minStroke: 2.5,
      }),
    );
    await expect(pictures).toHaveLength(ITEM_FORMATS.length);
    const off = picturesOffRule(pictures);
    for (const { name, svg } of pictures)
      if (svg && colours(svg) > 5) off.push(`${name}: ${colours(svg)} colours`);
    await expect(off).toEqual([]);
  },
};

/** Three times as large, to judge the drawings by. */
export const Large: Story = { render: () => <Sheet size={90} /> };

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { inkBox } from '../core/inkBox';
import { BuildingArtView } from './BuildingArt';
import { BUILDING_DESIGN, type BuildingArtId } from './design';
import { PLACE_INK, PlaceTag } from './placeTag';

/** The air between a tag's drawn building and the inner edge of its stitch, in px (`.ni-place-tag`). */
const PLACE_AIR = 3;

/**
 * Art Gallery: a request card's place tag (#34), every workshop and the Practice Pier at levels
 * 1–3: the whole building on a felt tag whose width follows it, centred, inside its stitch (#36).
 */
const meta = {
  title: 'Art Gallery/Place tags',
  parameters: { layout: 'padded' },
} satisfies Meta;
export default meta;

type Story = StoryObj<typeof meta>;

const IDS = Object.keys(PLACE_INK) as BuildingArtId[];
const STAGES = [1, 2, 3] as const;

export const Tags: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, auto)', gap: 8 }}>
      {IDS.flatMap((id) =>
        STAGES.map((stage) => (
          <PlaceTag
            key={`${id}-${stage}`}
            art={`building/${id}`}
            stage={stage}
            data-tag={`${id}@${stage}`}
          />
        )),
      )}
    </div>
  ),
  play: async ({ canvasElement }) => {
    // Every tag draws its whole building, centred on the tag within 1 px, its drawn box at least
    // PLACE_AIR px inside the dashed stitch (whose inner edge is 10 px in from the tag's outside);
    // the tag is 56 px high and 56 to 104 px wide (#36).
    const off: string[] = [];
    for (const tag of canvasElement.querySelectorAll<HTMLElement>('[data-tag]')) {
      const art = tag.querySelector('svg [data-part="art"]');
      await expect(art).not.toBeNull();
      const ink = inkBox(art as Element);
      if (!ink) {
        off.push(`${tag.dataset.tag}: nothing drawn`);
        continue;
      }
      const t = tag.getBoundingClientRect();
      const air =
        Math.min(ink.left - t.left, t.right - ink.right, ink.top - t.top, t.bottom - ink.bottom) -
        10;
      const dx = (ink.left + ink.right) / 2 - (t.left + t.width / 2);
      const dy = (ink.top + ink.bottom) / 2 - (t.top + t.height / 2);
      if (
        air < PLACE_AIR - 0.5 ||
        Math.abs(dx) > 1 ||
        Math.abs(dy) > 1 ||
        t.height !== 56 ||
        t.width < 56 ||
        t.width > 104
      )
        off.push(
          `${tag.dataset.tag}: ${t.width}x${t.height}, air ${air.toFixed(1)}, centre ${dx.toFixed(1)},${dy.toFixed(1)}`,
        );
    }
    await expect(off).toEqual([]);
  },
};

/**
 * The tag shows `PLACE_INK`, what each drawing covers. A drawing changed in the
 * kit is measured here again: its ink must lie within 2 scene units of its box on every side, or
 * the tag would cut it wrongly (update `PLACE_INK` from this story's numbers).
 */
export const InkBoxesMatchTheArt: Story = {
  render: () => (
    <div>
      {IDS.flatMap((id) =>
        STAGES.map((stage) => (
          <div
            key={`${id}-${stage}`}
            data-ink={`${id}@${stage}`}
            style={{ display: 'inline-block' }}
          >
            <BuildingArtView id={id} stage={stage} size={BUILDING_DESIGN[id].viewBox.w} />
          </div>
        )),
      )}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const off: string[] = [];
    for (const el of canvasElement.querySelectorAll<HTMLElement>('[data-ink]')) {
      const [id, n] = (el.dataset.ink as string).split('@') as [BuildingArtId, string];
      const svg = el.querySelector('svg') as SVGSVGElement;
      const s = svg.getBoundingClientRect();
      const vb = BUILDING_DESIGN[id].viewBox;
      const k = vb.w / s.width;
      const ink = inkBox(svg.querySelector('[data-part="art"]') as Element);
      const stored = PLACE_INK[id]?.[Number(n) - 1];
      if (!ink || !stored) {
        off.push(`${id}@${n}: nothing drawn or no box`);
        continue;
      }
      const measured = [
        (ink.left - s.left) * k + vb.x,
        (ink.top - s.top) * k + vb.y,
        (ink.right - s.left) * k + vb.x,
        (ink.bottom - s.top) * k + vb.y,
      ];
      if (measured.some((v, i) => Math.abs(v - (stored[i] as number)) > 2))
        off.push(`${id}@${n}: [${measured.map(Math.round).join(', ')}]`);
    }
    await expect(off).toEqual([]);
  },
};

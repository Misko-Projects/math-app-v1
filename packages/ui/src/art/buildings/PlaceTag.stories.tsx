import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { inkBox } from '../core/inkBox';
import { BuildingArtView } from './BuildingArt';
import { BUILDING_DESIGN, type BuildingArtId } from './design';
import { PLACE_INK, PlaceTagArt } from './placeTag';

/**
 * Art Gallery: a request card's place tag (#34), every workshop and the Practice Pier at levels
 * 1–3: the middle of the building through a felt disc, as large as reads at 56 px.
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
          <span
            key={`${id}-${stage}`}
            className="ni-place-tag"
            data-tag={`${id}@${stage}`}
            style={{ width: 56, height: 56 }}
          >
            <PlaceTagArt art={`building/${id}`} stage={stage} size={50} />
          </span>
        )),
      )}
    </div>
  ),
  play: async ({ canvasElement }) => {
    // Every tag draws its building, cut to the disc.
    for (const tag of canvasElement.querySelectorAll('[data-tag]')) {
      await expect(tag.querySelector('svg [data-part="art"]')).not.toBeNull();
    }
  },
};

/**
 * The tag's crop is worked out from `PLACE_INK`, what each drawing covers. A drawing changed in the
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

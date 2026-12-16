import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { picturesOffRule } from '../../test-support/pictureInk';
import { BuildingArtView } from './BuildingArt';
import { BUILDING_DESIGN, type BuildingArtId } from './design';
import { PLACE_EMBLEMS, PlaceEmblem } from './placeEmblems';
import { PlaceTag } from './placeTag';

/**
 * Art Gallery: a request card's place tag (#34): each workshop's and the Practice Pier's emblem
 * (#36), one thing the child sees at that place, on a square felt tag inside its stitch.
 */
const meta = {
  title: 'Art Gallery/Place tags',
  parameters: { layout: 'padded' },
} satisfies Meta;
export default meta;

type Story = StoryObj<typeof meta>;

const IDS = Object.keys(PLACE_EMBLEMS) as BuildingArtId[];

function Tags() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, auto)', gap: 8 }}>
      {IDS.map((id) => (
        <PlaceTag key={id} art={`building/${id}`} data-tag={id} />
      ))}
    </div>
  );
}

/** How many colours an emblem paints, fills and strokes together (four and its felt edge's). */
function colours(svg: SVGSVGElement) {
  const all = new Set<string>();
  for (const n of svg.querySelectorAll('path, ellipse, circle, rect, polygon, polyline, line')) {
    const s = getComputedStyle(n);
    if (s.fill !== 'none' && s.fill !== '') all.add(s.fill);
    if (s.stroke !== 'none' && s.stroke !== '') all.add(s.stroke);
  }
  return all.size;
}

/**
 * The rules, at the size the child sees (a 56 px tag beside 72 px buttons, a 68 px one in
 * kindergarten): all 14 places have an emblem; every tag is the same square; its emblem's box lies
 * 13 px inside the tag (3 px inside the stitch); the emblem fills at least 70 % of that box on its
 * longer side, centred within 1 px, nothing painted past it, no line under 2.5 px, at most four
 * colours and one felt edge.
 */
async function expectRules(root: HTMLElement, side: number) {
  const tags = [...root.querySelectorAll<HTMLElement>('[data-tag]')];
  await expect(tags.map((t) => t.dataset.tag)).toEqual(IDS);
  await expect(IDS).toHaveLength(14);
  const off: string[] = [];
  for (const tag of tags) {
    const t = tag.getBoundingClientRect();
    const svg = tag.querySelector('svg') as SVGSVGElement;
    const b = svg.getBoundingClientRect();
    const inset = [b.left - t.left, t.right - b.right, b.top - t.top, t.bottom - b.bottom];
    if (Math.abs(t.width - side) > 0.5 || Math.abs(t.height - side) > 0.5)
      off.push(`${tag.dataset.tag}: tag ${t.width}x${t.height}`);
    if (inset.some((v) => Math.abs(v - 13) > 0.5))
      off.push(`${tag.dataset.tag}: box inset ${inset.map((v) => v.toFixed(1)).join(',')}`);
    if (colours(svg) > 5) off.push(`${tag.dataset.tag}: ${colours(svg)} colours`);
  }
  off.push(
    ...picturesOffRule(
      tags.map((t) => ({ name: t.dataset.tag ?? '', svg: t.querySelector('svg'), minStroke: 2.5 })),
    ),
  );
  await expect(off).toEqual([]);
}

/** From grade 1: 72 px buttons, 56 px tags, 30 px emblems. */
export const Grades: Story = {
  globals: { ageMode: 'g1-up' },
  render: () => <Tags />,
  play: ({ canvasElement }) => expectRules(canvasElement, 56),
};

/** Kindergarten: 88 px buttons, 68 px tags, 42 px emblems. */
export const Kindergarten: Story = {
  globals: { ageMode: 'k' },
  render: () => <Tags />,
  play: ({ canvasElement }) => expectRules(canvasElement, 68),
};

/**
 * A sheet to judge them by: each place's tag at its real size, its emblem eight times as large,
 * and the building it stands for (level 3) at 0.6 px per scene unit, as the island draws it on a
 * 1180 × 820 tablet.
 */
export const Sheet: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, auto)', gap: 16 }}>
      {IDS.map((id) => (
        <div key={id} data-sheet={id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <PlaceTag art={`building/${id}`} />
          <span
            data-big=""
            style={{ width: 240, height: 240, display: 'block', background: 'var(--color-cloud)' }}
          >
            <PlaceEmblem id={id} />
          </span>
          <BuildingArtView id={id} stage={3} size={BUILDING_DESIGN[id].viewBox.w * 0.6} />
        </div>
      ))}
    </div>
  ),
};

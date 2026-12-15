import type { ComponentProps, CSSProperties } from 'react';
import { BuildingArtView } from './BuildingArt';
import { BUILDING_IDS, type BuildingArtId } from './design';

type Ink = readonly [left: number, top: number, right: number, bottom: number];

/**
 * What a workshop's drawing (and the Practice Pier's) really covers at stages 1, 2 and 3, in scene
 * units around its anchor. Measured in the browser; `PlaceTag.stories` measures the art again and
 * fails when a drawing no longer matches its box here.
 */
export const PLACE_INK: Readonly<Partial<Record<BuildingArtId, readonly [Ink, Ink, Ink]>>> = {
  'road-crew': [
    [-101, -77, 97, -2],
    [-101, -102, 97, 2],
    [-101, -178, 97, 2],
  ],
  'lantern-grove': [
    [-93, -115, 90, -3],
    [-93, -145, 90, -3],
    [-93, -210, 90, -3],
  ],
  'ten-boat-dock': [
    [-132, -77, 149, 26],
    [-132, -101, 149, 26],
    [-155, -160, 149, 26],
  ],
  'treasure-beach': [
    [-101, -74, 97, 1],
    [-101, -100, 108, 1],
    [-101, -158, 108, 1],
  ],
  'brick-factory': [
    [-99, -133, 91, -3],
    [-104, -151, 91, -3],
    [-104, -166, 91, -3],
  ],
  'garden-terraces': [
    [-97, -103, 97, -7],
    [-97, -109, 97, -7],
    [-97, -166, 97, -7],
  ],
  bakery: [
    [-69, -89, 50, -8],
    [-91, -89, 86, -6],
    [-91, -139, 86, -6],
  ],
  market: [
    [-95, -77, 85, -5],
    [-93, -75, 92, -5],
    [-93, -152, 92, -5],
  ],
  'clock-tower': [
    [-46, -175, 57, 28],
    [-46, -262, 57, 28],
    [-46, -288, 57, 28],
  ],
  'builders-yard': [
    [-89, -119, 93, -2],
    [-98, -136, 109, -2],
    [-98, -149, 109, -2],
  ],
  'weigh-station': [
    [-102, -98, 107, -6],
    [-102, -182, 96, -5],
    [-102, -214, 96, -2],
  ],
  'rhythm-orchard': [
    [-98, -129, 97, -5],
    [-95, -156, 93, -4],
    [-95, -156, 93, -4],
  ],
  'puzzle-tower': [
    [-35, -219, 35, -26],
    [-36, -259, 36, -26],
    [-36, -298, 52, -23],
  ],
  'practice-pier': [
    [-96, -53, 99, 29],
    [-96, -87, 107, 29],
    [-96, -115, 107, 29],
  ],
};

/** The building a place art id draws (`building/<id>`), if the kit has it. */
export function placeArtId(art: string): BuildingArtId | undefined {
  const id = art.startsWith('building/') ? art.slice('building/'.length) : art;
  return (BUILDING_IDS as readonly string[]).includes(id) ? (id as BuildingArtId) : undefined;
}

/** What a place's tag shows of the scene: its ink box, in scene units (null: none known). */
export function placeCrop(art: string, stage: 1 | 2 | 3) {
  const id = placeArtId(art);
  const ink = id ? PLACE_INK[id]?.[stage - 1] : undefined;
  if (!ink) return null;
  const [l, t, r, b] = ink;
  return { x: l, y: t, w: r - l, h: b - t };
}

/**
 * A place's tag for a request card (#34): its whole building (the drawing's ink box, never a crop
 * of its middle), centred, on felt in the bubble's own outline and stitch. The tag's width follows
 * the building's shape, so a wide one is drawn as large as a squarish one (#36): `.ni-place-tag`
 * sizes both from the button size and `--place-ratio`. Nothing when the kit has no ink box for it.
 */
export function PlaceTag({
  art,
  stage,
  ...rest
}: { art: string; stage: 1 | 2 | 3 } & Omit<ComponentProps<'span'>, 'children' | 'style'>) {
  const id = placeArtId(art);
  const crop = placeCrop(art, stage);
  if (!id || !crop) return null;
  return (
    <span
      {...rest}
      className="ni-place-tag"
      style={{ '--place-ratio': crop.w / crop.h } as CSSProperties}
    >
      <BuildingArtView id={id} stage={stage} crop={crop} />
    </span>
  );
}

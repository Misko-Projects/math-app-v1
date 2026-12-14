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

/**
 * How much of the tag's round window the drawing's diagonal spans: the whole building, every corner
 * of what it draws inside the circle with a little air (3 px in a 50 px window), centred. Never a
 * crop of its middle: a cut building reads as a larger picture than its disc (#36).
 */
export const PLACE_FIT = 0.88;

/** The building a place art id draws (`building/<id>`), if the kit has it. */
export function placeArtId(art: string): BuildingArtId | undefined {
  const id = art.startsWith('building/') ? art.slice('building/'.length) : art;
  return (BUILDING_IDS as readonly string[]).includes(id) ? (id as BuildingArtId) : undefined;
}

/** The square of the scene a place tag shows, in scene units (null: the art has no ink box). */
export function placeCrop(art: string, stage: 1 | 2 | 3) {
  const id = placeArtId(art);
  const ink = id ? PLACE_INK[id]?.[stage - 1] : undefined;
  if (!ink) return null;
  const [l, t, r, b] = ink;
  const side = Math.hypot(r - l, b - t) / PLACE_FIT;
  return { x: (l + r) / 2 - side / 2, y: (t + b) / 2 - side / 2, w: side, h: side };
}

/**
 * A place's building for a request card's tag (#34): the whole drawing, `size` px square, centred
 * on what is drawn and inside the round window (`PLACE_FIT`). A building without an ink box is
 * drawn whole.
 */
export function PlaceTagArt({ art, stage, size }: { art: string; stage: 1 | 2 | 3; size: number }) {
  const id = placeArtId(art);
  if (!id) return null;
  return (
    <BuildingArtView
      id={id}
      stage={stage}
      size={size}
      crop={placeCrop(art, stage) ?? undefined}
      style={{ flex: 'none' }}
    />
  );
}

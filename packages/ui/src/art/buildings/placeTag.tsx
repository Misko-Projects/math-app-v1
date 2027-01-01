import type { ComponentProps, ReactNode } from 'react';
import { BUILDING_IDS, type BuildingArtId } from './design';
import { PLACE_EMBLEMS, PlaceEmblem } from './placeEmblems';

/** The building a place art id draws (`building/<id>`), if the kit has it. */
export function placeArtId(art: string): BuildingArtId | undefined {
  const id = art.startsWith('building/') ? art.slice('building/'.length) : art;
  return (BUILDING_IDS as readonly string[]).includes(id) ? (id as BuildingArtId) : undefined;
}

/** The place an art id names, when the kit has an emblem for it (null: no tag). */
export function placeEmblemId(art: string): BuildingArtId | null {
  const id = placeArtId(art);
  return id && PLACE_EMBLEMS[id] ? id : null;
}

/**
 * A place's tag for a request card (#34): the place's emblem (#36, one thing the child sees there
 * on the island, the same at every stage), centred on a square felt tag in the bubble's own
 * outline and stitch. Nothing when the kit has no emblem for it. Decorative: the card's name
 * ends with the place's name. With `activity` (what the request has the child do, 05 §2) the tag is
 * a ticket: that picture, a seam, then the place's emblem.
 */
export function PlaceTag({
  art,
  activity,
  ...rest
}: { art: string; activity?: ReactNode } & Omit<ComponentProps<'span'>, 'children' | 'style'>) {
  const id = placeEmblemId(art);
  if (!id) return null;
  return (
    <span {...rest} className="ni-place-tag" data-ticket={activity ? '' : undefined}>
      {activity ? (
        <>
          {activity}
          <span className="ni-place-tag__seam" />
        </>
      ) : null}
      <PlaceEmblem id={id} />
    </span>
  );
}

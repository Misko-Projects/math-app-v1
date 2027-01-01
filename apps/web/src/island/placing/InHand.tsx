// What is in hand, as a picture beside the guide's line about it (#285): the decoration as the tray
// shows it, or the new building.

import type { BuildingDef } from '@number-island/shared';
import { BuildingArtView, buildingArtFor, decorArtFor } from '@number-island/ui';
import type { ComponentProps } from 'react';
import { InkFit } from '../book/InkFit';
import { trayIconWidth } from '../decorate/DecorTray';
import type { DecorItem } from '../decorate/rules';

/** The room for the picture, each way: the tray's. */
const SIZE = 60;

export default function InHand({ thing }: { thing: BuildingDef | DecorItem | null }) {
  if (!thing) return null;
  if ('def' in thing) {
    const Icon = decorArtFor(thing.def.art);
    return Icon ? (
      <span className="flex shrink-0" data-testid="in-hand">
        <Icon size={trayIconWidth(thing.def.art)} />
      </span>
    ) : null;
  }
  if (!buildingArtFor(thing.art)) return null;
  const id = thing.art.replace(/^building\//, '') as ComponentProps<typeof BuildingArtView>['id'];
  return (
    <InkFit className="shrink-0" fitKey={id}>
      <span className="flex" style={{ width: SIZE, height: SIZE }} data-testid="in-hand">
        <BuildingArtView id={id} stage={1} style={{ width: SIZE, height: SIZE }} />
      </span>
    </InkFit>
  );
}

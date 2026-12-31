// Several buildings moved at once, for free, when moving one is not enough to give a building a
// place (05 §6 "Rearranging the island", 06 §2; #359). It opens from the card of that building and is
// the Move screen's sibling (`MoveFrame`): the same map, words, panel and keys.
//
// The map shows the island as it will be after all the moves, with every old and new place at once
// (three or more come in one after another, `MoveMap`); the panel shows the building that gets a place. The tick moves them all, the cross and the house
// leave. While the search runs the map is the island as it is, and the tick is off. What happens
// when is `rearrangeState.ts`.

import type { BuildingId, ChildProfile, CollectionState, IslandState } from '@number-island/shared';
import { BigButton, IconButton, icons } from '@number-island/ui';
import { type ReactNode, useMemo, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { buildingName } from '../building/rules';
import { decorItems } from '../decorate/rules';
import { AwayPanel, HelpedPanel, MoveFrame, OkayKey } from './MoveFrame';
import type { Moving } from './MoveMap';
import { canRearrange, planOf, rearrangeLines } from './rearrangeState';
import { allMoved, samePlot } from './rules';
import { useRearrange } from './useRearrange';

export function RearrangeScreen({
  child,
  forBuilding,
  tray,
  island: live,
  collection,
  onOne,
  onClose,
}: {
  child: ChildProfile;
  /** The building that has no place. */
  forBuilding: BuildingId;
  /** The Decorate button's picture: where a decoration waits that has no place now. */
  tray: ReactNode;
  island: IslandState;
  collection: CollectionState;
  /** Moving one building is enough now, on this island: the Move screen's work. */
  onOne: (written: Promise<unknown> | null, island: IslandState) => void;
  onClose: (written: Promise<unknown> | null) => void;
}) {
  const { gameData } = useAppServices().content.store;
  const { state, home, rearrange, saying, replay, speak } = useRearrange(
    live,
    collection,
    forBuilding,
    { one: onOne, close: onClose },
  );
  const { island, found, done } = state;
  const plan = planOf(state);
  // The decorations as they will stand after the moves.
  const decor = useMemo(
    () => decorItems(gameData, done ? island : allMoved(island, plan), collection),
    [gameData, island, collection, plan, done],
  );
  const moving = (done?.moves ?? plan).flatMap(({ instanceId, from, to }): Moving[] => {
    const b = island.buildings[instanceId];
    if (!b) return [];
    if (samePlot(b.plot, to)) return [{ instanceId, plot: null, to }];
    return !done && samePlot(b.plot, from) ? [{ instanceId, plot: from, to }] : [];
  });
  const step = done ? 'done' : (found?.kind ?? 'search');
  const over = done !== null || found?.kind === 'place' || found?.kind === 'none';
  const def = gameData.buildings.find((b) => b.id === forBuilding);
  const news = saying === 'ui.move.all.again';
  /** How often the child has asked to hear it again: the moves are shown again too. */
  const [replays, setReplays] = useState(0);

  return (
    <MoveFrame
      child={child}
      island={island}
      decor={decor}
      moving={moving}
      shown={`${state.search} ${replays}`}
      testId="rearrange-screen"
      step={step}
      ready
      focus={`${step} ${canRearrange(state)}`}
      lines={news ? ['ui.move.all.again'] : rearrangeLines(state)}
      onReplay={() => {
        setReplays((n) => n + 1);
        replay();
      }}
      onHome={home}
    >
      {(portrait) => (
        <>
          {done && done.away.length > 0 ? (
            <AwayPanel away={done.away} decor={decor} tray={tray} />
          ) : def ? (
            <HelpedPanel
              def={def}
              gets={done !== null || found?.kind === 'plan' || found?.kind === 'place'}
              named={saying === 'ui.move.all.room' || saying === 'ui.move.all.place'}
              portrait={portrait}
              onPress={() => speak([buildingName(def.id)])}
            />
          ) : null}
          <div className="ni-move__both">
            {over ? (
              <OkayKey onPress={home} />
            ) : (
              <>
                <IconButton
                  label="ui.btn.close"
                  icon={<icons.CloseIcon />}
                  onPress={home}
                  data={{ 'data-testid': 'rearrange-no' }}
                />
                <span className="ni-move__yes" data-testid="rearrange-yes" data-first="">
                  <BigButton
                    label="ui.move.all.yes"
                    icon={<icons.CheckIcon tone={canRearrange(state) ? 'light' : undefined} />}
                    tone="leaf"
                    disabled={!canRearrange(state)}
                    onPress={rearrange}
                  />
                </span>
              </>
            )}
          </div>
        </>
      )}
    </MoveFrame>
  );
}

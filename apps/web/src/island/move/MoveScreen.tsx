// The Move screen (05 §6 "Moving a building", 06 §2; #358): a family moves a building that stands,
// for free. Loaded when it is first opened, from the Build sheet. It lies over the island as the
// Collection Book does, so the home goes on behind it and leaving is one press at every step.
//
// - Choose: the buildings as picture keys, on pages. The ones whose move gives a building without a
//   place one stand first and carry a tick; a building with no other place is pale in a dashed
//   edge, and says so when it is tapped.
// - Look: the map shows the building at its old and at its new place (`MoveMap`). The arrows step
//   through the places the island offers; the tick moves it; the cross goes back to the buildings.
//   For a repair a panel shows the building that gets a place, and it stands out as it is named.
// - Done: the building where it stands now, and the decorations that went back to the tray.
//
// What happens when is `state.ts`; the map and the keys stay where they are at every step.

import type { BuildingId, ChildProfile } from '@number-island/shared';
import { BigButton, IconButton, icons, SheetPager, useNarrationText } from '@number-island/ui';
import { type ReactNode, useMemo, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { useCollection, useIsland } from '@/data/hooks';
import { buildingName } from '../building/rules';
import { decorItems } from '../decorate/rules';
import { AwayPanel, BuildingPicture, HelpedPanel, MoveFrame, OkayKey, Sign } from './MoveFrame';
import { RearrangeScreen } from './RearrangeScreen';
import { movedTo, samePlot } from './rules';
import { canLook, canMove, madeRoomFor, shownLines, wanted } from './state';
import { buildingsKey } from './survey';
import { useMove } from './useMove';

/** Building keys on a page: four rows of three, in portrait two rows of six. */
export const KEYS_ON_PAGE = 12;
export interface MoveScreenProps {
  child: ChildProfile;
  /** Opened from the card of this building, which has no place: only what makes room for it. */
  forBuilding: BuildingId | null;
  /** Moving one building is not enough for it: several at once (`RearrangeScreen`, #359). */
  all: boolean;
  /** The Decorate button's picture: where a decoration waits that has no place now. */
  tray: ReactNode;
  /**
   * The screen is over; `limit`: the time limit ended it, or kept it closed (05 §8). `changed`: the
   * buildings stand differently since it opened, by a move or by a sync, or will when it settles.
   */
  onClose: (limit: boolean, changed: Promise<unknown> | null) => void;
}

export default function MoveScreen(props: MoveScreenProps) {
  const island = useIsland();
  const collection = useCollection();
  return island && collection ? (
    <Screens {...props} island={island} collection={collection} />
  ) : null;
}

type Known = {
  island: NonNullable<ReturnType<typeof useIsland>>;
  collection: NonNullable<ReturnType<typeof useCollection>>;
};

/** The screen that moves one building, or the one that moves several: each hands over to the other. */
function Screens({ all, onClose, island: live, ...rest }: MoveScreenProps & Known) {
  const { child, forBuilding, tray, collection } = rest;
  const [several, setSeveral] = useState(all);
  // A refused write knows the island before the live one does: it is used until that one changes.
  const [ahead, setAhead] = useState({ of: live, island: live });
  const island = ahead.of === live ? ahead.island : live;
  const props = { ...rest, island };
  const [opened] = useState(() => buildingsKey(island));
  const written = useRef<Promise<unknown> | null>(null);
  const handOver = (to: boolean) => (last: Promise<unknown> | null, on: typeof island) => {
    written.current = last ?? written.current;
    setAhead({ of: live, island: on });
    setSeveral(to);
  };
  const close = (limit: boolean, last: Promise<unknown> | null) => {
    // A move counts from its press: this screen may close before it hears that the island changed.
    const synced = buildingsKey(island) !== opened;
    onClose(limit, last ?? written.current ?? (synced ? Promise.resolve() : null));
    // Opened from the Build sheet, which has closed: the focus goes back to that sheet's button.
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>('[data-testid="build-open"]')?.focus(),
    );
  };
  return several && forBuilding ? (
    <RearrangeScreen
      child={child}
      forBuilding={forBuilding}
      tray={tray}
      island={island}
      collection={collection}
      onOne={handOver(false)}
      onClose={(last) => close(false, last)}
    />
  ) : (
    <Screen {...props} onClose={close} onAll={(last) => handOver(true)(last, island)} />
  );
}

function Screen({
  child,
  forBuilding,
  tray,
  onClose,
  onAll,
  island,
  collection,
}: Omit<MoveScreenProps, 'all'> &
  Known & {
    /** Moving one building is not enough for `forBuilding` any more. */
    onAll: (written: Promise<unknown> | null) => void;
  }) {
  const { content } = useAppServices();
  const { gameData } = content.store;
  const text = useNarrationText();
  const { state, send, move, saying, replay, speak } = useMove(island, collection, forBuilding, {
    close: onClose,
    all: onAll,
  });
  const { chosen, to, lost, writing, done, keys, places } = state;
  const step = done ? 'done' : chosen && (to || lost) ? 'look' : 'choose';
  const [page, setPage] = useState(0);

  // Opened after the limit it shows nothing until it is known that there is something to repair.
  const ready = keys !== null || state.limit !== 'before';
  // The decorations as they would stand with the building at its new place.
  const decor = useMemo(
    () =>
      decorItems(
        gameData,
        chosen && to ? movedTo(island, chosen.instanceId, to) : island,
        collection,
      ),
    [gameData, island, collection, chosen, to],
  );

  const defOf = (id: string) => gameData.buildings.find((b) => b.id === id);
  const lines = shownLines(state);
  const helped = step === 'look' ? defOf(madeRoomFor(state) ?? '') : undefined;
  const pages = Math.max(1, Math.ceil((keys?.length ?? 0) / KEYS_ON_PAGE));
  const at = Math.min(page, pages - 1);
  const shown = keys?.slice(at * KEYS_ON_PAGE, (at + 1) * KEYS_ON_PAGE) ?? [];
  const first = shown.find((id) => island.buildings[id]);
  const inHand = chosen ? island.buildings[chosen.instanceId] : undefined;
  const moved = done ? island.buildings[done.instanceId] : undefined;

  return (
    <MoveFrame
      child={child}
      island={island}
      decor={decor}
      moving={
        inHand && chosen && step === 'look'
          ? [{ instanceId: chosen.instanceId, plot: inHand.plot, to }]
          : done && moved && samePlot(moved.plot, done.to)
            ? [{ instanceId: done.instanceId, plot: null, to: done.to }]
            : []
      }
      testId="move-screen"
      step={step}
      ready={ready}
      focus={`${step} ${lost} ${writing !== null} ${keys === null}`}
      lines={lines}
      onReplay={replay}
      onHome={() => send({ type: 'home' })}
    >
      {(portrait) =>
        step === 'choose' ? (
          <>
            <ul className="ni-move__tray" aria-label={text('ui.move.pick')}>
              {shown.map((id) => {
                const b = island.buildings[id];
                const def = b && defOf(b.buildingId);
                // Gone since the keys were shown: its key stays empty, the others where they are.
                if (!b || !def) return <li key={id} />;
                const none = places[id]?.length === 0;
                const mends = wanted(state, id);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      className="ni-move__key"
                      aria-label={text(buildingName(def.id))}
                      aria-disabled={none || undefined}
                      data-first={id === first ? '' : undefined}
                      data-move={id}
                      data-state={none ? 'none' : mends ? 'mends' : 'free'}
                      data-waits={chosen?.instanceId === id || undefined}
                      onClick={() => send({ type: 'choose', instanceId: id })}
                    >
                      <BuildingPicture art={def.art} level={b.level} size={64} />
                      {mends ? <Sign /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
            {pages > 1 ? (
              <div className="ni-move__pager">
                <SheetPager at={at} pages={pages} onPage={setPage} testId="move-page" />
              </div>
            ) : null}
          </>
        ) : (
          <>
            {helped ? (
              <HelpedPanel
                def={helped}
                named={saying === 'ui.move.room'}
                portrait={portrait}
                onPress={() => speak([buildingName(helped.id)])}
              />
            ) : done && done.away.length > 0 ? (
              <AwayPanel away={done.away} decor={decor} tray={tray} />
            ) : null}
            <div className="ni-move__act">
              {done ? (
                <OkayKey onPress={() => send({ type: 'home' })} />
              ) : (
                <>
                  <IconButton
                    label="ui.move.prev"
                    icon={<icons.BackIcon />}
                    disabled={!canLook(state)}
                    onPress={() => send({ type: 'look', by: -1 })}
                    data={{ 'data-testid': 'move-prev' }}
                  />
                  <IconButton
                    label="ui.move.next"
                    icon={<icons.ArrowIcon />}
                    disabled={!canLook(state)}
                    onPress={() => send({ type: 'look', by: 1 })}
                    data={{ 'data-testid': 'move-next', 'data-first': to ? undefined : '' }}
                  />
                  <IconButton
                    label="ui.btn.close"
                    icon={<icons.CloseIcon />}
                    onPress={() => send({ type: 'back' })}
                    data={{ 'data-testid': 'move-back' }}
                  />
                  <span
                    className="ni-move__yes"
                    data-testid="move-yes"
                    data-first={to ? '' : undefined}
                  >
                    <BigButton
                      label="ui.move.yes"
                      icon={<icons.CheckIcon tone="light" />}
                      tone="leaf"
                      disabled={!canMove(state)}
                      onPress={move}
                    />
                  </span>
                </>
              )}
            </div>
          </>
        )
      }
    </MoveFrame>
  );
}

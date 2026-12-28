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
import {
  BigButton,
  BuildingArtView,
  CLOUD_BANK_RISE,
  decorArtFor,
  Guide,
  IconButton,
  icons,
  ReplayButton,
  SheetPager,
  SpeechBubble,
  terrainOf,
  useNarrationText,
} from '@number-island/ui';
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { useCollection, useIsland } from '@/data/hooks';
import { InkFit } from '../book/InkFit';
import { artIdOf } from '../building/BuildSheet';
import { buildingName, nextStone } from '../building/rules';
import { trayIconWidth } from '../decorate/DecorTray';
import { decorItems } from '../decorate/rules';
import { landBox, roomCrop, useIslandRoom } from '../layout';
import { MoveMap } from './MoveMap';
import { movedTo, samePlot } from './rules';
import { canLook, canMove, madeRoomFor, shownLines, wanted } from './state';
import { useMove } from './useMove';
import './move.css';

/** Building keys on a page: four rows of three, in portrait two rows of six. */
export const KEYS_ON_PAGE = 12;
/** The narrowest view of the map, as on the home. */
const MIN_VIEW_W = 800;

function BuildingPicture({ art, level, size }: { art: string; level: 1 | 2 | 3; size: number }) {
  const id = artIdOf(art);
  return id ? (
    <InkFit className="shrink-0" fitKey={`${id}-${level}`}>
      <span style={{ width: size, height: size, display: 'flex' }}>
        <BuildingArtView id={id} stage={level} style={{ width: size, height: size }} />
      </span>
    </InkFit>
  ) : null;
}

export interface MoveScreenProps {
  child: ChildProfile;
  /** Opened from the card of this building, which has no place: only what makes room for it. */
  forBuilding: BuildingId | null;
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
    <Screen {...props} island={island} collection={collection} />
  ) : null;
}

function Screen({
  child,
  forBuilding,
  tray,
  onClose,
  island,
  collection,
}: MoveScreenProps & {
  island: NonNullable<ReturnType<typeof useIsland>>;
  collection: NonNullable<ReturnType<typeof useCollection>>;
}) {
  const { content } = useAppServices();
  const { gameData } = content.store;
  const text = useNarrationText();
  const { state, send, move, saying, replay, speak } = useMove(
    island,
    collection,
    forBuilding,
    onClose,
  );
  const { chosen, to, lost, writing, done, keys, places } = state;
  const step = done ? 'done' : chosen && (to || lost) ? 'look' : 'choose';
  const ref = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(0);

  // Opened after the limit it shows nothing until it is known that there is something to repair.
  const ready = keys !== null || state.limit !== 'before';
  useLayoutEffect(() => {
    const d = ref.current;
    if (!ready || !d || d.open) return;
    d.showModal();
    // Not on the home key, which the browser picks: the step's own key takes it from here (below).
    d.focus({ preventScroll: true });
  }, [ready]);
  // A key that goes away takes the focus with it: the keyboard goes on from the step's own key.
  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever the keys change
  useLayoutEffect(() => {
    const d = ref.current;
    const on = document.activeElement;
    if (!d?.open || (on !== d && on !== document.body && !on?.matches(':disabled'))) return;
    d.querySelector<HTMLElement>(
      '.ni-move__keys :is(button[data-first], [data-first] button):enabled',
    )?.focus({ preventScroll: true });
  }, [step, lost, writing, keys === null]);

  // The room for the map: the same at every step and for every line.
  const [portrait, setPortrait] = useState(false);
  const layout = useIslandRoom(ref, `${ready}:${portrait}`);
  const tall = layout !== null && layout.size.h > layout.size.w;
  if (tall !== portrait) setPortrait(tall);
  const rings = island.ringsUnlocked;
  const crop = useMemo(() => {
    const size = layout?.size ?? { w: 1280, h: 800 };
    const room = layout?.room ?? { left: 0, top: 0, right: size.w, bottom: size.h };
    return roomCrop(landBox(gameData.island, rings), room, size, MIN_VIEW_W);
  }, [gameData.island, rings, layout]);
  const horizon = layout
    ? crop.y + (layout.shore * crop.w) / layout.size.w + CLOUD_BANK_RISE
    : undefined;
  const terrain = useMemo(() => terrainOf(gameData.island, rings), [gameData.island, rings]);
  const roadTo = nextStone(gameData, island)?.n ?? island.roadLength;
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
    <dialog
      ref={ref}
      tabIndex={-1}
      className="ni-move fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-sand p-0 text-ink outline-none"
      aria-label={text('ui.move.open')}
      data-testid="move-screen"
      data-step={step}
      data-portrait={portrait}
      onCancel={(e) => {
        e.preventDefault();
        send({ type: 'home' });
      }}
    >
      <div className="absolute inset-0 isolate overflow-hidden">
        <MoveMap
          gameData={gameData}
          island={island}
          decor={decor}
          terrain={terrain}
          crop={crop}
          horizon={horizon}
          roadTo={roadTo}
          moving={
            inHand && chosen && step === 'look'
              ? { instanceId: chosen.instanceId, plot: inHand.plot, to }
              : done && moved && samePlot(moved.plot, done.to)
                ? { instanceId: done.instanceId, plot: null, to: done.to }
                : null
          }
          title={text('ui.move.open')}
        />
      </div>
      <div className="ni-move__top" data-room="top">
        <IconButton
          label="ui.btn.home"
          icon={<icons.HomeIcon />}
          tone="wood"
          onPress={() => send({ type: 'home' })}
          data={{ 'data-testid': 'move-home' }}
        />
        <div className="flex min-w-0 flex-1 items-center justify-center gap-3">
          <Guide guide={child.guide} mood="talk" height={96} bob />
          <SpeechBubble
            words={lines.map((line) => text(line)).join(' ')}
            onPress={replay}
            tail="left"
          />
          <span className="flex shrink-0 self-start">
            <ReplayButton onPress={replay} />
          </span>
        </div>
      </div>
      <div className="ni-move__keys" data-room={portrait ? 'bottom' : 'right'}>
        {step === 'choose' ? (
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
              <button
                type="button"
                className="ni-move__panel"
                aria-label={text(buildingName(helped.id))}
                data-testid="move-helps"
                data-helps={helped.id}
                data-named={saying === 'ui.move.room' || undefined}
                onClick={() => speak([buildingName(helped.id)])}
              >
                <BuildingPicture art={helped.art} level={1} size={portrait ? 144 : 104} />
                <Sign />
              </button>
            ) : done && done.away.length > 0 ? (
              <div
                className="ni-move__panel"
                role="img"
                aria-label={text(done.away.length === 1 ? 'ui.move.away' : 'ui.move.away.more')}
                data-testid="move-away"
                data-away={done.away.join(' ')}
              >
                <span className="flex flex-wrap justify-center gap-1">
                  {done.away.map((id) => {
                    const item = decor.find((d) => d.instanceId === id);
                    const Icon = item && decorArtFor(item.def.art);
                    return Icon ? <Icon key={id} size={trayIconWidth(item.def.art)} /> : null;
                  })}
                </span>
                <icons.ArrowIcon width={40} height={40} />
                {tray}
              </div>
            ) : null}
            <div className="ni-move__act">
              {done ? (
                <span className="ni-move__yes" data-testid="move-okay" data-first="">
                  <BigButton
                    label="ui.btn.okay"
                    icon={<icons.CheckIcon tone="light" />}
                    tone="leaf"
                    onPress={() => send({ type: 'home' })}
                  />
                </span>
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
        )}
      </div>
    </dialog>
  );
}

/** A tick on a small disc: this one gives a building a place, or gets one. */
function Sign() {
  return (
    <span className="ni-move__sign" data-sign="">
      <icons.CheckIcon width={24} height={24} />
    </span>
  );
}

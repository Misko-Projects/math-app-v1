// What the Move screen (#358) and a rearrangement (#359) share: the map over the whole screen, the
// home key and the guide's words over it, the keys beside it (in portrait under it), and the
// panels between them. The map and the keys stay where they are at every step.

import type { BuildingDef, ChildProfile, IslandState, NarrationKey } from '@number-island/shared';
import {
  BigButton,
  BuildingArtView,
  CLOUD_BANK_RISE,
  decorArtFor,
  Guide,
  IconButton,
  icons,
  ReplayButton,
  SpeechBubble,
  terrainOf,
  useNarrationText,
} from '@number-island/ui';
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { InkFit } from '../book/InkFit';
import { artIdOf } from '../building/BuildSheet';
import { buildingName, nextStone } from '../building/rules';
import { trayIconWidth } from '../decorate/DecorTray';
import type { DecorItem } from '../decorate/rules';
import { landBox, roomCrop, useIslandRoom } from '../layout';
import { MoveMap, type Moving } from './MoveMap';
import './move.css';

/** The narrowest view of the map, as on the home. */
const MIN_VIEW_W = 800;

export function MoveFrame({
  child,
  island,
  decor,
  moving,
  shown,
  testId,
  step,
  ready,
  focus,
  lines,
  onReplay,
  onHome,
  children,
}: {
  child: ChildProfile;
  island: IslandState;
  /** The decorations as they stand on the map. */
  decor: readonly DecorItem[];
  moving: readonly Moving[];
  /** Changes whenever the moves are to be shown one after another again. */
  shown?: string;
  testId: string;
  step: string;
  /** Nothing shows before. */
  ready: boolean;
  /**
   * Changes whenever the keys do. A key that goes away takes the focus with it: the keyboard goes
   * on from the step's own key (`data-first`).
   */
  focus: string;
  /** The guide's words, in the bubble. */
  lines: readonly NarrationKey[];
  onReplay: () => void;
  onHome: () => void;
  /** The keys beside the map. */
  children: (portrait: boolean) => ReactNode;
}) {
  const { gameData } = useAppServices().content.store;
  const text = useNarrationText();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current;
    if (!ready || !d || d.open) return;
    d.showModal();
    // Not on the home key, which the browser picks: the step's own key takes it from here (below).
    d.focus({ preventScroll: true });
  }, [ready]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever the keys change
  useLayoutEffect(() => {
    const d = ref.current;
    const on = document.activeElement;
    if (!d?.open || (on !== d && on !== document.body && !on?.matches(':disabled'))) return;
    d.querySelector<HTMLElement>(
      '.ni-move__keys :is(button[data-first], [data-first] button):enabled',
    )?.focus({ preventScroll: true });
  }, [focus]);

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

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className="ni-move fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-sand p-0 text-ink outline-none"
      aria-label={text('ui.move.open')}
      data-testid={testId}
      data-step={step}
      data-portrait={portrait}
      onCancel={(e) => {
        e.preventDefault();
        onHome();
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
          roadTo={nextStone(gameData, island)?.n ?? island.roadLength}
          moving={moving}
          shown={shown}
          title={text('ui.move.open')}
        />
      </div>
      <div className="ni-move__top" data-room="top">
        <IconButton
          label="ui.btn.home"
          icon={<icons.HomeIcon />}
          tone="wood"
          onPress={onHome}
          data={{ 'data-testid': 'move-home' }}
        />
        <div className="flex min-w-0 flex-1 items-center justify-center gap-3">
          <Guide guide={child.guide} mood="talk" height={96} bob />
          <SpeechBubble
            words={lines.map((line) => text(line)).join(' ')}
            onPress={onReplay}
            tail="left"
          />
          <span className="flex shrink-0 self-start">
            <ReplayButton onPress={onReplay} />
          </span>
        </div>
      </div>
      <div className="ni-move__keys" data-room={portrait ? 'bottom' : 'right'}>
        {children(portrait)}
      </div>
    </dialog>
  );
}

export function BuildingPicture({
  art,
  level,
  size,
}: {
  art: string;
  level: 1 | 2 | 3;
  size: number;
}) {
  const id = artIdOf(art);
  return id ? (
    <InkFit className="shrink-0" fitKey={`${id}-${level}`}>
      <span style={{ width: size, height: size, display: 'flex' }}>
        <BuildingArtView id={id} stage={level} style={{ width: size, height: size }} />
      </span>
    </InkFit>
  ) : null;
}

/** A tick on a small disc: this one gives a building a place, or gets one. */
export function Sign() {
  return (
    <span className="ni-move__sign" data-sign="">
      <icons.CheckIcon width={24} height={24} />
    </span>
  );
}

/** The building that gets a place. It stands out while the guide speaks of it (`named`). */
export function HelpedPanel({
  def,
  gets = true,
  named,
  portrait,
  onPress,
}: {
  def: BuildingDef;
  /** False while no place for it is known. */
  gets?: boolean;
  named: boolean;
  portrait: boolean;
  onPress: () => void;
}) {
  const text = useNarrationText();
  return (
    <button
      type="button"
      className="ni-move__panel"
      aria-label={text(buildingName(def.id))}
      data-testid="move-helps"
      data-helps={def.id}
      data-named={named || undefined}
      onClick={onPress}
    >
      <BuildingPicture art={def.art} level={1} size={portrait ? 144 : 104} />
      {gets ? <Sign /> : null}
    </button>
  );
}

/** The decorations that went back to the tray, whose picture is the Decorate button's (`tray`). */
export function AwayPanel({
  away,
  decor,
  tray,
}: {
  away: readonly string[];
  decor: readonly DecorItem[];
  tray: ReactNode;
}) {
  const text = useNarrationText();
  return (
    <div
      className="ni-move__panel"
      role="img"
      aria-label={text(away.length === 1 ? 'ui.move.away' : 'ui.move.away.more')}
      data-testid="move-away"
      data-away={away.join(' ')}
    >
      <span className="flex flex-wrap justify-center gap-1">
        {away.map((id) => {
          const item = decor.find((d) => d.instanceId === id);
          const Icon = item && decorArtFor(item.def.art);
          return Icon ? <Icon key={id} size={trayIconWidth(item.def.art)} /> : null;
        })}
      </span>
      <icons.ArrowIcon width={40} height={40} />
      {tray}
    </div>
  );
}

/** The key that ends the screen when all is said. */
export function OkayKey({ onPress }: { onPress: () => void }) {
  return (
    <span className="ni-move__yes" data-testid="move-okay" data-first="">
      <BigButton
        label="ui.btn.okay"
        icon={<icons.CheckIcon tone="light" />}
        tone="leaf"
        onPress={onPress}
      />
    </span>
  );
}

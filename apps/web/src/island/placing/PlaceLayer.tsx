// Putting something on the island's map (05 §6; #285): a new building, or a decoration in decorate
// mode. Loaded with the build sheet or the tray, and kept: it draws nothing while nothing is in hand.
//
// - The preview, a see-through copy on a ringed plot, stands on one of the offered plots at once
//   (`preview.ts`). What is moved stays where it is, whole, on a dashed plot, and an arrow leads
//   from it to the copy. Nothing is written before a plot is chosen.
// - A tap on any offered plot puts the thing there. While a decoration is dragged the preview
//   stands where it would land, and nowhere when that is out of reach.
// - Keyboard: a piece taken with it hands the focus to the preview's plot, the arrow keys move both,
//   Enter puts the thing there and Escape lets it go. Then the focus goes back to where it came
//   from.
// - The marks are drawn into the scene, under the road's stones and signs: into the groups the
//   island's map keeps for them (`data-place`), so the map itself is not drawn again.

import type { Plot } from '@number-island/shared';
import {
  type Box,
  buildingArtFor,
  MIN_TARGET_PX,
  PlacedBuilding,
  PlotMarker,
  paint,
  plotBox,
  type TerrainKind,
  useUiPreferences,
} from '@number-island/ui';
import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { offeredPlots, PlotTargets, plotRects } from '../building/PlotTargets';
import type { SceneMap } from '../building/sceneMap';
import type { useIslandBuild } from '../building/useIslandBuild';
import DecorLayer from '../decorate/DecorLayer';
import { DecorDrag } from '../decorate/DecorTray';
import type { Decorate } from '../decorate/useDecorate';
import { leadArrow, MoveArrow, PlotFill, PlotOutline, type Rect } from './marks';
import { previewPlot, samePlot, stepPlot } from './preview';

type BuildingArt = Parameters<typeof PlacedBuilding>[0]['id'];

const ONE = [1, 1] as const;
const NOWHERE: readonly Plot[] = [];

export default function PlaceLayer({
  home,
  map,
  land,
  terrain,
  build,
  decorate,
}: {
  home: RefObject<HTMLElement | null>;
  map: SceneMap | null;
  /** The open land, in scene units. */
  land: Box;
  terrain: ReadonlyMap<string, TerrainKind>;
  build: Pick<ReturnType<typeof useIslandBuild>, 'placing' | 'refused' | 'place' | 'cancelPlacing'>;
  decorate: Pick<
    Decorate,
    'open' | 'items' | 'selected' | 'anchors' | 'refused' | 'select' | 'place'
  >;
}) {
  const building = build.placing?.building;
  const piece = building ? null : decorate.selected;
  /** What is put down: another id is another thing. */
  const id = building?.id ?? piece?.instanceId ?? null;
  const footprint = building?.footprint ?? piece?.def.footprint ?? ONE;
  const anchors = (id !== null && (build.placing ?? decorate).anchors) || NOWHERE;
  const refused = building ? build.refused : decorate.refused;
  const size = MIN_TARGET_PX[useUiPreferences().ageMode];
  const covered = useControls(home, id, map);
  const targets = useMemo(
    () => offeredPlots(anchors, footprint, map, size, covered),
    [anchors, footprint, map, size, covered],
  );
  const offered = useMemo(() => targets.map((t) => t.plot), [targets]);
  const stands = piece?.pos ?? null;
  const drops = useMemo(() => plotRects(anchors, footprint, map), [anchors, footprint, map]);

  // Where a drag would land now; undefined while nothing is dragged.
  const [over, setOver] = useState<Plot | null | undefined>(undefined);
  const [look, setLook] = useState<{ id: string | null; plot: Plot } | null>(null);
  const stood = look?.id === id ? look.plot : null;
  const rest = previewPlot(stood, offered, footprint, stands, land, refused);
  if (id === null ? look !== null : rest !== null && !samePlot(stood, rest))
    setLook(id !== null && rest ? { id, plot: rest } : null);
  // A plot that went while the finger was still is shown no more, and a release there does nothing.
  const at = over === undefined ? rest : (anchors.find((plot) => samePlot(plot, over)) ?? null);

  const button = (plot: Plot | null) =>
    home.current?.querySelector<HTMLElement>(
      `[data-testid="plot-targets"] [data-plot="${plot?.join()}"]`,
    );
  useKeys(id, (key) => {
    if (key === 'Escape') {
      if (building) build.cancelPlacing();
      else decorate.select(null);
      return true;
    }
    const to = rest && stepPlot(key, rest, offered, footprint);
    if (!to) return false;
    setLook({ id, plot: to });
    button(to)?.focus({ preventScroll: true });
    return true;
  });
  useFocus(home, id, () => button(rest));

  const groups = useGroups(home, id);
  const box = at && plotBox(at, footprint);
  const from = stands && plotBox(stands, footprint);
  return (
    <>
      {decorate.open ? (
        <DecorDrag
          map={map}
          items={decorate.items}
          selected={decorate.selected}
          targets={drops}
          shown={over === undefined ? null : at}
          onSelect={(instanceId) => decorate.select(instanceId, true)}
          onDrop={decorate.place}
          onOver={setOver}
        />
      ) : null}
      {id !== null ? (
        <PlotTargets
          targets={targets}
          onPick={building ? build.place : decorate.place}
          onFocus={(plot) => setLook({ id, plot })}
        />
      ) : null}
      {groups && id !== null ? (
        <>
          {from
            ? createPortal(
                <PlotOutline box={from} plot={stands as Plot} to={false} />,
                groups.under,
              )
            : null}
          {from && box
            ? createPortal(<MoveArrow arrow={leadArrow(from, box)} turn={{}} />, groups.road)
            : null}
          {createPortal(
            <g data-testid="placing" data-preview={at?.join()}>
              {offered
                .filter((plot) => !samePlot(plot, at))
                .map((plot) => (
                  <PlotMarker key={plot.join()} plot={plot} footprint={footprint} />
                ))}
              {at && box ? (
                <>
                  <PlotFill box={box} turn={{}} />
                  <PlotOutline box={box} plot={at} to />
                  <Ground box={box} footprint={footprint} />
                  <g opacity={0.75} data-copy="">
                    {building && buildingArtFor(building.art) ? (
                      <PlacedBuilding
                        id={building.art.replace(/^building\//, '') as BuildingArt}
                        plot={at}
                        stage={1}
                      />
                    ) : piece ? (
                      <DecorLayer items={[{ ...piece, pos: at }]} terrain={terrain} />
                    ) : null}
                  </g>
                </>
              ) : null}
            </g>,
            groups.over,
          )}
        </>
      ) : null}
    </>
  );
}

/**
 * What a piece wider than one plot covers: a dotted line between its plots, and a pin at each end,
 * or at the four corners where it is also deeper than one.
 */
function Ground({
  box: b,
  footprint: [w, h],
}: {
  box: Rect;
  footprint: readonly [number, number];
}) {
  if (w * h === 1) return null;
  const between = (n: number) => Array.from({ length: n - 1 }, (_, i) => (i + 1) / n);
  const lines = [
    ...between(w).map((x) => `M${b.x + b.w * x} ${b.y + 14}V${b.y + b.h - 14}`),
    ...between(h).map((y) => `M${b.x + 14} ${b.y + b.h * y}H${b.x + b.w - 14}`),
  ].join('');
  const xs = w === 1 ? [b.x + b.w / 2] : [b.x + 6, b.x + b.w - 6];
  const ys = h === 1 ? [b.y + b.h / 2] : [b.y + 6, b.y + b.h - 6];
  return (
    <g stroke={paint('sea-dark')} data-covers={`${w}x${h}`}>
      <path d={lines} strokeWidth={4} strokeDasharray="1 10" strokeLinecap="round" />
      {xs.flatMap((x) =>
        ys.map((y) => (
          <circle key={`${x} ${y}`} cx={x} cy={y} r={10} fill={paint('cloud')} strokeWidth={5} />
        )),
      )}
    </g>
  );
}

/** The groups of the island's scene that the marks are drawn into, looked up at each pick. */
function useGroups(home: RefObject<HTMLElement | null>, id: string | null) {
  const [groups, setGroups] = useState<Record<'under' | 'road' | 'over', Element> | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: looked up again for another thing
  useEffect(() => {
    const [under, road, over] = ['under', 'road', 'over'].map((name) =>
      home.current?.querySelector(`[data-place="${name}"]`),
    );
    if (under && road && over) setGroups({ under, road, over });
  }, [home, id]);
  return groups;
}

/**
 * Whether another control of the home lies over a point of the map (the corners, the guide's
 * replay, the way back), measured once they are laid out, and again when the map is.
 */
function useControls(home: RefObject<HTMLElement | null>, id: string | null, map: SceneMap | null) {
  const [boxes, setBoxes] = useState<
    readonly { left: number; top: number; right: number; bottom: number }[]
  >([]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again when the map is (a resize)
  useLayoutEffect(() => {
    if (id === null || !home.current) return;
    const o = home.current.getBoundingClientRect();
    setBoxes(
      Array.from(home.current.querySelectorAll('button'))
        .filter((b) => !b.closest('[data-testid="plot-targets"]') && !b.closest('dialog'))
        .map((b) => b.getBoundingClientRect())
        .filter((r) => r.width > 0)
        .map((r) => ({
          left: r.left - o.left,
          top: r.top - o.top,
          right: r.right - o.left,
          bottom: r.bottom - o.top,
        })),
    );
  }, [home, id, map]);
  return useCallback(
    (left: number, top: number) =>
      boxes.some((r) => left >= r.left && left <= r.right && top >= r.top && top <= r.bottom),
    [boxes],
  );
}

/** Keys pressed while something is in hand and no sheet is open; `press`: whether it took one. */
function useKeys(id: string | null, press: (key: string) => boolean) {
  const now = useRef(press);
  useLayoutEffect(() => {
    now.current = press;
  });
  useEffect(() => {
    if (id === null) return;
    const on = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      // The arrow keys are the plots': on another control they keep what they do there.
      const target = e.target as Element;
      const free = target === document.body || target.closest('[data-testid="plot-targets"]');
      if (e.key !== 'Escape' && !free) return;
      if (now.current(e.key)) e.preventDefault();
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [id]);
}

/**
 * The keyboard's way: the focus goes from where the thing was taken (when it shows, so the keyboard
 * did it) to the preview's plot, and back to the piece's picture, or else to the mode's own
 * keys, once it is put down or let go. When a sync takes the plot the focus was on, it goes to
 * the plot the preview stands on now.
 */
function useFocus(
  home: RefObject<HTMLElement | null>,
  id: string | null,
  plot: () => HTMLElement | null | undefined,
) {
  const to = useRef(plot);
  useLayoutEffect(() => {
    to.current = plot;
  });
  /** What was in hand while the focus was on a plot, and that plot's button. */
  const held = useRef<string | null>(null);
  const button = useRef<Element | null>(null);
  useEffect(() => {
    const gone = button.current !== null && !button.current.isConnected;
    if (id !== null && gone && document.activeElement === document.body)
      to.current()?.focus({ preventScroll: true });
  });
  useEffect(() => {
    const on = document.activeElement;
    if (id !== null) {
      if (on?.matches(':focus-visible')) to.current()?.focus({ preventScroll: true });
      const see = () => {
        button.current =
          document.activeElement?.closest('[data-testid="plot-targets"] [data-plot]') ?? null;
        held.current = button.current && id;
      };
      see();
      addEventListener('focusin', see);
      return () => removeEventListener('focusin', see);
    }
    const was = held.current;
    held.current = null;
    button.current = null;
    if (was === null || on !== document.body) return;
    home.current
      ?.querySelector<HTMLElement>(
        `[data-decor-item="${was}"], [data-testid="build-open"]:enabled, [data-testid="decor-done"]`,
      )
      ?.focus({ preventScroll: true });
  }, [home, id]);
}

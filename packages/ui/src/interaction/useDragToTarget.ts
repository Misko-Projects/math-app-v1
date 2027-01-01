import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { useReducedMotion, useUiPreferences } from '../preferences/UiProvider';
import { DRAG_START_PX, DURATION_MS } from '../tokens/tokens';
import { distanceToRect, findSnapTarget, rectCenter, type SnapCandidate } from './snap';
import {
  isElementDisabled,
  type PlaceItemOptions,
  type PlaceItemProps,
  type TapToPlace,
  type TapToPlaceOptions,
  usePlacementCore,
} from './useTapToPlace';

export interface DragToTargetOptions<I extends string, T extends string>
  extends TapToPlaceOptions<I, T> {
  /** Snap distance in CSS px. Defaults to the child's setting (06 §7, default 48). */
  snapRadiusPx?: number;
  /** Disable dragging; tap-to-place and keyboard still work. Defaults to the child's setting. */
  tapOnly?: boolean;
  /** A drag ended away from every target; the item glides back (no sound penalty, 06 §4). */
  onMiss?: (item: I) => void;
  /**
   * What a drop on a target is measured against, for a target that takes taps beyond its own element
   * (a bin's name above its frame): a drop and a tap at one point then do the same. Defaults to the
   * element itself.
   */
  dropArea?: (target: HTMLElement | SVGElement) => Element;
  /**
   * The target an item is in now, for a widget whose targets lie within a drop's reach of each other
   * (a tray right above its bins). With it a drop does what a tap does there, however the item is
   * held: the target under the finger takes the item, and in its own the item stays. Off every target
   * the item's centre decides: inside its own it stays, else the nearest in reach takes it. Finger and
   * centre both count from where the finger lifts. Without it only the centre counts, as last drawn,
   * and the nearest other target in reach takes the item.
   */
  homeOf?: (item: I) => T | null;
}

/** Item props plus the pointer handlers that make it draggable. */
export interface DragItemProps extends PlaceItemProps {
  className: string;
  'data-tap-only'?: 'true';
  onPointerDown: (e: ReactPointerEvent) => void;
}

/**
 * An item lying in a place that is no target while it holds it (a card in a box for one card). What is
 * under the finger decides where it goes, however it is held; off every place its centre does.
 */
export interface PlacedItemOptions {
  /** The place it lies in. Carried out of it and let go in it again, the item stays. */
  home: () => Element | null | undefined;
  /** Where it goes when it is out (the tray): let go over it, no target near by takes the item. */
  away: () => Element | null | undefined;
  /**
   * The item was dragged out: let go on no target that takes it. So does a drag that never leaves its
   * place: a tap whose finger slid, which does what the tap does.
   */
  onOut: () => void;
}

/** Drag alone: the element keeps its own role, name and what a tap or a key on it does. */
export interface PlacedItemProps {
  ref: (el: HTMLElement | SVGElement | null) => void;
  className: string;
  'data-tap-only'?: 'true';
  onPointerDown: (e: ReactPointerEvent) => void;
  onClickCapture: (e: ReactMouseEvent) => void;
}

export interface DragToTarget<I extends string, T extends string>
  extends Omit<TapToPlace<I, T>, 'itemProps'> {
  itemProps: (id: I, opts: PlaceItemOptions) => DragItemProps;
  /** Makes a placed item draggable to another target, or out. Its element handles its own taps. */
  placedProps: (id: I, opts: PlacedItemOptions) => PlacedItemProps;
}

interface ActiveDrag<I extends string> {
  id: I;
  el: HTMLElement | SVGElement;
  pointerId: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  /** Where the finger is in the viewport, as of its last move. */
  finger: { x: number; y: number };
  /** The drag offset the item already had at pointerdown (non-zero only mid-glide home). */
  base: { x: number; y: number };
  dragging: boolean;
  /** A placed item: the finger has been outside its place. */
  left: boolean;
  over: string | null;
  cleanup: () => void;
}

/*
 * How the item moves. The hook touches none of the item's styles that a widget may use (inline
 * `transform`, `transition`, `position`). It sets two custom properties that .ni-draggable maps to
 * the independent CSS `translate` property, and `data-dragging` for the lifted look. The glide
 * home after a mis-drop is a Web Animations API animation on `translate` (id `ni-glide`), so it
 * doesn't depend on any CSS transition; a press mid-glide cancels it where the item is drawn.
 * Snapping always measures the item's rendered rect, so it matches what the child sees.
 */
const OFFSET_X = '--ni-drag-x';
const OFFSET_Y = '--ni-drag-y';
const GLIDE_ID = 'ni-glide';
const GLIDE_EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

function cancelGlide(el: HTMLElement | SVGElement) {
  for (const a of el.getAnimations()) if (a.id === GLIDE_ID) a.cancel();
}

/** Clears the offset and animates the item home from `from` (instantly with reduced motion). */
function glideHome(el: HTMLElement | SVGElement, from: { x: number; y: number }, ms: number) {
  cancelGlide(el);
  setOffset(el, 0, 0);
  if (ms <= 0 || (from.x === 0 && from.y === 0)) return;
  el.animate([{ translate: `${from.x}px ${from.y}px` }, { translate: '0px 0px' }], {
    duration: ms,
    easing: GLIDE_EASING,
    id: GLIDE_ID,
  });
}

function setOffset(el: HTMLElement | SVGElement, x: number, y: number) {
  if (x === 0 && y === 0) {
    el.style.removeProperty(OFFSET_X);
    el.style.removeProperty(OFFSET_Y);
  } else {
    el.style.setProperty(OFFSET_X, `${x}px`);
    el.style.setProperty(OFFSET_Y, `${y}px`);
  }
}

/** The drag offset as currently rendered: mid-glide, the animated value; otherwise 0, 0. */
function renderedOffset(el: HTMLElement | SVGElement): { x: number; y: number } {
  const value = getComputedStyle(el).translate;
  if (!value || value === 'none') return { x: 0, y: 0 };
  const [x = '0', y = '0'] = value.trim().split(/\s+/);
  return { x: Number.parseFloat(x) || 0, y: Number.parseFloat(y) || 0 };
}

/**
 * Drag an item onto a target, with tap-to-place and keyboard as equal alternatives (06 §4).
 *
 * - **Drag** (mouse, touch or pen; one pointer, no multi-finger gestures): the item follows the
 *   pointer; the target it would snap to lights up (`data-over`). On release it snaps to the nearest
 *   target within the snap radius of the item's centre, or glides back to where it started. Where
 *   targets lie close together the one under the finger comes first (`homeOf`).
 * - **Tap-to-place** and **keyboard**: as useTapToPlace. A press that moves less than 8 px is a tap.
 * - **Tap-only mode** (06 §7): no dragging at all.
 * - **Placed items** (`placedProps`): dragged the same way, to another target or out of their place.
 *
 * The hook keeps no item positions: on `onPlace` the widget moves the item in its own state (and
 * through the format's state model).
 */
export function useDragToTarget<I extends string, T extends string>(
  options: DragToTargetOptions<I, T>,
): DragToTarget<I, T> {
  const prefs = useUiPreferences();
  const snapRadius = options.snapRadiusPx ?? prefs.snapRadiusPx;
  const tapOnly = options.tapOnly ?? prefs.tapOnly;
  const core = usePlacementCore(options);
  const active = useRef<ActiveDrag<I> | null>(null);
  const reducedMotion = useReducedMotion();
  const glideMs = reducedMotion ? 0 : DURATION_MS.gentle;
  const { onMiss, dropArea, homeOf } = options;
  const settings = useRef({ snapRadius, tapOnly, glideMs, onMiss, dropArea, homeOf });
  settings.current = { snapRadius, tapOnly, glideMs, onMiss, dropArea, homeOf };

  // Placed items are kept apart from `core.items`: the arrow keys walk only the items to place.
  const placedEls = useRef(new Map<I, HTMLElement | SVGElement>()).current;
  const placedOptions = useRef(new Map<I, PlacedItemOptions>()).current;
  const elementOf = useCallback(
    (id: I) => placedEls.get(id) ?? core.items.get(id),
    [core.items, placedEls],
  );
  /** The dragged element is still there and enabled. */
  const isDraggable = useCallback(
    (id: I, el: HTMLElement | SVGElement) =>
      elementOf(id) === el && el.isConnected && !isElementDisabled(el),
    [elementOf],
  );
  /** Whether the finger is over a placed item's `home` or `away`; null for an item that has none. */
  const isOver = useCallback(
    (drag: ActiveDrag<I>, place: 'home' | 'away'): boolean | null => {
      if (!placedEls.has(drag.id)) return null;
      const el = placedOptions.get(drag.id)?.[place]();
      return el ? distanceToRect(drag.finger, el.getBoundingClientRect()) === 0 : false;
    },
    [placedEls, placedOptions],
  );

  const candidates = useCallback(
    (item: I): SnapCandidate<T>[] =>
      [...core.targets].map(([id, el]) => ({
        id,
        rect: (settings.current.dropArea?.(el) ?? el).getBoundingClientRect(),
        enabled: el.isConnected && core.isTargetOpen(item, id),
        home: settings.current.homeOf?.(item) === id,
      })),
    [core],
  );

  const markOver = useCallback(
    (drag: ActiveDrag<I>, target: string | null) => {
      if (drag.over === target) return;
      if (drag.over !== null) core.targets.get(drag.over as T)?.removeAttribute('data-over');
      if (target !== null) core.targets.get(target as T)?.setAttribute('data-over', 'true');
      drag.over = target;
    },
    [core.targets],
  );

  const snapTargetFor = useCallback(
    (drag: ActiveDrag<I>): T | null => {
      // Over its own place, or the one it goes out to, no target takes a placed item, however near.
      if (isOver(drag, 'home') || isOver(drag, 'away')) return null;
      // Where the item is drawn right now (layout, widget transform and drag offset included).
      const center = rectCenter(drag.el.getBoundingClientRect());
      return findSnapTarget(
        center,
        candidates(drag.id),
        settings.current.snapRadius,
        settings.current.homeOf || placedEls.has(drag.id) ? drag.finger : undefined,
      );
    },
    [candidates, isOver, placedEls],
  );

  const finish = useCallback(
    (commit: boolean) => {
      const drag = active.current;
      if (!drag) return;
      active.current = null;
      drag.cleanup();
      if (!drag.dragging) {
        // A tap or cancelled press. An item stopped mid-glide glides on home.
        if (drag.base.x !== 0 || drag.base.y !== 0) {
          glideHome(drag.el, drag.base, settings.current.glideMs);
        }
        return;
      }
      core.suppressNextClick();
      // Commit only if the source is still there and enabled and dragging is still allowed: it may
      // have been removed, disabled, or tap-only mode switched on mid-drag.
      const sourceOk =
        isDraggable(drag.id, drag.el) && !settings.current.tapOnly && !core.latest.current.disabled;
      const target = commit && sourceOk ? snapTargetFor(drag) : null;
      markOver(drag, null);
      const trace = core.latest.current.trace;
      if (target !== null) {
        trace?.('drop', target);
        // The widget re-renders the item at its new home: drop the offset with no glide.
        setOffset(drag.el, 0, 0);
        drag.el.removeAttribute('data-dragging');
        core.place(drag.id, target, 'drag');
        return;
      }
      trace?.('drop', 'none');
      const overHome = isOver(drag, 'home');
      if (commit && sourceOk && overHome !== null && !(overHome && drag.left)) {
        // Out of its place: the widget puts it where such items go.
        setOffset(drag.el, 0, 0);
        drag.el.removeAttribute('data-dragging');
        placedOptions.get(drag.id)?.onOut();
      } else {
        // Mis-drop: glide home gently (instant with reduced motion), no sound penalty.
        drag.el.removeAttribute('data-dragging');
        glideHome(drag.el, renderedOffset(drag.el), settings.current.glideMs);
        settings.current.onMiss?.(drag.id);
      }
    },
    [core, isDraggable, isOver, markOver, placedOptions, snapTargetFor],
  );

  // Abandon a drag in flight if the widget unmounts or interaction is switched off.
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (options.disabled || tapOnly) finishRef.current(false);
  }, [options.disabled, tapOnly]);
  // The dragged item itself can unmount (it moved or the item changed): cancel after that commit.
  useEffect(() => {
    const drag = active.current;
    if (drag && !isDraggable(drag.id, drag.el)) finishRef.current(false);
  });
  useEffect(() => () => finishRef.current(false), []);

  const onPointerDown = useCallback(
    (id: I, e: ReactPointerEvent) => {
      const o = core.latest.current;
      if (o.disabled || settings.current.tapOnly || active.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const el = elementOf(id);
      if (!el || isElementDisabled(el)) return;

      // Hold the item where it is drawn now: if it is still gliding home from a mis-drop, the glide
      // stops under the finger instead of sliding away from it.
      const base = renderedOffset(el);
      cancelGlide(el);
      setOffset(el, base.x, base.y);

      const pointerId = e.pointerId;
      const onMove = (ev: PointerEvent) => {
        const drag = active.current;
        if (!drag || ev.pointerId !== drag.pointerId) return;
        drag.dx = ev.clientX - drag.startX;
        drag.dy = ev.clientY - drag.startY;
        drag.finger = { x: ev.clientX, y: ev.clientY };
        if (isOver(drag, 'home') === false) drag.left = true;
        if (!drag.dragging) {
          if (Math.hypot(drag.dx, drag.dy) < DRAG_START_PX) return;
          drag.dragging = true;
          drag.el.setAttribute('data-dragging', 'true');
          core.select(null);
          core.latest.current.trace?.('drag', drag.id);
        }
        ev.preventDefault();
        setOffset(drag.el, drag.base.x + drag.dx, drag.base.y + drag.dy);
        markOver(drag, snapTargetFor(drag));
      };
      const onUp = (ev: PointerEvent) => {
        const drag = active.current;
        if (!drag || ev.pointerId !== drag.pointerId) return;
        // A quick finger can lift past its last move: where the finger decides (`homeOf`, a placed
        // item), the lift counts as one more.
        if (settings.current.homeOf || placedEls.has(drag.id)) onMove(ev);
        finish(true);
      };
      const onCancel = (ev: PointerEvent) => {
        if (ev.pointerId === active.current?.pointerId) finish(false);
      };
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      try {
        // Keeps touch moves flowing to us even when the finger leaves the item.
        el.setPointerCapture?.(pointerId);
      } catch {
        // Synthetic pointers (tests) have no capturable id; the window listeners still see them.
      }
      active.current = {
        id,
        el,
        pointerId,
        startX: e.clientX,
        startY: e.clientY,
        dx: 0,
        dy: 0,
        finger: { x: e.clientX, y: e.clientY },
        base,
        dragging: false,
        left: false,
        over: null,
        cleanup: () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          try {
            if (el.hasPointerCapture?.(pointerId)) el.releasePointerCapture(pointerId);
          } catch {
            // Already released.
          }
        },
      };
    },
    [core, elementOf, finish, isOver, markOver, placedEls, snapTargetFor],
  );

  const itemProps = useCallback(
    (id: I, opts: PlaceItemOptions): DragItemProps => ({
      ...core.itemProps(id, opts),
      className: 'ni-draggable',
      'data-tap-only': tapOnly ? 'true' : undefined,
      onPointerDown: (e) => onPointerDown(id, e),
    }),
    [core, onPointerDown, tapOnly],
  );

  const placedProps = useCallback(
    (id: I, opts: PlacedItemOptions): PlacedItemProps => {
      placedOptions.set(id, opts);
      return {
        ref: (el) => {
          if (el) placedEls.set(id, el);
          else placedEls.delete(id);
        },
        className: 'ni-draggable',
        'data-tap-only': tapOnly ? 'true' : undefined,
        onPointerDown: (e) => onPointerDown(id, e),
        onClickCapture: (e) => {
          // The click a browser fires after a drag is not a tap on the item.
          if (core.isClickSuppressed()) e.stopPropagation();
        },
      };
    },
    [core, onPointerDown, placedEls, placedOptions, tapOnly],
  );

  return useMemo(
    () => ({
      selected: core.selected,
      select: core.select,
      itemProps,
      placedProps,
      targetProps: core.targetProps,
    }),
    [core.selected, core.select, core.targetProps, itemProps, placedProps],
  );
}

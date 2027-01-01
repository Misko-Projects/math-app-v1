// Where the island scene's units lie on the screen: for what is drawn over the map as HTML.

import { type RefObject, useCallback, useLayoutEffect, useState } from 'react';

/** Scene units → CSS px inside the container, as the scene is drawn now. */
export interface SceneMap {
  scale: number;
  point(x: number, y: number): { left: number; top: number };
}

/** The island scene's mapping, measured from its SVG; null until it is laid out (and in jsdom). */
export function useSceneMap(
  container: RefObject<HTMLElement | null>,
  key: unknown,
): SceneMap | null {
  const [map, setMap] = useState<SceneMap | null>(null);
  const measure = useCallback(() => {
    const el = container.current;
    const m = el?.querySelector<SVGSVGElement>('svg[data-scene="island"]')?.getScreenCTM();
    if (!el || !m) return;
    const box = el.getBoundingClientRect();
    const [a, d, e, f] = [m.a, m.d, m.e - box.left, m.f - box.top];
    setMap((prev) =>
      prev && prev.scale === a && prev.point(0, 0).left === e && prev.point(0, 0).top === f
        ? prev
        : { scale: a, point: (x, y) => ({ left: a * x + e, top: d * y + f }) },
    );
  }, [container]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` (the crop) moves the scene
  useLayoutEffect(() => {
    measure();
    const el = container.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure, key]);
  return map;
}

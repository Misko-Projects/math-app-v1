// The engine's item core for readable example questions (the Overview's alerts, a skill's tries).

import { useEffect, useState } from 'react';
import type { Rebuild } from './examples';

/** The engine's item core, to rebuild an alert's examples (loaded at boot, its own chunk). */
export function useRebuild(): Rebuild | null {
  const [rebuild, setRebuild] = useState<Rebuild | null>(null);
  useEffect(() => {
    let alive = true;
    import('@number-island/engine').then(
      (engine) => {
        if (alive)
          setRebuild(
            // The item the attempt was shown (`rebuildItem` replays the draw that made it); an
            // example no draw makes (fixed params) is built from its params as before.
            () => (t: Parameters<Rebuild>[0], p: Parameters<Rebuild>[1], seed: number) =>
              engine.rebuildItem(t, seed, p) ?? engine.generateItemFromParams(t, p, { seed }),
          );
      },
      () => {
        // Without the item core, examples use their plain fallback.
      },
    );
    return () => {
      alive = false;
    };
  }, []);
  return rebuild;
}

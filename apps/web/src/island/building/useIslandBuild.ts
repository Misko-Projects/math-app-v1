// Building on the island (05 §6; #22 part 2): the state of the build sheet, of choosing a plot,
// of the construction step and of the counting walk along the road, and the actions that write.
//
// - Buy a card: an upgrade is written at once; a new building first asks for a plot. The plots
//   offered are the ones that leave a place for every building still to come (#357), read from the
//   island as it is: when another tablet's building arrives meanwhile they are worked out again,
//   and a plot that is refused all the same costs nothing and leaves the child choosing.
// - A building that was free (paid for already, #358) and has a price by the time its plot is tapped
//   goes back to the sheet, or the other way round: the write takes only the price the child saw.
// - A build or an upgrade is in the log before the construction step starts, so leaving during it
//   loses nothing; the step ends on the build clock or when the child skips it.
// - A road stone: written, then the walk counts on along the last stones to the new one, aloud.
// - Unlock rules are family-wide: the island's facts as they are now, and every child's learner
//   state as it was when the island opened.

import type * as EngineModule from '@number-island/engine';
import { islandFacts, type UnlockFacts } from '@number-island/engine/shell';
import type { ChildProfile, Plot } from '@number-island/shared';
import { useSpeech } from '@number-island/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppServices } from '@/app/AppServices';
import { useInventory, useIsland } from '@/data/hooks';
import { useRaise } from '@/runner/useRequestRunner';
import { inTurn, type Turn } from '../inTurn';
import { layNextStone, placeBuilding, settleResidents, upgradeBuilding } from './actions';
import { buildClock, CONSTRUCTION_MS, COUNT_STEP_MS } from './clock';
import {
  type BuildCard,
  buildCards,
  builtInstance,
  countingWalk,
  growthHint,
  nextStone,
  ROAD_MATERIAL,
  ROAD_STONE_COST,
} from './rules';

export interface Construction {
  instanceId: string;
  plot: Plot;
  footprint: readonly [number, number];
}

/** `hinting`: a hand points for one of the cards (`useHelp`), so whether it has a place counts. */
export function useIslandBuild(child: ChildProfile, onBuilt: () => void, hinting: boolean) {
  const { store, content, audio } = useAppServices();
  const { say } = useSpeech();
  const raise = useRaise();
  const island = useIsland();
  const inventory = useInventory();
  const { gameData, graph } = content.store;
  const [learners, setLearners] = useState<UnlockFacts | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetUsed, setSheetUsed] = useState(false);
  /** `asks`: the write found that its price is not the one the child agreed to. */
  const [chosen, setPlacing] = useState<(BuildCard & { asks?: boolean }) | null>(null);
  /** From the start of a write until its answer, and the residents it brought, are known. */
  const [writingNow, setWritingNow] = useState(false);
  /** The plot the child tapped was refused: the guide's line asks for another one. */
  const [refused, setRefused] = useState<Plot | null>(null);
  const [engine, setEngine] = useState<typeof EngineModule | null>(null);
  const [construction, setConstruction] = useState<Construction | null>(null);
  const [counting, setCounting] = useState<number | null>(null);
  const writing = useRef(false);
  const cancelConstruction = useRef<(() => void) | null>(null);
  const cancelWalk = useRef<(() => void) | null>(null);
  /** "We did it!" waiting for its turn: dropped when the island goes. */
  const done = useRef<Turn | null>(null);

  useEffect(
    () => () => {
      cancelConstruction.current?.();
      cancelWalk.current?.();
      done.current?.drop();
    },
    [],
  );

  // Every child's learner facts, once per visit to the island: the sheet, its hint and the island's
  // plan (#362) all go by this one reading.
  const learnerFacts = useMemo(() => {
    let reading: Promise<UnlockFacts> | null = null;
    const read = async () => {
      // The unlock facts load with the engine, off the shell's path (02 §6a).
      const [engine, { familyFacts, loadFamilyLearners }] = await Promise.all([
        import('@number-island/engine'),
        import('./familyFacts'),
      ]);
      const profiles = (await store.allProfiles()).filter((p) => p.deletedAt === undefined);
      return familyFacts(
        engine,
        graph,
        await store.island(),
        await loadFamilyLearners(store, profiles),
        store.now(),
      );
    };
    return () => {
      reading ??= read();
      return reading;
    };
  }, [store, graph]);
  useEffect(() => {
    let alive = true;
    (async () => {
      const engine = await import('@number-island/engine');
      if (alive) setEngine(engine);
      const facts = await learnerFacts();
      if (alive) setLearners(facts);
    })().catch(raise);
    return () => {
      alive = false;
    };
  }, [learnerFacts, raise]);

  // Residents whose arrival rule holds move in when the island opens, and again once the
  // family's learner facts are read (a skill rule). It also makes good a build that was
  // interrupted before its resident arrived.
  // A new resident changes who may ask for what: the island plans again (`onBuilt`).
  useEffect(() => {
    settleResidents(store, child.id, gameData, learners ?? {})
      .then((arrived) => {
        if (arrived > 0) onBuilt();
      })
      .catch(raise);
  }, [store, child.id, gameData, learners, raise, onBuilt]);

  // Read only while it is asked for: the sheet is open, a plot is being chosen, or a hand points.
  const surveying = sheetOpen || chosen !== null || hinting;
  const sites = useMemo(
    () => (engine && island && surveying ? engine.surveySites(gameData, island) : null),
    [engine, gameData, island, surveying],
  );
  const facts = useMemo(
    () => (island ? { ...learners, ...islandFacts(island) } : null),
    [island, learners],
  );
  const cards = useMemo(
    () =>
      island && inventory && facts
        ? buildCards(gameData, island, inventory, facts, sites ?? undefined)
        : [],
    [gameData, island, inventory, facts, sites],
  );
  /** What makes the island bigger next: the picture on a card that waits for that. */
  const growth = useMemo(
    () => (island && facts ? growthHint(gameData, island, facts, sites ?? undefined) : null),
    [gameData, island, facts, sites],
  );
  const placing = useMemo(
    () => (chosen && sites ? { ...chosen, anchors: [...sites.offers(chosen.building.id)] } : null),
    [chosen, sites],
  );
  const asks = chosen?.asks;
  useEffect(() => {
    if (!asks) return;
    setPlacing(null);
    setSheetOpen(true);
  }, [asks]);
  // The choice ends by itself when another tablet has put the same building up meanwhile (it stands
  // on the map, and no line is needed), or when the last place went to another one. The answer of a
  // write comes first: it may be about the price.
  const settled = !placing || writingNow || asks;
  const stands = !settled && island && builtInstance(island, placing.building.id) !== null;
  const over = stands || (!settled && !placing.anchors.length);
  useEffect(() => {
    if (!over) return;
    setPlacing(null);
    if (!stands) say('ui.build.noroom');
  }, [over, stands, say]);
  const next = useMemo(() => (island ? nextStone(gameData, island) : null), [gameData, island]);

  // The residents this tablet's own build, upgrade or stone brought: the ones the settle pass after
  // its write wrote (the arrival moment tells them from one that came by sync). `writingNow` is
  // true from the start of a write until they are known.
  const brought = useRef(new Set<string>());
  const bring = useCallback((id: string) => {
    brought.current.add(id);
  }, []);
  const write = useCallback(
    (fn: () => Promise<void>) => {
      if (writing.current) return;
      writing.current = true;
      setWritingNow(true);
      fn()
        .catch(raise)
        .finally(() => {
          writing.current = false;
          setWritingNow(false);
        });
    },
    [raise],
  );

  const endConstruction = useCallback(() => {
    cancelConstruction.current?.();
    cancelConstruction.current = null;
    setConstruction(null);
    // The step ended by itself (or by Skip): "We did it!" in its turn, never cut by the newcomer.
    done.current = inTurn(audio, () => audio.say('ui.build.done'));
  }, [audio]);

  const startConstruction = useCallback(
    (c: Construction) => {
      setConstruction(c);
      say('ui.build.working');
      cancelConstruction.current?.();
      cancelConstruction.current = buildClock.current.after(CONSTRUCTION_MS, endConstruction);
      onBuilt();
    },
    [say, endConstruction, onBuilt],
  );

  const buy = useCallback(
    (card: BuildCard) => {
      if (card.state !== 'ready') return;
      setSheetOpen(false);
      if (card.instanceId === null) {
        setRefused(null);
        setPlacing(card);
        say('ui.build.place');
        return;
      }
      write(async () => {
        const r = await upgradeBuilding(store, child.id, gameData, card, bring);
        if (r.ok) startConstruction({ ...r, footprint: card.building.footprint });
        else say('ui.build.short.wait');
      });
    },
    [store, child.id, gameData, say, write, startConstruction, bring],
  );

  const place = useCallback(
    (plot: Plot) => {
      const card = placing;
      if (!card) return;
      write(async () => {
        const r = await placeBuilding(store, child.id, gameData, card, plot, bring);
        if (!r.ok && r.reason === 'price') {
          // The child may have gone back meanwhile, and chosen again: that choice is not asked about.
          return setPlacing((c) => (c && c === chosen ? { ...c, asks: true } : c));
        }
        // Refused only because of the plot: nothing was written, and the child picks another one.
        if (!r.ok && (r.reason === 'taken' || r.reason === 'held')) {
          setRefused(plot);
          say('ui.build.other');
          return;
        }
        setPlacing(null);
        if (r.ok) startConstruction({ ...r, footprint: card.building.footprint });
        else if (r.reason === 'short') say('ui.build.short.wait');
        // Else another tablet has just put it up: it stands on the map, and no line is needed.
      });
    },
    [placing, chosen, store, child.id, gameData, say, write, startConstruction, bring],
  );

  const walk = useCallback(
    (stones: readonly number[]) => {
      cancelWalk.current?.();
      // The walk starts now: it replaces whatever is being said (an earlier walk included).
      audio.cancelSpeech();
      let alive = true;
      let cancelStep = () => {};
      cancelWalk.current = () => {
        alive = false;
        cancelStep();
      };
      const step = (i: number) => {
        const n = stones[i];
        if (n === undefined) {
          cancelWalk.current = null;
          setCounting(null);
          return;
        }
        setCounting(n);
        // A stone is the counted one until its step has passed and its number is said in full:
        // a long number ("one hundred ten") is never cut off by the next stone.
        let waiting = 2;
        const next = () => {
          waiting -= 1;
          if (waiting === 0 && alive) step(i + 1);
        };
        audio
          .sayPhrases([{ number: n }])
          .catch(() => {})
          .then(next);
        cancelStep = buildClock.current.after(COUNT_STEP_MS, next);
      };
      step(0);
    },
    [audio],
  );

  /** Counts on aloud to a stone that was laid elsewhere (Road Crew's parade). */
  const countOn = useCallback((to: number) => walk(countingWalk(gameData, to)), [walk, gameData]);

  const layStone = useCallback(() => {
    write(async () => {
      const r = await layNextStone(store, child.id, gameData, bring);
      if (r.ok) {
        walk(countingWalk(gameData, r.to));
        // The longer road brought a resident: the requests are planned again with them.
        if (r.arrived > 0) onBuilt();
      } else if (r.reason === 'short') say('ui.road.short');
    });
  }, [store, child.id, gameData, say, write, walk, onBuilt, bring]);

  return {
    /** Whether this tablet's own build, upgrade or stone brought this resident. */
    broughtHere: (id: string) => brought.current.has(id),
    /** True while this tablet writes a build, an upgrade or a stone (who it brings is not known yet). */
    writing: writingNow,
    /** The island and the Storehouse are read: the cards say what can be built. */
    ready: island !== undefined && inventory !== undefined && engine !== null,
    cards,
    /** What the sheet's unlock rules read of the children: one reading for the whole visit. */
    learnerFacts,
    growth,
    sheetOpen,
    /** True once the sheet was opened: its code is loaded then. */
    sheetUsed,
    openSheet: () => {
      setSheetUsed(true);
      setSheetOpen(true);
    },
    closeSheet: () => setSheetOpen(false),
    buy,
    placing,
    /** What the guide says while a plot is chosen (shown, and said again by its speaker). */
    placeLine: refused ? ('ui.build.other' as const) : ('ui.build.place' as const),
    refused,
    place,
    cancelPlacing: () => setPlacing(null),
    construction,
    skipConstruction: endConstruction,
    counting,
    countOn,
    /** The road's next stone, when one can be laid, and whether the family has a stone for it. */
    next,
    hasStone: (inventory?.materials[ROAD_MATERIAL] ?? 0) >= ROAD_STONE_COST,
    layStone,
  };
}

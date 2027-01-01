// Plays one simulated family for the scenario's days, session by session, in the order the app does
// things (`ChildHomePage`, `IslandHub`, `WorkshopHost`), and records what docs/BENCHMARK.md defines.
// Every rule is the app's own: the plan and where its requests are played, the runners, what a
// request pays, the build sheet, the build, road and arrival writes, and the first run's steps.
//
// Left out, because nothing they write changes a menu, a price or a credit: badges and their cards,
// decorating, the weekly event, gifts and milestones.

import * as engine from '@number-island/engine';
import { createRng, evaluateUnlock, islandFacts, type UnlockFacts } from '@number-island/engine';
import { createLearner, PROFILES, TIMING } from '@number-island/engine/sim';
import {
  type AnyEventEnvelope,
  type BuildingId,
  type ChildId,
  type ChildProfile,
  type ChildSettings,
  defaultChildSettings,
  type GameData,
  type InventoryState,
  type IslandState,
  type PlannedRequest,
} from '@number-island/shared';
import { ensureGradePlacement } from '@/data/gradePlacement';
import { currentAdventureId } from '@/data/placementEvents';
import { festivalFor } from '@/festival/settle';
import { offerHelpful } from '@/island/askingFriend';
import {
  layNextStone,
  placeBuilding,
  settleResidents,
  upgradeBuilding,
} from '@/island/building/actions';
import { familyFacts, loadFamilyLearners } from '@/island/building/familyFacts';
import { type BuildCard, buildCards, freeAnchors, nextStone } from '@/island/building/rules';
import {
  beforeFirstBuild,
  type FirstBuildTarget,
  firstBuildTarget,
  firstRunStep,
  hasBuilt,
  isNewcomer,
} from '@/island/firstRun';
import { islandNames } from '@/island/naming/names';
import {
  type IslandPlan,
  isRemediation,
  planIslandRequests,
  strandStep,
  warmupDue,
  withWarmup,
} from '@/island/planRequests';
import { placementHosts } from '@/island/requestCards';
import { adventureState, localDay } from '@/placement/adventure';
import { cargoRule, payCargo } from '@/placement/cargo';
import * as strands from '@/placement/strand';
import { childContext } from '@/runner/childContext';
import { createRemediationQueue } from '@/runner/remediationQueue';
import type { QueuedRemediation } from '@/runner/TaskRunner';
import { requestResult } from '@/workshops/requestResult';
import type { BenchmarkContent } from './content';
import { BenchmarkError, checkRun, LIMITS, progressGuard } from './guard';
import type { FinishMenu, Intervention, Plan } from './intervention';
import {
  addCounts,
  type BuildFact,
  type ChildFacts,
  countMenu,
  emptyCounts,
  firstNewWorkshop,
  LONG_STREAK,
  leftAtEnd,
  matching,
  neededNow,
  newWorkshops,
  paysAny,
  pierCards,
  type RunFacts,
  suitableWorkshop,
} from './metrics';
import { ASSUMPTIONS, following, type IslandView, POLICIES } from './policy';
import {
  type Clock,
  type PlayingChild,
  type PlaySession,
  playProbes,
  playRequest,
  playStrandCheck,
  type World,
} from './request';
import { type Access, DAYS_PER_WEEK, type Scenario, type ScenarioChild } from './scenarios';
import { type BenchmarkStore, createMemoryStore, type StoreFactory } from './store';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
/**
 * The first simulated day: a Monday, 15:00 UTC, after school. It is not before the start date of the K
 * offset rule (04 §2.4, `kKeepsOffsetFromTs`), so the benchmark plays the rule children play now.
 */
export const START = Date.UTC(2027, 0, 4, 15);

/** What a gift to the crew of the weekly event is spent on (`Intervention.crew`). */
export const CREW_REF = 'festival-crew';

/** The name, the boxes, the first build, and one more look at what is next. */
const FIRST_RUN_STEPS = 4;

/** A menu as the child saw it, for the checks against the app's own screen. */
export interface MenuMoment {
  ts: number;
  childId: ChildId;
  sessionId: string;
  sessionStartedAt: number;
  budgetMinutes: number;
  plan: IslandPlan;
  cards: readonly BuildCard[];
  mini: strands.MiniPlacement | null;
  /** For each card, whether it counts as played on the pier. */
  onPier: readonly boolean[];
  /** The request as it is played, the warmup included. */
  picked: PlannedRequest;
  /** What was waiting in the remediation queue when the menu was planned. */
  remediation: QueuedRemediation | null;
  /** The device's note that today's boxes ended early (`placement/deviceNotes.ts`). */
  rested: { placementId: string; day: string } | null;
  /** How many events the log held. */
  events: number;
}

export interface FamilyInput {
  /** What is played: `runBenchmark` has applied the intervention's `content` and bound it. */
  content: BenchmarkContent;
  scenario: Scenario;
  seed: number;
  days: number;
  intervention: Intervention;
  /** The store to play on; the in-memory one when absent. */
  createStore?: StoreFactory;
  onMenu?(moment: MenuMoment): void;
}

export interface FamilyRun {
  facts: RunFacts;
  events: AnyEventEnvelope[];
  store: BenchmarkStore;
  profiles: ChildProfile[];
}

interface Player extends PlayingChild {
  spec: ScenarioChild;
  settings: ChildSettings;
  facts: ChildFacts;
  noMatchStreak: number;
  noCreditStreak: number;
  /** The day a frustration stop ended the adventure's mini-session (the app's device note). */
  rested: { placementId: string; day: string } | null;
  /** The building suggested with the child's last menu (an intervention's), or null. */
  suggested: BuildingId | null;
  /** Whether the child goes by a suggestion on this visit to the island. */
  going: boolean;
  /** Draws `going` for a visit; null when the intervention assumes nothing. */
  goes: (() => boolean) | null;
}

const uuid = (group: string, n: number) =>
  `01900000-${group}-7000-8000-${n.toString(16).padStart(12, '0')}`;

/** A child of nobody: the role is the only name. */
function profileOf(
  spec: ScenarioChild,
  id: ChildId,
  familyId: string,
  skip: boolean,
): ChildProfile {
  return {
    id,
    familyId,
    name: spec.role,
    birthYear: spec.grade === 'K' ? 2020 : 2018,
    grade: spec.grade,
    advanced: spec.level === 'advanced',
    avatar: {
      skinTone: 's03',
      faceShape: 'round',
      hairStyle: 'short',
      hairColor: 'brown',
      eyeShape: 'round',
      eyeColor: 'brown',
      eyebrows: 'soft',
      glasses: null,
      freckles: false,
      beautyMark: false,
      top: 'tee',
      topColor: 'blue',
      bottom: 'shorts',
      bottomColor: 'green',
      shoes: 'sneakers',
      shoesColor: 'red',
      hat: null,
      accessory: null,
      buddy: 'nib',
    },
    picturePasswordHash: null,
    guide: 'shelly',
    avatarMade: true,
    ...(skip ? { skipPlacement: true as const } : {}),
    createdAt: 0,
    updatedAt: 0,
  };
}

/**
 * The island of a fixed-access scenario. `fixed-starter` is the first day's island. `fixed-full` has
 * every ring, the whole road and every workshop at level 1, and the residents those bring; no home
 * stands, so a resident who comes with a home is not there.
 */
export function fixedIsland(gameData: GameData, access: Exclude<Access, 'evolving'>): IslandState {
  let island: IslandState = engine.initIsland(gameData);
  if (access === 'fixed-starter') return island;
  island = {
    ...island,
    ringsUnlocked: gameData.island.rings.length,
    roadLength: Math.max(0, ...gameData.island.road.map((s) => s.n)),
  };
  for (const b of gameData.buildings) {
    if (b.kind !== 'workshop') continue;
    const [plot] = freeAnchors(gameData, island, b.footprint);
    if (!plot) throw new BenchmarkError(`no room for ${b.id} on the full island`);
    const instance = { buildingId: b.id, plot, level: 1 as const, placedBy: null, ts: START };
    island = { ...island, buildings: { ...island.buildings, [b.id]: instance } };
  }
  for (let settled = false; !settled; ) {
    settled = true;
    for (const r of gameData.residents) {
      if (r.arrival.via === 'start' || r.id in island.residents) continue;
      if (!evaluateUnlock(r.arrival.unlock, islandFacts(island))) continue;
      const arrived = { arrivedTs: START, homeInstanceId: null };
      island = { ...island, residents: { ...island.residents, [r.id]: arrived } };
      settled = false;
    }
  }
  return island;
}

export async function playFamily(input: FamilyInput): Promise<FamilyRun> {
  if (new Date(START).getTimezoneOffset() !== 0)
    throw new BenchmarkError('the benchmark runs with TZ=UTC: a local day is part of its results');
  const { content, scenario, seed, days, intervention } = input;
  const { gameData, graph } = content;
  const evolving = scenario.access === 'evolving';
  const fixed = scenario.access === 'evolving' ? null : fixedIsland(gameData, scenario.access);

  let now = START;
  const clock: Clock = {
    now: () => now,
    advance: (ms) => {
      if (!(ms >= 0)) throw new BenchmarkError(`the clock cannot move by ${ms} ms`);
      now += ms;
    },
  };
  let ids = 0;
  const newId = () => {
    ids += 1;
    return uuid('e000', ids);
  };

  // The seed names the child, so every scenario of a seed plays the same children, and the plans
  // (seeded by the child's id and the time) differ from seed to seed.
  const root = createRng(seed).fork('benchmark');
  const players: Player[] = scenario.children.map((spec, i) => {
    const id = uuid('c000', seed * 16 + i);
    const profile = profileOf(spec, id, uuid('f000', seed), scenario.placement === 'skipped');
    const settings: ChildSettings = {
      ...defaultChildSettings(spec.grade),
      ...(spec.sessionMinutes !== undefined ? { sessionMinutes: spec.sessionMinutes } : {}),
    };
    const base = spec.grade === 'K' ? PROFILES.K : PROFILES.G2;
    const own = root.fork(`child:${spec.role}`);
    // Draws of their own, so the child's other choices are the baseline's.
    const { follows } = intervention;
    const visits = own.fork('visits');
    return {
      spec,
      profile,
      settings,
      context: childContext(profile, settings),
      learner: createLearner(
        graph,
        { ...base, advanced: profile.advanced },
        own.int(0, 0x7fffffff),
        START,
      ),
      rng: own.fork('choices'),
      slips: own.fork('slips'),
      itemsMet: new Set(),
      templatesMet: new Set(),
      facts: {
        weeks: Array.from({ length: Math.ceil(days / DAYS_PER_WEEK) }, emptyCounts),
        longestNoMatchStreak: 0,
        longNoMatchStreaks: 0,
        longestNoCreditStreak: 0,
        firstSuitable: null,
      },
      noMatchStreak: 0,
      noCreditStreak: 0,
      rested: null,
      suggested: null,
      going: false,
      goes: follows === undefined ? null : () => visits.bool(follows),
    };
  });
  const profiles = players.map((p) => p.profile);
  const store = await (input.createStore ?? createMemoryStore)({
    content,
    profiles,
    settings: new Map(players.map((p) => [p.profile.id, p.settings])),
    now: clock.now,
    newId,
  });
  const world: World = { engine, content, store, clock, remediation: createRemediationQueue() };
  const appPlan: Plan = (e, planInput) => planIslandRequests(e, planInput);
  const plan = intervention.plan?.(appPlan) ?? appPlan;
  const appMenu: FinishMenu = async (menu) => ({
    plan: await offerHelpful(menu.engine, menu.planned, menu.family),
    suggested: null,
  });
  const finish = intervention.menu?.(appMenu) ?? appMenu;

  // ---------- what the family did ----------

  let day = 0;
  let requests = 0;
  let activeMs = 0;
  let sinceBuild = 0;
  let longestStall = 0;
  /** The day of play on which the family last gave something to the crew of an event. */
  let suppliedOn = 0;
  const builds: BuildFact[] = [];
  /** Recipes seen unlocked and not built yet: the family requests played when each was first seen. */
  const unbuilt = new Map<string, { card: BuildCard; since: number }>();
  const stock: RunFacts['stock'] = [];
  const isNewWorkshop = newWorkshops(gameData);
  const keyOf = (c: BuildCard) => `${c.building.id}@${c.level}`;
  const week = () => Math.floor(day / DAYS_PER_WEEK) + 1;
  const oneDecimal = (n: number) => Math.round(n * 10) / 10;
  /** Active minutes the family has played, the open session's included. */
  let sessionStart = START;
  const minutes = () => oneDecimal((activeMs + (now - sessionStart)) / 60_000);

  const see = (cards: readonly BuildCard[]) => {
    for (const card of cards)
      if (card.state !== 'locked' && !unbuilt.has(keyOf(card)))
        unbuilt.set(keyOf(card), { card, since: requests });
  };
  const noteBuild = (card: BuildCard) => {
    builds.push({
      buildingId: card.building.id,
      level: card.level,
      kind: card.building.kind,
      cost: card.needs.reduce((sum, n) => sum + n.need, 0),
      day: day + 1,
      week: week(),
      requests,
      minutes: minutes(),
      waited: requests - (unbuilt.get(keyOf(card))?.since ?? requests),
    });
    unbuilt.delete(keyOf(card));
    sinceBuild = 0;
  };

  // ---------- the island ----------

  const starting = intervention.startingMaterials?.(scenario) ?? scenario.startingMaterials;
  const islandNow = async (): Promise<IslandState> => fixed ?? (await store.island());
  const inventoryNow = async (): Promise<Pick<InventoryState, 'materials'>> =>
    fixed ? { materials: { ...starting } as Record<string, number> } : await store.inventory();

  /** Which plots leave a place for every building (05 §6), read once per island as the app does. */
  let surveyed: { island: IslandState; sites: engine.SiteSurvey } | null = null;
  const sitesOf = (island: IslandState): engine.SiteSurvey => {
    if (surveyed?.island !== island)
      surveyed = { island, sites: engine.surveySites(gameData, island) };
    return surveyed.sites;
  };

  const viewNow = async (learners: Partial<UnlockFacts>): Promise<IslandView> => {
    const island = await islandNow();
    const inventory = await inventoryNow();
    const facts = { ...learners, ...islandFacts(island) };
    return {
      cards: buildCards(gameData, island, inventory, facts, sitesOf(island)),
      materials: inventory.materials,
    };
  };

  const build = async (child: Player, card: BuildCard) => {
    const id = child.profile.id;
    // The plots the island offers, not every plot the building fits on (`card.anchors`).
    const offered = sitesOf(await store.island()).offers(card.building.id);
    const result =
      card.instanceId === null
        ? await placeBuilding(store, id, gameData, card, child.rng.pick(offered))
        : await upgradeBuilding(store, id, gameData, card);
    if (!result.ok) throw new BenchmarkError(`${keyOf(card)} was ready, but: ${result.reason}`);
    clock.advance(ASSUMPTIONS.buildMs);
    noteBuild(card);
  };

  const familyLearners = async (): Promise<UnlockFacts> =>
    familyFacts(engine, graph, await islandNow(), await loadFamilyLearners(store, profiles), now);

  /** What opening the island does (`useIslandBuild`): the family's facts are read, arrivals settled. */
  const open = async (child: Player): Promise<UnlockFacts> => {
    const id = child.profile.id;
    const learners = await familyLearners();
    if (!evolving) return learners;
    // The app settles arrivals when the island opens and again once the family's facts are read.
    await settleResidents(store, id, gameData, {});
    await settleResidents(store, id, gameData, learners);
    return learners;
  };

  /**
   * An intervention's use for what is spare (`crew`): once on each day of play a weekly event falls
   * on. The benchmark plays no event, so the days since the last one are all days of play. Asked after
   * building and again when the session ends, because its last request can bring what is spare.
   */
  const supplyCrew = async (id: ChildId, learners: UnlockFacts) => {
    if (!intervention.crew || !evolving) return;
    const { daysOfPlaySinceLast: played } = (await store.island()).festival;
    const every = festivalFor(gameData, 1)?.everyDaysOfPlay;
    if (!every || played === 0 || played % every !== 0 || suppliedOn === played) return;
    const gift = intervention.crew(await viewNow(learners));
    if (!gift) return;
    suppliedOn = played;
    await store.append(
      'material.spent',
      { materials: gift, purpose: { kind: 'decor', ref: CREW_REF } },
      { childId: id },
    );
  };

  /** The build sheet as this child goes by it: the suggestion first, when they follow it. */
  const toChild = (child: Player, view: IslandView): IslandView =>
    child.going ? following(view, child.suggested, child.spec.policy) : view;

  /** What a visit to the island does before the next card is picked. */
  const visit = async (child: Player, over: () => boolean): Promise<UnlockFacts> => {
    const id = child.profile.id;
    const learners = await open(child);
    if (!evolving) return learners;
    const policy = POLICIES[child.spec.policy];
    child.going = child.goes?.() ?? false;
    const step = progressGuard(`${scenario.id}: building`, LIMITS.buildsPerVisit, clock.now);
    while (!over()) {
      step();
      const sheet = await viewNow(learners);
      see(sheet.cards);
      const view = toChild(child, sheet);
      const card = policy.build(view, child.rng);
      if (card) {
        await build(child, card);
        continue;
      }
      const stone = nextStone(gameData, await store.island());
      if (!stone || !policy.layStone(view, child.rng)) break;
      const laid = await layNextStone(store, id, gameData);
      if (!laid.ok) break;
      clock.advance(ASSUMPTIONS.stoneMs);
    }
    await supplyCrew(id, learners);
    return learners;
  };

  /** The island's plan, in the order `IslandHub`'s plan effect makes it. */
  const planMenu = async (child: Player, session: PlaySession, learners: UnlockFacts) => {
    const id = child.profile.id;
    await ensureGradePlacement(engine, store, graph, child.context);
    const step = await strandStep(
      store,
      id,
      async () => strands,
      (rules) => rules.settleStrandPlacements(engine, store, graph, child.context),
    );
    const state = await store.skillStates(id);
    if (!state) throw new BenchmarkError(`no learner state for ${id}`);
    const remediation = world.remediation.peek(id);
    const island = await islandNow();
    const inventory = await inventoryNow();
    const planInput = {
      placedAt: step.placedAt,
      child: child.context,
      state,
      graph,
      gameData,
      island,
      inventory,
      now,
      minutes: Math.max(1, Math.ceil((session.budgetMs - session.elapsedMs()) / 60_000)),
      ...(remediation ? { remediation } : {}),
    };
    const planned = plan(engine, planInput);
    if (planned.requests.length === 0) throw new BenchmarkError('the plan holds nothing to play');
    if (remediation && !planned.requests.some(isRemediation)) world.remediation.take(id);
    const mini =
      step.strands?.findMiniPlacement(engine, {
        requests: placementHosts(planned.requests),
        events: step.events,
        graph,
        child: child.context,
        state,
      }) ?? null;
    // As the island does before the menu shows: a friend may ask for what the family lacks.
    const log = { events: step.events, island };
    const { plan: offered, suggested } = beforeFirstBuild({ child: child.profile, log, gameData })
      ? { plan: planned, suggested: null }
      : await finish({
          engine,
          planInput,
          planned,
          family: {
            gameData,
            island,
            inventory,
            check: mini?.requestId ?? null,
            facts: async () => learners,
          },
        });
    child.suggested = suggested;
    return { planned: offered, mini, remediation };
  };

  // ---------- one session ----------

  const playSession = async (child: Player) => {
    const id = child.profile.id;
    const counts = child.facts.weeks[week() - 1];
    if (!counts) throw new BenchmarkError(`no week ${week()}`);
    const budgetMinutes = child.settings.sessionMinutes;
    const sessionId = newId();
    sessionStart = now;
    child.templatesMet.clear();
    let mathMs = 0;
    let items = 0;
    const session: PlaySession = {
      sessionId,
      budgetMs: budgetMinutes * 60_000,
      elapsedMs: () => now - sessionStart,
      windingDown: () => now - sessionStart >= budgetMinutes * 60_000,
      recordMath: (ms) => {
        mathMs += ms;
      },
      recordItem: () => {
        items += 1;
      },
      counts,
    };
    const model = engine.learnerModelFor(graph, { childId: id, isK: child.context.isK });
    const dueAtStart = async () => {
      const state = await store.skillStates(id);
      return state ? model.dueReviews(state, sessionStart).map((d) => d.skillId) : [];
    };
    const due = await dueAtStart();
    await store.append(
      'session.started',
      { sessionId, budgetMinutes, trigger: 'child' },
      { childId: id },
    );
    const ended = await firstRun(child, session);
    if (!ended) await playIsland(child, session);
    if (intervention.crew) await supplyCrew(id, await familyLearners());
    const still = new Set(await dueAtStart());
    counts.sessions += 1;
    counts.activeMs += session.elapsedMs();
    counts.reviewsDue += due.length;
    counts.reviewsDone += due.filter((s) => !still.has(s)).length;
    await store.append(
      'session.ended',
      {
        sessionId,
        reason: 'wind-down',
        activeMs: session.elapsedMs(),
        mathMs: Math.min(mathMs, session.elapsedMs()),
        items,
      },
      { childId: id },
    );
    activeMs += session.elapsedMs();
    sessionStart = now;
  };

  /** The boxes become materials (`ChildHomePage`): whatever the placement still owes is paid. */
  const payBoxes = async (child: Player, sessionId: string) => {
    const id = child.profile.id;
    const home = firstBuildTarget(gameData, { buildings: {} });
    if (!home) return;
    const events = await store.events();
    const target = firstBuildTarget(gameData, await store.island());
    const newcomer = isNewcomer(events, id) && !hasBuilt(events, id);
    const rule = cargoRule(home.recipe, newcomer && target ? target.recipe : null);
    await payCargo(store, id, currentAdventureId(events, id), rule, sessionId);
  };

  /**
   * The island behind the first run's name and build sheets. It opens and plans as on any visit, so
   * the grade's starting level is written there, though no card can be picked yet.
   */
  const openBehindSheet = async (child: Player, session: PlaySession): Promise<UnlockFacts> => {
    const learners = await open(child);
    await planMenu(child, session, learners);
    return learners;
  };

  /** The child's first-run steps until the island is free. True when the day ended with one. */
  const firstRun = async (child: Player, session: PlaySession): Promise<boolean> => {
    const id = child.profile.id;
    let boxesDone = false;
    for (let turn = 0; turn < FIRST_RUN_STEPS; turn += 1) {
      await payBoxes(child, session.sessionId);
      const next = firstRunStep({
        child: child.profile,
        madeHere: false,
        log: { events: await store.events(), island: await store.island() },
        gameData,
        boxesDone,
        left: false,
      });
      if (next === 'name') {
        await openBehindSheet(child, session);
        const names = islandNames(gameData);
        const { name } = child.rng.pick(names);
        await store.append('island.named', { name }, { childId: id });
        clock.advance(ASSUMPTIONS.nameMs);
      } else if (next === 'boxes') {
        await playBoxes(child, session);
        boxesDone = true;
      } else if (next === 'build' && evolving) {
        const target = firstBuildTarget(gameData, await store.island());
        if (!target || session.windingDown()) return session.windingDown();
        // Without a place for the home the child closes the sheet, and the island is free.
        if (await firstBuild(child, target, await openBehindSheet(child, session))) return true;
        return session.windingDown();
      } else return session.windingDown();
      if (session.windingDown()) return true;
    }
    throw new BenchmarkError(`${scenario.id}: the first run never ends`);
  };

  /** The first build, or false when the home has no place now (05 §6): then nothing is built. */
  const firstBuild = async (
    child: Player,
    target: FirstBuildTarget,
    learners: UnlockFacts,
  ): Promise<boolean> => {
    const view = await viewNow(learners);
    see(view.cards);
    const card = view.cards.find(
      (c) => c.building.id === target.building.id && c.level === target.level,
    );
    if (card?.state === 'no-room') return false;
    if (card?.state !== 'ready')
      throw new BenchmarkError(
        `the boxes did not pay for ${target.building.id} level ${target.level}: they deal out what level 1 takes, over and over, and stop with the last box`,
      );
    await build(child, card);
    return true;
  };

  /** Today's boxes of the placement adventure (`PlacementScreen`). */
  const playBoxes = async (child: Player, session: PlaySession) => {
    const id = child.profile.id;
    const adventure = adventureState(engine, {
      events: await store.events(),
      graph,
      child: child.context,
      restedDay: child.rested,
      now,
    });
    if (adventure.status === 'finish' && adventure.run)
      await store.append('placement.completed', engine.completePlacement(adventure.run), {
        childId: id,
      });
    if ((adventure.status !== 'invite' && adventure.status !== 'play') || !adventure.run) return;
    const run = await playProbes(world, child, session, adventure.run, { dayOf: localDay });
    if (run.session.ended === 'frustration' && run.done === null)
      child.rested = { placementId: run.placementId, day: localDay(now) };
  };

  const playIsland = async (child: Player, session: PlaySession) => {
    const id = child.profile.id;
    const { counts } = session;
    let warmedUp = false;
    const step = progressGuard(`${scenario.id}: session`, LIMITS.requestsPerSession, clock.now);
    while (!session.windingDown()) {
      step();
      const learners = await visit(child, session.windingDown);
      if (session.windingDown()) return;
      const { planned, mini, remediation } = await planMenu(child, session, learners);
      const menu = planned.requests;
      const view = await viewNow(learners);
      const onPier = pierCards(gameData, mini);
      countMenu(counts, menu, onPier);
      if (evolving) counts.buildMenus += 1;
      const needed = evolving ? neededNow(view.cards, isNewWorkshop) : null;
      if (needed) {
        counts.eligibleMenus += 1;
        if (menu.some((r) => paysAny(r, needed.any))) counts.eligibleMenusAnyRecipe += 1;
        const { workshop } = needed;
        if (workshop) {
          counts.workshopMenus += 1;
          if (menu.some((r) => paysAny(r, workshop))) counts.workshopMenusMatch += 1;
        }
        if (menu.some((r) => paysAny(r, needed.target))) {
          counts.eligibleMenusMatch += 1;
          child.noMatchStreak = 0;
        } else {
          child.noMatchStreak += 1;
          if (child.noMatchStreak === LONG_STREAK) child.facts.longNoMatchStreaks += 1;
          child.facts.longestNoMatchStreak = Math.max(
            child.facts.longestNoMatchStreak,
            child.noMatchStreak,
          );
        }
      }
      if (evolving && child.facts.firstSuitable === null) {
        const built = await store.island();
        const suitable = suitableWorkshop(menu, built, gameData, isNewWorkshop, onPier);
        if (suitable)
          child.facts.firstSuitable = {
            buildingId: suitable,
            day: day + 1,
            requests,
            minutes: minutes(),
          };
      }

      const index = POLICIES[child.spec.policy].pick(menu, toChild(child, view), child.rng);
      const picked = menu[index];
      if (!picked) throw new BenchmarkError(`the policy picked card ${index} of ${menu.length}`);
      if (isRemediation(picked)) world.remediation.take(id);
      const check = mini?.requestId === picked.id ? mini : null;
      let played = picked;
      if (!check && warmupDue(planned.warmup, warmedUp)) {
        warmedUp = true;
        played = withWarmup(picked, planned.warmup);
      }
      if (input.onMenu)
        input.onMenu({
          ts: now,
          childId: id,
          sessionId: session.sessionId,
          sessionStartedAt: sessionStart,
          budgetMinutes: session.budgetMs / 60_000,
          plan: planned,
          cards: view.cards,
          mini,
          onPier: menu.map(onPier),
          picked: played,
          remediation: remediation ?? null,
          rested: child.rested,
          events: (await store.events()).length,
        });
      clock.advance(TIMING.requestOverheadMs);

      let brought: Readonly<Record<string, number | undefined>>;
      if (check) {
        brought = await playStrandCheck(
          world,
          child,
          session,
          picked,
          check.strand,
          check.placementId,
        );
        counts.strandChecks += 1;
      } else {
        const { summary, laid } = await playRequest(world, child, session, played);
        brought = requestResult(picked.id, summary.materials, [], laid).materials;
        if (laid !== null) counts.paradeStones += 1;
      }
      if (onPier(picked)) counts.requestsPier += 1;
      else counts.requestsThemed += 1;
      counts.requests += 1;
      requests += 1;
      const units = Object.values(brought).reduce<number>((n, v) => n + (v ?? 0), 0);
      counts.units += units;
      if (needed) {
        if (paysAny(picked, needed.target)) counts.picksMatch += 1;
        if (needed.workshop && matching(brought, needed.workshop) > 0) counts.workshopCredit += 1;
        counts.eligibleUnits += units;
        const matched = matching(brought, needed.target);
        counts.unitsMatch += matched;
        if (matched > 0) {
          counts.creditMatch += 1;
          child.noCreditStreak = 0;
        } else {
          child.noCreditStreak += 1;
          child.facts.longestNoCreditStreak = Math.max(
            child.facts.longestNoCreditStreak,
            child.noCreditStreak,
          );
        }
        sinceBuild += 1;
        longestStall = Math.max(longestStall, sinceBuild);
      } else sinceBuild = 0;
    }
  };

  // ---------- the days ----------

  if (Object.values(starting).some((n) => (n ?? 0) > 0))
    await store.append(
      'material.produced',
      {
        sessionId: null,
        requestId: 'benchmark:start',
        workshopId: null,
        materials: starting,
      },
      { childId: players[0]?.profile.id ?? null },
    );
  for (day = 0; day < days; day += 1) {
    let slot = 0;
    for (const child of players) {
      if (!child.spec.days.includes(day % DAYS_PER_WEEK)) continue;
      now = Math.max(now, START + day * DAY_MS + slot * HOUR_MS);
      slot += 1;
      await playSession(child);
    }
    if (evolving && ((day + 1) % DAYS_PER_WEEK === 0 || day === days - 1)) {
      const island = await store.island();
      const { materials } = await store.inventory();
      stock.push({
        materials: Object.fromEntries(
          Object.entries(materials).sort(([a], [b]) => (a < b ? -1 : 1)),
        ),
        road: island.roadLength,
        residents: Object.keys(island.residents).length,
      });
    }
  }

  // The build sheet as the run leaves it: the last request may have unlocked a recipe no visit has
  // shown yet, and a recipe locks again when a child loses the skill it needs.
  const finalCards = evolving ? (await viewNow(await familyLearners())).cards : [];
  const events = await store.events();
  checkRun(events, await store.inventory(), await store.island(), gameData);
  const total = players.reduce((sum, p) => p.facts.weeks.reduce(addCounts, sum), emptyCounts());
  if (total.requests === 0) throw new BenchmarkError('the family played no request');
  return {
    facts: {
      scenario: scenario.id,
      seed,
      children: Object.fromEntries(players.map((p) => [p.spec.role, p.facts])),
      builds,
      ...leftAtEnd([...unbuilt.values()], finalCards, requests),
      firstWorkshop: firstNewWorkshop(builds, isNewWorkshop),
      longestStall,
      stock,
    },
    events,
    store,
    profiles,
  };
}

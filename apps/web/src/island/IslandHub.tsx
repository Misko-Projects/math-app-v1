// The island, the child's home while a session runs (05 §2–§3, 06 §2; #22 part 1).
//
// - The map is the kit's island scene drawn from `foldIsland`: the land that is open, the stones
//   already laid and the buildings that stand. It is still: no camera, day lighting.
// - Requests (04 §6.3): the planner's requests as speech bubbles over their residents. A bubble
//   shows what the request makes (its material, once per unit); the speaker under it says the
//   resident's line and the material's name; a decor-only request (the Puzzle Tower) draws its
//   piece (`requestCards`). The first request not bound to the optional tower pulses.
//   A tap on a bubble goes straight into its workshop (05 §2: the first problem within 10 s).
// - Back from a request, what it made is shown beside the Storehouse, where it already is
//   (`material.produced`), and the island plans again, so the next bubbles reflect what was just
//   played (02 §5.4).
// - The Storehouse button opens the family's piles (`Storehouse`).
// - The island is the family's (05 §3; part 3, `shared/`): every child's avatar stands in the
//   corner, a building carries the badge of who placed it and a shared project the badges of who
//   gave to it, and a child whose placement lost its plots to a sibling's earlier one is told once.
// - Building (05 §6; part 2, `building/`): the Build button opens the recipe cards; a new building
//   then asks for one of the highlighted plots, and a build or an upgrade plays its construction
//   step (skippable). While a plot is chosen or a building goes up, the requests step aside.
// - The Numbered Road (05 §3): the next stone waits at the road's end. A tap on it (or on its
//   button) lays it for one stone from the Storehouse, and the walk counts on to it aloud.
//
// Wind-down (04 §6.4, 05 §8): no item is ever in progress here, so the session ends at once with
// the signal's reason and the sunset plays; one that came during a request plays on return.

import { type UnappliedMove, unappliedMoves } from '@number-island/engine/shell';
import type {
  BuildingId,
  ChildId,
  ChildProfile,
  NarrationKey,
  PhrasePart,
  PlannedRequest,
  Recipe,
} from '@number-island/shared';
import {
  BAND_CREST,
  BigButton,
  buildingArtFor,
  CLOUD_BANK_RISE,
  familyNumber,
  Guide,
  guideById,
  guideLabel,
  IconButton,
  IslandScene,
  icons,
  islandRoadPlan,
  Pebbling,
  PlacedBuilding,
  pebblingFromResident,
  plotBox,
  ReplayButton,
  type RequestCardInfo,
  RequestColumn,
  roadMarkBoxes,
  SCENE_H,
  SpeechBubble,
  sayLines,
  sayThrough,
  terrainOf,
  useNarrationText,
  useSpeech,
  useUiPreferences,
} from '@number-island/ui';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useNavigate } from 'react-router';
import { useAppServices } from '@/app/AppServices';
import { devFlag } from '@/app/devFlag';
import { recordDiagnostic } from '@/app/diagnostics';
import { ChildAvatar } from '@/app/picker/ChildAvatar';
import type { WindDownReason } from '@/app/session/SessionController';
import { useSession } from '@/app/session/SessionProvider';
import { ensureGradePlacement } from '@/data/gradePlacement';
import { useGoals, useInventory, useIsland, useProfiles, useSettings } from '@/data/hooks';
import { HoldToOpen } from '@/parent/HoldToOpen';
import type { GateHeldState } from '@/parent/ParentGateScreen';
import { childContext } from '@/runner/childContext';
import { remediationQueue } from '@/runner/remediationQueue';
import { loadRunner, useRaise } from '@/runner/useRequestRunner';
import { workshopFor } from '@/workshops/registry';
import { ArrivalCard, useArrivals } from './ArrivalCard';
import { ArrivedThings, arrivedLines } from './ArrivedThings';
import type { ActivityCue } from './activityCue';
import { BookIcon } from './book/BookIcon';
import { HammerIcon, StoneChip, StorehouseIcon } from './building/BuildIcons';
import { buildingName } from './building/rules';
import { useSceneMap } from './building/sceneMap';
import { anyFriend, type Hint, useHelp } from './building/useHelp';
import { useIslandBuild } from './building/useIslandBuild';
import { DressUpBadge } from './DressUpBadge';
import { useDecorate } from './decorate/useDecorate';
import { firstProblem } from './firstProblem';
import { beforeFirstBuild, type FirstBuildTarget } from './firstRun';
import { MovedInCard, ResidentAtDoor, useMovedIn, whenQuiet } from './firstRunMoments';
import { type HomeMoment, type Returned, useHomeMoments } from './homeMoments';
import { type PickedPlacement, type RequestMoments, useHub } from './hub';
import { inTurn, type Turn } from './inTurn';
import { landBox, roomCrop, useIslandRoom } from './layout';
import type { Lamp as LampCode, Words } from './lighthouse';
import {
  type IslandNameChoice,
  islandNames,
  markWelcomed,
  namedAs,
  nameIsland,
  welcomeDue,
} from './naming/names';
import {
  type IslandPlan,
  isRemediation,
  planIslandRequests,
  strandStep,
  warmupDue,
  withWarmup,
} from './planRequests';
import {
  placementHosts,
  recommendedRequest,
  requestPictures,
  requestPlace,
  rewardWords,
} from './requestCards';
import {
  BuildingBadges,
  displacedFor,
  displacedKeys,
  FamilyAvatars,
  familyMembers,
  makersOf,
  markDisplacedTold,
  undoneMove,
} from './shared/family';
import { useWindDownHere } from './useWindDownHere';
import { jarCount, WeeklyJar } from './WeeklyJar';

/**
 * A first-run step on the island (05 §10; `firstRun.ts` decides it). `name`: the name sheet opens
 * by itself; once the island has its name and the welcome has been said, `onNamed`. `build`: the
 * build sheet opens by itself on the first home; when it stands, its resident moves in, the guide
 * says the day is done and the day winds down.
 */
export type IslandFirstRun =
  | { kind: 'name'; onNamed: () => void; onLeave: () => void }
  | { kind: 'build'; target: FirstBuildTarget };

const BuildSheet = lazy(() => import('./building/BuildSheet'));
const HelpHand = lazy(() => import('./building/HelpHand'));
const MoveScreen = lazy(() => import('./move/MoveScreen'));
// Paged piles (#36), loaded after the home rather than with it: the boot's JS stays in budget.
const StorehouseSheet = lazy(() => import('./Storehouse'));
// Decorate mode, the decor on the map and the naming step load when they are first needed.
const DecorTray = lazy(() => import('./decorate/DecorTray'));
const PlaceLayer = lazy(() => import('./placing/PlaceLayer'));
const InHand = lazy(() => import('./placing/InHand'));
const DecorLayer = lazy(() => import('./decorate/DecorLayer'));
// The weekly event's sign (#25 slice 3): only while an event is on.
const FestivalLead = lazy(() => import('@/festival/FestivalLead'));
const NameSheet = lazy(() => import('./naming/NameSheet'));
// A grown-up's gift and treasure chest (#25 slice 4): loaded once the island holds one.
const HomeTreats = lazy(() => import('./treats/HomeTreats'));
const CollectionBook = lazy(() => import('./book/CollectionBook'));
// The home's own moments (homeMoments.ts), loaded with their art when one first shows.
const MasteryCard = lazy(() =>
  import('./moments/MomentCards').then((m) => ({ default: m.MasteryCard })),
);
const JarFullCard = lazy(() =>
  import('./moments/MomentCards').then((m) => ({ default: m.JarFullCard })),
);
const FestivalDoneCard = lazy(() =>
  import('./moments/MomentCards').then((m) => ({ default: m.FestivalDoneCard })),
);

/** The five petals of the decorate button's flower, round its centre. */
const PETALS = [0, 72, 144, 216, 288].map((a) => {
  const r = ((a - 90) * Math.PI) / 180;
  return { x: 24 + Math.cos(r) * 10, y: 18 + Math.sin(r) * 10 };
});

/**
 * The decorate button's picture (#36): one bold flower, five terracotta petals each over its darker
 * edge round a mustard centre, a stem and one leaf; its viewBox centred on what it draws.
 */
function FlowerIcon({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="-2.35 -3.6 52.7 52.7"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <path d="M24 26v19" stroke="var(--color-leaf-deep)" strokeWidth={4} strokeLinecap="round" />
      <path d="M24 40c-2-6-8-8-13-7 1 5 6 8 13 7Z" fill="var(--color-leaf-deep)" />
      <g
        fill="var(--color-coral)"
        stroke="var(--color-coral-deep)"
        strokeWidth={3.2}
        paintOrder="stroke"
      >
        {PETALS.map((p) => (
          <circle key={p.x} cx={p.x} cy={p.y} r={8} />
        ))}
      </g>
      <circle
        cx={24}
        cy={18}
        r={6}
        fill="var(--color-sunshine)"
        stroke="var(--color-sunshine-deep)"
        strokeWidth={3.2}
        paintOrder="stroke"
      />
    </svg>
  );
}

/** The island sign's picture: a flag on a pole (its viewBox centred on what it draws, #36). */
function FlagIcon({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="1.5 1 48 48" width={size} height={size} className={className} aria-hidden="true">
      <path d="M14 6v38" stroke="#8e6741" strokeWidth={5} strokeLinecap="round" />
      <path
        d="M16 8h22l-6 8 6 8H16Z"
        fill="#2f8f86"
        stroke="#1f6b63"
        strokeWidth={3}
        strokeLinejoin="round"
        paintOrder="stroke"
      />
      <path
        d="M19 11.5h13.5l-4 4.5 4 4.5H19"
        fill="none"
        stroke="#fbf6ea"
        strokeWidth={1.3}
        strokeDasharray="2.4 2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The home's sizes (06 §1, §4): the column beside the map holds the Storehouse, Build and the next
 * stone side by side (88 px each in K, 72 px with captions from G1) and the request cards (seven
 * 22 px pictures 12 px apart in a bubble); it
 * widens a little on a larger screen. A request's pictures are counted ("how many"): at least
 * 22 px; the friend who asks is drawn a little smaller on the smallest screen. `--home-column`,
 * and the screen's lines (#36), are set in styles.css (`.ni-home`).
 */

/** The narrowest view of the map, in scene units: the sandbar fills the screen on day one. */
const MIN_VIEW_W = 800;

/**
 * The pictures on the home's round buttons (Decorate, the Book, the sign, the Storehouse, Build):
 * drawn whole and centred at 11/18 of the button (`.ni-btn__picture`: 44 px in 72, 54 px in 88),
 * inside its dashed ring with a little air (#36). 44 px is their size before the style sheet.
 */
const HOME_PICTURE = { size: 44, className: 'ni-btn__picture' };

const units = (recipe: Recipe) =>
  Object.entries(recipe).flatMap(([id, n]) => Array.from({ length: n ?? 0 }, () => id));

export function IslandHub({
  child,
  index,
  onWindDown,
  onChangeGuide,
  onChangeLook,
  firstRun,
  cargo,
}: {
  child: ChildProfile;
  index: number;
  onWindDown: (reason: WindDownReason) => void;
  /** Tapping the guide opens the guide chooser (05 §10). */
  onChangeGuide?: () => void;
  /** Tapping the child's own avatar opens the Character Creator (05 §9, 06 §2 "Character"). */
  onChangeLook?: () => void;
  /** A step of the child's first run that happens on the island (`firstRun.ts`). */
  firstRun?: IslandFirstRun;
  /** What the adventure's boxes just gave, shown beside the Storehouse as a request's making is. */
  cargo?: Recipe;
}) {
  const { say } = useSpeech();
  const text = useNarrationText();
  const { textLabels } = useUiPreferences();
  const navigate = useNavigate();
  const raise = useRaise();
  const { store, content, audio } = useAppServices();
  const { session, controller } = useSession();
  const hub = useHub();
  const island = useIsland();
  const inventory = useInventory();
  const profiles = useProfiles();
  const members = useMemo(() => familyMembers(profiles ?? []), [profiles]);
  const sessionId = session?.sessionId ?? '';
  const budgetMinutes = session?.budgetMinutes ?? 0;
  const { gameData, graph } = content.store;
  const [plan, setPlan] = useState<IslandPlan | null>(null);
  /** The plan's request that is a strand's mini-placement, if any (`placement/strand.ts`). */
  const [mini, setMini] = useState<(PickedPlacement & { requestId: string }) | null>(null);
  /** The plan's verification reviews: assumed skills not attempted yet (04 §5 week one). */
  const [verifying, setVerifying] = useState<string[]>([]);
  /** What each request has the child do (`activityCue.ts`, loaded with the plan). */
  const [work, setWork] = useState<{
    cues: ReadonlyMap<string, ActivityCue>;
    module: typeof import('./activityCue');
    /** The one card that says what it is for (#369): chosen with the menu, and kept with it. */
    words: Words | undefined;
  } | null>(null);
  const requests = plan?.requests ?? null;
  const [storehouseOpen, setStorehouseOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  /** The Move screen is open: for any building, or to make room for one. */
  const [moving, setMoving] = useState<BuildingId | 'any' | null>(null);
  /** That takes moving several at once (#359). */
  const [moveAll, setMoveAll] = useState(false);
  /** The time limit closed it, or kept it closed. */
  const [moveCapped, setMoveCapped] = useState(false);
  const hint = useState<Hint | null>(null);
  // The way back to it when its time is up (05 §8): a friend to help, once one asks.
  const asked = !!requests?.length;
  const decorClosed = asked ? 'ui.decor.closed' : 'ui.decor.later';
  const decorate = useDecorate(child, decorClosed, () => hint[1](anyFriend(asked)));
  const [naming, setNaming] = useState<'closed' | 'open' | 'used'>('closed');
  // Counts the builds of this visit: the island plans again after each (a new workshop or a new
  // resident changes what the planner may use).
  const [builds, setBuilds] = useState(0);
  // Buildings stand elsewhere since the Move screen closed (what the family is short of may differ):
  // the plan before it is gone, and the next one waits until the move is written.
  const [moved, setMoved] = useState<Promise<unknown> | null>(null);
  const build = useIslandBuild(
    child,
    useCallback(() => setBuilds((n) => n + 1), []),
    hint[0] !== null,
  );
  const sceneBox = useRef<HTMLDivElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLDivElement>(null);

  const made = [...(cargo ? units(cargo) : []), ...(hub.result ? units(hub.result.materials) : [])];
  // The first run's moment after the first build: the resident at the door, then the day's end.
  const target = firstRun?.kind === 'build' ? firstRun.target : null;
  // `door`: the guide says a new friend lives here, then the resident says their line from their
  // card for at least AT_DOOR_MS; `done`: the guide says the day is done, then the sunset.
  const moment = useMovedIn({
    target,
    construction: build.construction,
    audio,
    onDone: () => {
      onWindDown('wind-down');
      void controller.end('wind-down').catch((e) => recordDiagnostic('session.end', e));
    },
    onError: raise,
  });
  const firstLine =
    moment === 'door' ? 'ui.firstrun.moved-in' : moment === 'done' ? 'ui.firstrun.day-done' : null;
  const earned = hub.result?.decor ?? [];
  // What the island is busy with: choosing a plot, or a building going up.
  const busy = build.placing !== null || build.construction !== null;
  // The requests step aside for it, for the walk along the road, which they would cover, and
  // for decorate mode, whose tray stands in their place.
  const aside = busy || build.counting !== null || decorate.open || moment !== null;
  // Nothing covers the island: what arrives would be seen.
  const clear =
    !aside && !moving && !bookOpen && !storehouseOpen && !build.sheetOpen && naming !== 'open';
  // The arrival moment: a newcomer is shown once the home is free (never over a sheet, placing,
  // a write, construction, the stone walk or the first run's own moment at the door).
  const free = hub.picked === null && clear && target === null;
  // The home's moments go through one queue (homeMoments.ts): never two at once, at most two
  // after a request. The request just finished brings its mastery and full-jar moments.
  const [returned, setReturned] = useState<Returned<Promise<RequestMoments>> | null>(null);
  const result = hub.result;
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    const from = result?.moments;
    if (!from) return;
    // Not cancelled when the hub clears its result: only when the home itself goes.
    void from.then((r) => {
      if (!live.current) return;
      const brought: HomeMoment[] = [];
      if (r.mastered && r.mastered.length > 0 && r.workshopId)
        brought.push({ kind: 'mastery', skills: r.mastered, workshopId: r.workshopId });
      if (r.jarFilled) brought.push({ kind: 'jar-full', ...r.jarFilled });
      setReturned({ from, moments: brought });
    });
  }, [result]);
  const cardFree = free && !build.writing;
  const reading = result?.moments !== undefined && returned?.from !== result.moments;
  const moments = useHomeMoments(cardFree, returned, hub.takeMoments, hub.late || reading);
  // The island waits for a request that is still being written (the child just left it), and first
  // takes what came in while the child's island was gone (`handover.ts`): before it is painted,
  // and never while it is covered (a card covers it too), for what is taken is used up.
  const { late, takeLate, lateThings, cover } = hub;
  const covered = !clear || moments.current !== null;
  const taking = late && !covered;
  const idle = hub.picked === null && !taking;
  // Things that came in since the child last asked to decorate: the guide's line is about them
  // again, no longer about decorating being closed.
  const [lateBefore, setLateBefore] = useState(lateThings);
  const news = lateThings > lateBefore;
  useLayoutEffect(() => {
    cover(covered);
    return () => cover(true);
  }, [cover, covered]);
  useLayoutEffect(() => {
    if (taking) takeLate();
  }, [taking, takeLate]);
  const arrivals = useArrivals(island, build.broughtHere, build.writing, free && !moments.pending);
  // A newcomer joins the queue (the card shows when its turn comes).
  const addMoment = moments.add;
  const closeArrivals = arrivals.close;
  useEffect(() => {
    if (!arrivals.ids) return;
    addMoment({ kind: 'arrival', ids: arrivals.ids });
    closeArrivals();
  }, [arrivals.ids, addMoment, closeArrivals]);
  // Badges owed for skills mastered before (or elsewhere: a parent's marks, a sync): written
  // silently once the island's first plan is on screen, in small chunks (`badges.ts`), so they
  // never delay the requests. Its rules load then, off the shell's path (02 §6a). "On screen"
  // means the requests themselves: while they step aside (decorate mode opened before the plan
  // arrived), a sheet covers them (the Storehouse, the Book, a build sheet, the naming sheet) or a
  // moment's card holds them (an arrival at the open) the back-fill waits; it starts once per
  // child.
  const planShown = plan !== null && free && moments.current === null;
  const settledFor = useRef<string | null>(null);
  useEffect(() => {
    if (!planShown || settledFor.current === child.id) return;
    settledFor.current = child.id;
    void import('./badges')
      .then((m) => m.settleBadges(store, child.id))
      .catch((e) => recordDiagnostic('badges.settle', e));
  }, [store, child.id, planShown]);
  // The weekly event (#25 slice 3): its sign, its writes and its end card's cue load on demand.
  const festival = island?.festival;
  const festivalLead = festival ? (
    <Suspense fallback={null}>
      <FestivalLead
        childId={child.id}
        festival={festival}
        members={members}
        requests={plan?.requests}
        addMoment={addMoment}
      />
    </Suspense>
  ) : undefined;
  // The time outside workshops (05 §8) runs while the child is on the island.
  useEffect(() => {
    hub.nonMath.arrive(controller.activeMs());
    return () => hub.nonMath.leave(controller.activeMs());
  }, [hub.nonMath, controller]);
  // The island's name, said once to each child on this device ("Welcome to … Island!").
  const [welcome, setWelcome] = useState<IslandNameChoice | null | undefined>(undefined);
  useEffect(() => {
    if (island && welcome === undefined) setWelcome(welcomeDue(gameData, island, child.id));
  }, [island, welcome, child.id, gameData]);
  // This child's placements that lost their plots to an earlier one from another device (02
  // §4.3), read when the island is: said once, on this visit, and not again on this device.
  // The line stays while one of them is still displaced: built again, it gives way.
  // In the same way a move made on this tablet that did not hold (#358): the building it is about.
  const [displaced, setDisplaced] = useState<string[] | null>(null);
  const [undone, setUndone] = useState<UnappliedMove | undefined>();
  useEffect(() => {
    if (!island || displaced !== null) return;
    const lost = displacedFor(island, child.id);
    // Only then is there more to read before the guide speaks.
    if (unappliedMoves(island).length === 0) return setDisplaced(lost);
    store.device().then(({ deviceId }) => {
      // Read again meanwhile (the island changed): what was found, and maybe told, stays.
      setUndone((found) => found ?? undoneMove(island, deviceId));
      setDisplaced(lost);
    }, raise);
  }, [island, displaced, child.id, store, raise]);
  // What it did for the Lighthouse (#369): known as it arrived, or not at all. From then on by what
  // the Storehouse holds, so it goes back when a sibling spends, and goes once that is built.
  const delivery = result?.lighthouse?.now(island, inventory, result.materials);
  const helps = delivery?.line;
  // What the request brought, each kind said for where it is: the bubble shows the first line, and
  // its speaker says them all again.
  const arrived = useMemo(
    () => arrivedLines(made.length, earned.length, helps),
    [made.length, earned.length, helps],
  );
  // A friend who can help with what the Build sheet's card is short of (#284): never while a
  // moment's card shows, and not before it is known that none is on its way: in the queue, in a
  // result that came in late or is being read, or a newcomer's.
  const recommended = recommendedRequest(requests ?? []);
  const help = useHelp(
    audio,
    hint,
    build.cards,
    requests,
    recommended,
    !cardFree || moments.current !== null,
    moments.due || arrivals.due,
  );
  const line = firstLine
    ? firstLine
    : build.placing
      ? build.placeLine
      : build.construction
        ? 'ui.build.working'
        : decorate.line
          ? decorate.line
          : help.line
            ? 'ui.build.point'
            : (moveCapped || decorate.capped) && !news
              ? moveCapped
                ? 'ui.move.closed'
                : decorClosed
              : island && displaced?.some((key) => displacedKeys(island, child.id).includes(key))
                ? 'ui.island.displaced'
                : undone
                  ? 'ui.move.undone'
                  : firstRun?.kind === 'name'
                    ? 'ui.island.name.pick'
                    : target
                      ? 'ui.firstrun.build'
                      : arrived[0]
                        ? arrived[0]
                        : welcome
                          ? welcome.welcome
                          : 'ui.island.hello';

  // What is being put on the map: a new building, or a piece of decor.
  const inHand = build.placing?.building ?? decorate.selected;
  // Its marks and its picture load with the sheet or the tray, before a pick: what React has to wait
  // for shows up to 300 ms late.
  const canPlace = decorate.used || build.sheetUsed;

  // The building the line is about, named before it.
  const about =
    line === 'ui.move.undone' &&
    buildingName(island?.buildings[undone?.instanceId ?? '']?.buildingId ?? '');
  // Back from a request, what it brought is named, each kind for where it is (#364).
  const said = useMemo(
    () => (about ? [about, line] : line === arrived[0] ? arrived : [line]),
    [about, line, arrived],
  );
  // What helped the Lighthouse is said as it is when its turn comes: a sibling may have spent some
  // of it while the goods were named (#369). True: something else cut it.
  const helpsNow = useRef(helps);
  helpsNow.current = helps;
  const sayAll = useCallback(
    async (keys: readonly NarrationKey[]) => {
      for (const k of keys) {
        const key = k === helps ? helpsNow.current : k;
        if (key && (await sayThrough(audio, { key })) === 'cut') return true;
      }
    },
    [audio, helps],
  );
  const sayLine = useCallback(async () => {
    if (await sayAll(said)) return;
    // Explained once: cut off by something else that speaks, it is still owed on the next visit.
    if (about && undone) markDisplacedTold([undone.eventId]);
  }, [sayAll, said, about, undone]);

  // The guide speaks once per visit: that a building has to be placed again, what the request
  // just made, the island's name, or the greeting. Back from a request that laid a road stone
  // (Road Crew), the island counts on to that stone instead, as it does for its own button. While
  // the Collection Book is open both wait for it to close (the book is silent), then happen. It
  // waits for no moment card to show, and then takes its turn (inTurn.ts): it never cuts a line
  // and no card's line cuts it. Leaving the home before its turn came drops it.
  // What came in late after that (`handover.ts`) is told too: a stone is counted on to, and the
  // things are named, once each.
  const greeted = useRef(false);
  const counted = useRef(0);
  /** The late things the guide has named. */
  const named = useRef(lateThings);
  const greetings = useRef<Turn[]>([]);
  /** The construction step was skipped or left: the lamp's words end with it (#369). */
  const cut = useRef(false);
  useEffect(
    () => () => {
      cut.current = true;
      for (const turn of greetings.current) turn.drop();
    },
    [],
  );
  const laid = hub.result?.road;
  const { countOn, counting } = build;
  const lamp = hub.lamp.current;
  /** The step the island shows: the lamp's code may come in the middle of one. */
  const step = useRef(build.construction);
  step.current = build.construction;
  // A card showing, or next in the queue and free to show (between two cards none shows for a
  // moment); a card that cannot show now (the first run's build) does not hold the guide back.
  const cardShows = moments.current !== null || (moments.pending && cardFree);
  useEffect(() => {
    if (!idle || bookOpen || cardShows || displaced === null || welcome === undefined) return;
    if (counting !== null) return;
    const again = greeted.current;
    const more = lateThings > named.current;
    greeted.current = true;
    named.current = lateThings;
    if (laid !== undefined && laid > counted.current) {
      // Nothing was said: a placement warning or a welcome is still owed on a later visit.
      counted.current = laid;
      greetings.current.push(
        inTurn(audio, async () => {
          // What helped the Lighthouse is said once the walk is over, as after any request (#369).
          greeted.current = !helpsNow.current;
          countOn(laid);
        }),
      );
      return;
    }
    if (again) {
      if (more) greetings.current.push(inTurn(audio, () => sayAll(arrivedLines(1, 0, helps))));
      return;
    }
    // A sibling's first build: welcomed to the island by its name first (05 §10 step 3).
    const both = target && welcome && [{ key: welcome.welcome }, { key: line }];
    const greeting = inTurn(audio, () => {
      // Told once its turn comes: dropped before (the home left), it is still owed.
      if (welcome && (target || line === welcome.welcome)) markWelcomed(child.id, welcome);
      if (displaced.length > 0) markDisplacedTold(displaced);
      return both ? sayLines(audio, both) : sayLine();
    });
    greetings.current.push(greeting);
  }, [
    idle,
    bookOpen,
    cardShows,
    displaced,
    welcome,
    line,
    child.id,
    laid,
    sayLine,
    lateThings,
    countOn,
    counting,
    audio,
    target,
    helps,
    sayAll,
  ]);

  // The first run's sheets open by themselves, as the guide says what they are for: the name
  // sheet (the first child), and the build sheet on the first home.
  const firstKind = firstRun?.kind ?? null;
  // A name synced from another tablet meanwhile ends the step as naming it here would.
  const onNamed = firstRun?.kind === 'name' ? firstRun.onNamed : null;
  const namedElsewhere = firstKind === 'name' && island !== undefined && island.name !== null;
  useEffect(() => {
    if (firstKind === 'name' && island && island.name === null)
      setNaming((n) => (n === 'closed' ? 'open' : n));
  }, [firstKind, island]);
  useEffect(() => {
    if (namedElsewhere && naming === 'closed') onNamed?.();
  }, [namedElsewhere, naming, onNamed]);
  const buildOpened = useRef(false);
  const { ready: buildReady, openSheet, learnerFacts } = build;
  useEffect(() => {
    if (firstKind !== 'build' || !buildReady || buildOpened.current) return;
    buildOpened.current = true;
    openSheet();
  }, [firstKind, buildReady, openSheet]);

  // The wind-down: no item is ever in progress here, so end now and show the sunset.
  useWindDownHere(onWindDown);

  // The plan: when the island opens, and again after each request (`planKey` changes). What it says
  // is decided once, before it shows: no change of the Storehouse and no write of a profile plans
  // again, so a card never changes its friend or what it makes while the child looks at it.
  const planKey = `${hub.result?.requestId ?? ''}:${builds}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: planKey re-plans after a request or a build; the profile is read again for each plan
  useEffect(() => {
    if (!idle || sessionId === '') return;
    let alive = true;
    // The Lighthouse's own words and pictures, while it is not built (#369): fetched beside the
    // plan, which never waits for them. Once here they are the hub's, for a request that ends later.
    let lamp: LampCode | undefined;
    (async () => {
      if ((await store.island()).buildings.lighthouse) return;
      const { createLamp } = await import('./lighthouse');
      lamp = createLamp(store, gameData, learnerFacts, step.current);
      hub.lamp.current = lamp;
    })().catch(() => {});
    (async () => {
      await moved;
      const [engine, activity, { offerHelpful }] = await Promise.all([
        import('@number-island/engine'),
        import('./activityCue'),
        import('./askingFriend'),
      ]);
      // As it is now: the screen may not have heard of a write that is in the store already.
      const me = (await store.allProfiles()).find((p) => p.id === child.id) ?? child;
      const ctx = childContext(me, await store.childSettings(me.id));
      // The starting level from the profile's grade, written before the first plan (04 §5).
      await ensureGradePlacement(engine, store, graph, ctx);
      // Strand placements (04 §5 incremental placement): the log is read once; a child with a
      // measured placement gets the strand rules, and an open one (a reload) is ended first, so
      // the plan sees its result. A child without one loads and reads nothing more.
      const step = await strandStep(
        store,
        child.id,
        () => import('@/placement/strand'),
        (strands) => strands.settleStrandPlacements(engine, store, graph, ctx),
      );
      const state = await store.skillStates(child.id);
      if (!state) throw new Error(`Island: no learner state for ${child.id}`);
      const remediation = remediationQueue.peek(child.id);
      const onIsland = await store.island();
      const stock = await store.inventory();
      const planned = planIslandRequests(engine, {
        placedAt: step.placedAt,
        child: ctx,
        state,
        graph,
        gameData,
        island: onIsland,
        inventory: stock,
        now: store.now(),
        minutes: Math.max(1, Math.ceil(budgetMinutes - controller.activeMs() / 60_000)),
        ...(remediation ? { remediation } : {}),
      });
      if (planned.requests.length === 0) throw new Error('Island: the plan holds nothing to play');
      // A queued remediation the plan could not offer is dropped, as before the island chose.
      if (remediation && !planned.requests.some(isRemediation)) remediationQueue.take(child.id);
      // The first request of a strand the child was never placed into is its mini-placement.
      const placement =
        step.strands?.findMiniPlacement(engine, {
          requests: placementHosts(planned.requests),
          events: step.events,
          graph,
          child: ctx,
          state,
        }) ?? null;
      const checks = new Set<string>();
      for (const r of planned.requests)
        for (const t of r.tasks) {
          const st = state.skills[t.skillId];
          if (t.context === 'review' && st?.assumed && st.n === 0) checks.add(t.skillId);
        }
      // Nothing here makes what the family is short of: a friend at the pier who does may ask
      // (#362). A child with a first home still to build has its own first things to make.
      const log = { events: step.events, island: onIsland };
      const offered = beforeFirstBuild({ child: me, log, gameData })
        ? planned
        : await offerHelpful(engine, planned, {
            gameData,
            island: onIsland,
            inventory: stock,
            check: placement?.requestId ?? null,
            facts: learnerFacts,
          });
      // From the menu as it shows: another friend may ask now (#362), so other cards look alike.
      const cues = activity.activityCues(
        offered.requests,
        graph.templates,
        gameData,
        placement?.requestId,
      );
      const first = recommendedRequest(offered.requests);
      const words = await lamp?.words(onIsland, stock, offered.requests, cues, first);
      if (!alive) return;
      setVerifying([...checks].sort());
      setMini(placement);
      setWork({ module: activity, cues, words });
      setPlan(offered);
      // Fetched ahead, so a tapped request never waits for its workshop (05 §2).
      void loadRunner().catch(() => {});
      for (const r of planned.requests)
        void workshopFor(r.workshopId)
          .load()
          .catch(() => {});
    })().catch((e) => {
      // A plan that another one replaced says nothing more, not even that it failed.
      if (alive) raise(e);
    });
    return () => {
      alive = false;
    };
  }, [
    idle,
    planKey,
    moved,
    sessionId,
    budgetMinutes,
    child.id,
    store,
    graph,
    gameData,
    learnerFacts,
    controller,
    raise,
  ]);

  const pick = (request: PlannedRequest) => {
    if (hub.picked) return;
    firstProblem.tapped();
    audio.stop();
    if (isRemediation(request)) remediationQueue.take(child.id);
    if (mini?.requestId === request.id) {
      // A strand's mini-placement: its own items, no warmup before them (the warmup stays owed).
      hub.pick(request, { strand: mini.strand, placementId: mini.placementId });
      navigate(`/play/${child.id}/workshop/${request.workshopId}`);
      return;
    }
    // The session's easy win comes first, whichever request the child picks (04 §6.1).
    const warmup = plan?.warmup ?? null;
    if (warmupDue(warmup, hub.warmedUp)) {
      hub.markWarmedUp();
      hub.pick(withWarmup(request, warmup));
    } else hub.pick(request);
    navigate(`/play/${child.id}/workshop/${request.workshopId}`);
  };

  const hear = (request: PlannedRequest) => {
    const names = rewardWords(request.reward, gameData);
    // A Ten Turtle family's number is its name, on its tag: said once, first.
    const resident = gameData.residents.find((r) => r.id === request.residentId);
    const family = familyNumber(resident ? pebblingFromResident(resident) : null);
    // Where it is played (its building's own name clip), as the card shows it (#34).
    const place = requestPlace(request, gameData, island, mini?.requestId === request.id);
    // What it has the child do, before the place; a card with a twin says so last (#363).
    const cue = work?.cues.get(request.id);
    // Said now: it replaces what is being said (phrases would otherwise wait their turn), and
    // whatever is said next (another speaker, a button's name) replaces all of it. The activity is
    // a line of its own: a line with a clip missing is all said by the device's voice, and the
    // friend's and the place's keep their clips.
    audio.cancelSpeech();
    const lines: PhrasePart[][] = [
      [
        ...(family !== null ? [{ number: family }] : []),
        { id: work?.words?.[request.id] ?? request.narration },
        ...names.map((id) => ({ id })),
      ],
      ...(work && cue ? [[{ id: work.module.activityName(cue.format) }]] : []),
      ...(place ? [[{ id: place.name }]] : []),
      ...(work && cue?.same ? [[{ id: work.module.SAME_CARD }]] : []),
    ];
    for (const line of lines) void audio.sayPhrases(line).catch(() => {});
  };

  // The request column's cards: who asks, what they say, what they make (one picture each).
  const cards = useMemo<RequestCardInfo[] | null>(
    () =>
      requests?.map((request) => {
        const resident = gameData.residents.find((r) => r.id === request.residentId);
        const names = rewardWords(request.reward, gameData).map((key) => text(key));
        const spec = resident ? pebblingFromResident(resident) : null;
        const family = familyNumber(spec);
        // A strand's mini-placement is played on the pier's question screen: its card says so.
        const place = requestPlace(request, gameData, island, mini?.requestId === request.id);
        const cue = work?.cues.get(request.id);
        const doing = work && cue ? work.module.activityName(cue.format) : null;
        return {
          id: request.id,
          // A Ten Turtle family's number is part of its name (its tag): said with it. What the
          // request has the child do and the place come last, as the card shows them, and then
          // that another card is the same, when one is.
          label: [
            ...(resident ? [resident.name] : []),
            ...(family !== null ? [String(family)] : []),
            text(work?.words?.[request.id] ?? request.narration, request.vars),
            ...names,
            ...(doing ? [text(doing)] : []),
            ...(place ? [text(place.name)] : []),
            ...(work && cue?.same ? [text(work.module.SAME_CARD)] : []),
          ].join(' '),
          resident: spec,
          pictures: requestPictures(request.reward, gameData),
          place: place ? { art: place.art, stage: place.stage, name: place.name } : null,
          activity:
            work && cue && doing
              ? { name: doing, picture: <work.module.ActivityPicture format={cue.format} /> }
              : null,
        };
      }) ?? null,
    [requests, gameData, text, island, mini, work],
  );

  const goHome = async () => {
    try {
      await controller.end('child-exit');
    } catch (e) {
      recordDiagnostic('session.end', e);
    }
    navigate('/', { replace: true });
  };

  // The week's jar (05 §7) and the buddy the child chose (05 §10), for the corner.
  const goals = useGoals();
  const settings = useSettings();
  const jar = jarCount(
    goals,
    child.id,
    settings?.children[child.id.toLowerCase() as ChildId]?.weeklyGoal ?? 6, // settingsView fills defaults; 6 only while it loads
    store.now(),
    settings?.family.timezone ?? 'UTC',
  );
  const buddy =
    gameData.residents.find((r) => r.id === child.avatar.buddy && r.starterBuddy) ?? null;
  const islandName = namedAs(gameData, island?.name ?? null);
  const nameChoices = islandNames(gameData);
  const rings = island?.ringsUnlocked ?? 1;
  const terrain = useMemo(() => terrainOf(gameData.island, rings), [gameData.island, rings]);
  // The land is drawn in the room the controls leave (`layout.ts`): measured again when the
  // guide's line, the requests or the columns change.
  // The row stays while a gift's or chest's card shows: opening the last gift empties it, and the
  // card (and the moment it closes) must outlive that.
  const treatCard = moments.current?.kind === 'gift' || moments.current?.kind === 'milestone';
  const treats =
    !!island &&
    (island.giftsPending.length > 0 || Object.keys(island.milestones).length > 0 || treatCard);
  // How crowded the corner's row is (#36): 0 everything at full size, 1 the family's pictures
  // drawn smaller, 2 the family on its own line above the row, 3 (still too wide: portrait, an
  // unnamed island's flag) the row wraps upward, its first line on the foot line. Measured for
  // each screen width and family, starting again from 0, by the boxes of the row's own children
  // (its scrollWidth counts a few pixels the buttons do not take).
  const [crowd, setCrowd] = useState({ key: '', level: 0 });
  // In portrait, what stands in the requests' place while the child puts something on the map (the
  // tray, the way back) stands under the map, which gets the whole width (#285).
  const [tall, setTall] = useState(false);
  const under = tall && (busy || decorate.open);
  const layout = useIslandRoom(
    home,
    `${line}:${aside}:${build.next?.n ?? 0}:${made.length}:${earned.length}:${island?.name ?? ''}:${treats}:${crowd.level}:${under}`,
  );
  if (layout && layout.size.h > layout.size.w !== tall) setTall(!tall);
  const crowdKey = `${layout?.size.w}:${members.length}:${textLabels}:${island?.name ?? ''}`;
  if (crowd.key !== crowdKey) setCrowd({ key: crowdKey, level: 0 });
  useLayoutEffect(() => {
    const row = corner.current;
    const edge = (row?.getBoundingClientRect().right ?? 0) + 1;
    if (
      row &&
      crowd.key === crowdKey &&
      crowd.level < 3 &&
      [...row.children].some((c) => c.getBoundingClientRect().right > edge)
    )
      setCrowd({ key: crowdKey, level: crowd.level + 1 });
  });
  const familyLine = crowd.level > 1;
  const crop = useMemo(() => {
    const land = landBox(gameData.island, rings);
    // Before the screen is laid out (and in jsdom): the land, centred.
    const size = layout?.size ?? { w: 1280, h: 800 };
    const room = layout?.room ?? { left: 0, top: 0, right: size.w, bottom: size.h };
    return roomCrop(land, room, size, MIN_VIEW_W);
  }, [gameData.island, rings, layout]);
  // The road: the stones laid and, when one can be laid, the next one as its target. While a
  // plot is chosen the next stone steps aside, so its target takes no tap meant for a plot.
  const roadTo = build.next && !busy && !decorate.open ? build.next.n : (island?.roadLength ?? 0);
  const road = useMemo(
    () => gameData.island.road.filter((s) => s.n <= roadTo),
    [gameData.island.road, roadTo],
  );
  // One object while the rings and the road stay: the map's own memos (land, terrain, road plan)
  // are keyed on it.
  const sceneIsland = useMemo(
    () => ({ rings: gameData.island.rings, road }),
    [gameData.island.rings, road],
  );
  const sceneMap = useSceneMap(sceneBox, crop);
  // The horizon just under the top row: the cloud bank's scallops start at the map's room, so
  // they never run behind a caption, the same on every island (the land is always below it).
  const horizon = layout
    ? crop.y + (layout.shore * crop.w) / layout.size.w + CLOUD_BANK_RISE
    : undefined;
  // The sea's wave bands at its foot start under the bottom row and the column's foot, never
  // higher than the scene puts them: no band runs through a button or a caption.
  const seaFoot = layout
    ? Math.max(SCENE_H, crop.y + (layout.foot * crop.w) / layout.size.w - BAND_CREST)
    : undefined;
  // The road's numerals as the scene draws them: the built-by tags keep clear of them.
  const roadMarks = useMemo(
    () =>
      roadMarkBoxes(islandRoadPlan(sceneIsland, rings, island?.roadLength ?? 0, build.counting)),
    [sceneIsland, rings, island?.roadLength, build.counting],
  );
  // Where the building going up stands, in CSS px, for the construction step's picture.
  const site = (() => {
    if (!build.construction || !sceneMap) return null;
    const b = plotBox(build.construction.plot, build.construction.footprint);
    return sceneMap.point(b.x + b.w / 2, b.y);
  })();
  // Where the first home's resident stands: in front of it, just south of its plot, so the door,
  // the road's numbered stone and the child's badge on the home all stay in sight; about as tall
  // as the plot is deep on screen.
  const door = (() => {
    const home = target ? island?.buildings[target.building.id] : undefined;
    if (!home || !sceneMap || moment === null) return null;
    const b = plotBox(home.plot, target?.building.footprint ?? [1, 1]);
    const back = sceneMap.point(b.x, b.y);
    const front = sceneMap.point(b.x, b.y + b.h);
    const size = Math.max(40, Math.round((front.top - back.top) * 0.9));
    const feet = sceneMap.point(b.x + b.w / 2, b.y + b.h);
    return { at: { left: feet.left, top: feet.top + size + 4 }, size };
  })();
  // The level a workshop's building stands at (the mastery card draws it so): 1 to 3.
  const buildingStage = (buildingId: string): 1 | 2 | 3 => {
    const levels = Object.values(island?.buildings ?? {})
      .filter((b) => b.buildingId === buildingId)
      .map((b) => b.level);
    return Math.min(3, Math.max(1, ...levels)) as 1 | 2 | 3;
  };
  // Keyed on what the buildings are, not on the projection object: the island is read again
  // several times as a return settles, with the same buildings (#34).
  const builtKey = JSON.stringify(island?.buildings ?? {});
  // biome-ignore lint/correctness/useExhaustiveDependencies: `builtKey` stands for `island.buildings`.
  const buildings = useMemo(
    () =>
      Object.entries(island?.buildings ?? {})
        .map(([instanceId, b]) => ({
          instanceId,
          ...b,
          art: gameData.buildings.find((d) => d.id === b.buildingId)?.art,
        }))
        .sort((a, b) => a.plot[1] - b.plot[1] || a.plot[0] - b.plot[0]),
    [builtKey, gameData.buildings],
  );
  // The map, drawn again only when something it shows changes: the requests, the guide's line,
  // the jar and the moments re-render the home many times as a return settles, and the whole map
  // re-rendered with each (#34).
  const scene = useMemo(
    () => (
      <IslandScene
        className="absolute inset-0 size-full"
        fit="fill"
        // The top row lies over the sky: no sun or cloud shows behind a control.
        bareSky
        horizon={horizon}
        seaFoot={seaFoot}
        island={sceneIsland}
        ringsUnlocked={rings}
        roadLength={island?.roadLength ?? 0}
        counting={build.counting}
        onRoad={<g data-place="road" />}
        crop={crop}
        title="The island, seen from above, in a calm sea."
      >
        {/* The marks of what is being put down go in the three `data-place` groups (`PlaceLayer`). */}
        <g data-place="under" />
        {buildings.map((b) => {
          const id = b.art?.replace(/^building\//, '');
          return b.art && buildingArtFor(b.art) && id ? (
            <PlacedBuilding
              key={b.instanceId}
              id={id as Parameters<typeof PlacedBuilding>[0]['id']}
              plot={b.plot}
              stage={b.level}
            />
          ) : null;
        })}
        {decorate.items.some((i) => i.pos !== null) ? (
          <Suspense fallback={null}>
            <DecorLayer items={decorate.items} terrain={terrain} />
          </Suspense>
        ) : null}
        <g data-place="over" />
      </IslandScene>
    ),
    [
      horizon,
      seaFoot,
      sceneIsland,
      rings,
      island?.roadLength,
      build.counting,
      crop,
      buildings,
      decorate.items,
      terrain,
    ],
  );

  return (
    <div
      ref={home}
      className="ni-home relative h-dvh min-h-[600px] w-full overflow-hidden"
      data-labels={String(textLabels)}
      data-testid="child-home"
      // The recommended card's glow rests while the hand points: one invitation at a time.
      data-pointing={help.hand ? 'true' : undefined}
      data-under={under ? 'true' : undefined}
      // Which request is a strand's mini-placement, and which assumed skills the plan verifies
      // (04 §5): read by tests, never shown.
      data-strand-placement={mini?.requestId}
      data-verifying={verifying.join(' ') || undefined}
    >
      <main className="absolute inset-0">
        {/* The top row: All done (back to "Who is playing?") and the guide's line with its speaker,
            in the room left of the column. */}
        <div
          className="ni-home-top pointer-events-none absolute inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-10 flex items-start gap-4 pr-[calc(var(--home-right)+var(--home-column)+12px)] pl-[max(1rem,env(safe-area-inset-left))] *:pointer-events-auto"
          data-room="top"
        >
          <div className="flex shrink-0 items-center gap-4">
            {/* "All done" ends the play session and leaves for "Who is playing?". Not the house:
                every other Home (a workshop, the festival, the placement) goes back to the island,
                and a kindergartner reads the picture, not the label (#35). The tick is the kit's
                "done" (the decorate tray, the island's name). */}
            <IconButton
              label="ui.btn.done"
              icon={<icons.CheckIcon tone="navy" />}
              tone="wood"
              onPress={() => void goHome()}
            />
          </div>
          {/* The guide, its bubble and the replay do different things: 12 px apart (06 §4). */}
          <div
            className="flex min-w-0 flex-1 items-center justify-center gap-3"
            data-testid="island-line"
          >
            {/* The child's guide says the island's line; tapping the guide switches it (05 §10). */}
            <button
              type="button"
              onClick={onChangeGuide}
              aria-label={text('ui.guide.change', { name: guideLabel(guideById(child.guide)) })}
              data-testid="island-guide"
              className="-my-2 flex min-h-[var(--target-min)] min-w-[var(--target-min)] shrink-0 items-center justify-center rounded-card p-1 [&>svg]:!h-[clamp(96px,16vh,128px)] [&>svg]:!w-auto focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink active:brightness-95"
            >
              <Guide guide={child.guide} mood="talk" height={96} bob />
            </button>
            {about ? (
              <SpeechBubble words={`${text(about)}: ${text(line)}`} onPress={sayLine} tail="left" />
            ) : (
              <SpeechBubble say={line} tail="left" showText>
                {inHand ? (
                  <Suspense fallback={null}>
                    <InHand thing={inHand} />
                  </Suspense>
                ) : null}
              </SpeechBubble>
            )}
            {/* A long line wraps in its bubble; the speaker keeps its size beside it, at the top
                like All done and the column's buttons: their centres share one line (#36). */}
            <span className="flex shrink-0 self-start">
              <ReplayButton onPress={sayLine} />
            </span>
          </div>
        </div>
        {/* A grown-up's parcel and chest, in a row under Home: a room of its own at the top, so
            the land is drawn below it (it is empty, and takes no room, when nothing waits). */}
        {island && treats ? (
          <div
            className="pointer-events-none absolute left-[max(1rem,env(safe-area-inset-left))] z-10 flex min-h-[64px] items-start gap-3 *:pointer-events-auto"
            // Below Home and its caption (text mode), whatever the screen's height: on the
            // shortest screen still 6 px under the caption's line of text, the tiles' rings included.
            style={{
              top: 'calc(max(1rem, env(safe-area-inset-top)) + clamp(102px, 16vh, 128px) + 16px)',
            }}
            data-room="top"
            data-testid="home-treats"
          >
            <Suspense fallback={null}>
              <HomeTreats
                childId={child.id}
                guide={child.guide}
                sessionId={sessionId}
                island={island}
                free={cardFree}
                current={moments.current}
                addMoment={addMoment}
                closeMoment={moments.close}
                settleKey={`${idle}:${planKey}`}
                canDecorate={decorate.canOpen}
              />
            </Suspense>
          </div>
        ) : null}
        {/* The next stone's tap target is art (`data-hit="next"`); its accessible control is the
            road button under the Storehouse. */}
        <div
          ref={sceneBox}
          // Its own stacking layer: what lies over the map (plot buttons, the drag layer of
          // decorate mode) stays under every control of the screen, the parent gate included.
          className="absolute inset-0 isolate overflow-hidden"
          onPointerUp={(e) => {
            if (idle && (e.target as Element).closest?.('[data-hit="next"]')) build.layStone();
          }}
        >
          {scene}
          {island ? (
            <BuildingBadges
              map={sceneMap}
              members={members}
              gameData={gameData}
              island={island}
              buildings={buildings}
              inventory={inventory}
              road={roadMarks}
            />
          ) : null}
          {canPlace ? (
            <Suspense fallback={null}>
              <PlaceLayer
                home={home}
                map={sceneMap}
                land={landBox(gameData.island, rings)}
                terrain={terrain}
                build={build}
                decorate={decorate}
              />
              {/* Only loads it: the line's bubble keeps room for a picture that is there. */}
              <InHand thing={null} />
            </Suspense>
          ) : null}
          {build.construction ? (
            <div
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full"
              style={site ?? { left: '50%', top: '50%' }}
              data-testid="construction"
              data-instance={build.construction.instanceId}
            >
              <span
                className="motion-loop flex size-20 items-center justify-center rounded-full bg-paper/95 shadow-soft ring-4 ring-sunshine"
                style={{ animation: 'var(--animate-pulse-soft)' }}
              >
                <HammerIcon size={56} />
              </span>
            </div>
          ) : null}
          {lamp && (
            <lamp.Reveal
              step={build.construction}
              late={lamp.late}
              audio={audio}
              island={island}
              inventory={inventory}
              members={members}
              cut={cut}
            />
          )}
          {moment !== null && target?.residentId && door ? (
            <ResidentAtDoor
              gameData={gameData}
              residentId={target.residentId}
              at={door.at}
              size={door.size}
            />
          ) : null}
        </div>
        {/* Bottom left, on the map's side: Decorate, the Book, the week's shell jar, who is playing
            with their buddy, then the island's sign while it has no name or else the children of
            this island; what the last request brought to the Storehouse stands above it. */}
        <div
          // One band on the foot line (#36): every button centred in it, the captions under it.
          ref={corner}
          // Nothing in it shrinks: a row too wide shows as overflow, and the family is drawn
          // smaller, then on its own line, then the row wraps (`crowd`).
          className="ni-btn-row ni-home-corner"
          data-room="bottom"
          data-labels={String(textLabels)}
          data-crowd={crowd.level}
          data-testid="home-corner"
        >
          <IconButton
            label="ui.decor.open"
            icon={<FlowerIcon {...HOME_PICTURE} />}
            tone="cloud"
            disabled={busy || build.counting !== null}
            pressed={decorate.open}
            onPress={() => {
              if (decorate.open) return decorate.done();
              setLateBefore(lateThings);
              setMoveCapped(false);
              decorate.start();
            }}
            data={{ 'data-testid': 'decor-open', 'data-capped': String(decorate.capped) }}
          />
          {/* The Collection Book: whom the family has met (05 §5). */}
          <IconButton
            label="ui.book.open"
            icon={<BookIcon {...HOME_PICTURE} />}
            tone="cloud"
            disabled={!idle || aside || build.writing}
            onPress={() => setBookOpen(true)}
            data={{ 'data-testid': 'book-open' }}
          />
          {/* The playing child's own shell jar: this week's Pebblings helped (05 §7). */}
          <WeeklyJar count={jar} />
          {/* Who is playing: the child's own doll with the buddy they chose a step behind (05 §10).
              Either figure opens the dressing-up box; the felt badge says so in a picture. */}
          <span className="ni-iconbtn-wrap">
            <button
              type="button"
              onClick={onChangeLook}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) say('ui.avatar.change');
              }}
              aria-label={
                buddy
                  ? text('ui.pair.label', { child: child.name, buddy: buddy.name })
                  : text('ui.avatar.change')
              }
              data-testid="island-change-look"
              data-buddy={buddy?.id ?? ''}
              className="relative flex h-[80px] shrink-0 items-end rounded-pill bg-paper/90 py-2 pr-1 pl-1 shadow-soft ring-4 ring-sand-deep focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ink active:brightness-95"
            >
              {buddy ? (
                // Whole and in front of the doll's circle (4 px over it), face showing.
                <span className="relative z-10 -mr-1 flex-none" data-testid="island-buddy">
                  <Pebbling {...pebblingFromResident(buddy)} size={52} />
                </span>
              ) : null}
              <span className="relative size-16 flex-none self-center">
                <ChildAvatar
                  name={child.name}
                  avatar={child.avatar}
                  index={index}
                  size={64}
                  className="size-16"
                />
                <DressUpBadge />
              </span>
            </button>
            {textLabels ? (
              // Its box holds the whole line of text (Andika's glyphs reach up to 6 px past the 1.15
              // line), in the same place: `truncate` only ever cuts a name too long for the row.
              <span className="ni-caption -my-[6px] max-w-[7.5rem] truncate py-[6px]" aria-hidden>
                {child.name}
              </span>
            ) : null}
            {/* The name no longer stands in the pill (the corner stays one row); a screen reader
                still hears it. */}
            {islandName ? (
              <span className="sr-only" data-testid="island-name">
                {text(islandName.say)}
              </span>
            ) : null}
          </span>
          {/* While the island has no name its sign stands where the family's row is: the corner
              stays one row and the jar stays (the pair already shows who is playing). */}
          {island && island.name === null && nameChoices.length > 0 ? (
            // Its caption on one line, so the flag stands level with its neighbours (G1+).
            <span className="flex [&_.ni-caption]:max-w-none [&_.ni-caption]:whitespace-nowrap">
              <IconButton
                label="ui.island.name.open"
                icon={<FlagIcon {...HOME_PICTURE} />}
                tone="cloud"
                disabled={aside}
                onPress={() => setNaming('open')}
                data={{ 'data-testid': 'name-open' }}
              />
            </span>
          ) : (
            // A family too wide for the row even drawn smaller has its own line above the row's
            // start (`.ni-home-family`), its pictures on one centre line, clear of the column (#36).
            <span
              className={familyLine ? 'ni-row-slot ni-home-family' : 'ni-row-slot'}
              data-room="bottom"
            >
              <FamilyAvatars members={members} playing={child.id} compact={crowd.level > 0} />
            </span>
          )}
          {/* Out of the row, above its start: however many things it shows, the row never wraps. */}
          <ArrivedThings
            stored={made}
            laid={laid}
            decor={earned}
            gameData={gameData}
            hidden={aside || moments.current !== null}
            plan={
              delivery && (
                <delivery.Plan delivery={delivery} members={members} gameData={gameData} />
              )
            }
          />
          {devFlag() && (
            <Link
              to={`/play/${child.id}/pier?browse`}
              className="rounded-pill bg-paper/90 px-4 py-2 font-body text-[1rem] text-ink underline"
            >
              Content browser (dev)
            </Link>
          )}
        </div>
        {/* The column beside the map, from top to foot: the Storehouse, Build and the next road
            stone; then the friends asking (or, while the requests step aside, decorate mode's
            tray or the button that ends placing a building); the parent gate is in its corner. */}
        <div
          className="ni-home-column absolute top-[max(1rem,env(safe-area-inset-top))] right-[var(--home-right)] bottom-[max(1rem,env(safe-area-inset-bottom))] pointer-events-none z-20 flex flex-col gap-3 [&_button]:pointer-events-auto"
          style={{ width: 'var(--home-column)' }}
          data-room={under ? undefined : 'right'}
          data-testid="home-column"
        >
          <div
            // Equal slots, each button centred in its own (#36): the gaps between the buttons stay
            // equal whatever their captions, and a caption that wraps moves no button.
            className="ni-btn-row ni-home-tools"
            // As tall as a two-line caption ("Lay the next stone") whether or not one shows, so
            // the shore under it is in the same place on every island. Its right inset (styles.css,
            // `.ni-home-tools`) keeps the last caption's words 12 px from the star that stands
            // above the first request card's corner (the room under the row is the cards', #35).
            style={textLabels ? { minHeight: 'calc(var(--target-icon) + 51px)' } : undefined}
            data-shore-clear=""
            data-room={under ? 'top' : undefined}
          >
            <IconButton
              label="game.building.storehouse"
              icon={<StorehouseIcon {...HOME_PICTURE} />}
              tone="cloud"
              onPress={() => setStorehouseOpen(true)}
              data={{ 'data-testid': 'storehouse-open' }}
            />
            <IconButton
              label="ui.build.open"
              icon={<HammerIcon {...HOME_PICTURE} />}
              tone="cloud"
              // Nothing is bought while a request is still being written: what it made, and the
              // road stone its workshop may be laying, are not all in the Storehouse yet.
              disabled={busy || decorate.open || !build.ready || !idle}
              onPress={build.openSheet}
              data={{ 'data-testid': 'build-open' }}
            />
            {build.next ? (
              <IconButton
                label="ui.road.next"
                // The stone's numeral is drawn on the button: its name says it too (WCAG 2.5.3).
                nameSuffix={String(build.next.n)}
                icon={
                  // Wider than the button's icon box, and centred on it (the chip is 68 px).
                  <span className="ni-home-chip">
                    <StoneChip n={build.next.n} />
                  </span>
                }
                tone="cloud"
                disabled={busy || decorate.open || !idle}
                onPress={build.layStone}
                data={{
                  'data-testid': 'road-next',
                  'data-stone': String(build.next.n),
                  'data-affordable': String(build.hasStone),
                }}
              />
            ) : null}
          </div>
          {decorate.used && decorate.open ? (
            <div
              className="ni-home-foot flex min-h-0 flex-1 flex-col justify-end"
              data-room={under ? 'bottom' : undefined}
            >
              <Suspense fallback={null}>
                <DecorTray
                  items={decorate.items}
                  selected={decorate.selected}
                  // Under the map, the screen's width less its margins.
                  width={under && layout ? layout.size.w - 32 : (layout?.column ?? 1280)}
                  canUndo={decorate.canUndo}
                  onSelect={decorate.select}
                  onPutAway={decorate.putAway}
                  onUndo={decorate.undo}
                  onDone={decorate.done}
                />
              </Suspense>
            </div>
          ) : busy ? (
            <div
              className="ni-home-foot flex min-h-0 flex-1 items-end justify-center"
              data-room={under ? 'bottom' : undefined}
            >
              {build.placing ? (
                <BigButton
                  label="ui.btn.close"
                  icon={<icons.CloseIcon />}
                  tone="cloud"
                  onPress={build.cancelPlacing}
                />
              ) : (
                <BigButton
                  label="ui.build.skip"
                  icon={<icons.ArrowIcon />}
                  tone="cloud"
                  onPress={() => {
                    cut.current = true;
                    build.skipConstruction();
                  }}
                />
              )}
            </div>
          ) : moment !== null && target?.residentId ? (
            <MovedInCard
              gameData={gameData}
              residentId={target.residentId}
              onHear={() => {
                audio.cancelSpeech();
                say(`res.${target.residentId}.hello`);
              }}
            />
          ) : !aside ? (
            <RequestColumn
              requests={cards}
              recommended={recommended}
              screenHeight={layout?.size.h ?? 800}
              // The whole menu goes while the one after a move is planned: a festival's sign as well.
              lead={moved && !plan ? undefined : festivalLead}
              // "2 more" from recorded clips: the number, then the word.
              sayMore={(n) => {
                audio.cancelSpeech();
                void audio.sayPhrases([{ number: n }, { id: 'word.more' }]).catch(() => {});
              }}
              onPick={(id) => {
                const request = requests?.find((r) => r.id === id);
                if (request) pick(request);
              }}
              onHear={(id) => {
                const request = requests?.find((r) => r.id === id);
                if (request) hear(request);
              }}
            />
          ) : null}
        </div>
      </main>
      {/* Over the column (which lets presses through to the gate): a short press's hint is read
          over the column's controls and takes no press, so they stay whole targets under it. */}
      <footer
        // Centred on the foot line, with the corner's buttons and "more" (#36); 64 px in every mode.
        className="ni-home-gate absolute right-[max(1rem,env(safe-area-inset-right))] z-30"
        data-testid="home-gate"
      >
        <HoldToOpen
          onOpen={() =>
            navigate('/parent', { state: { gateHeldAt: Date.now() } satisfies GateHeldState })
          }
        />
      </footer>
      {help.hand ? (
        <Suspense fallback={null}>
          <HelpHand home={home} ids={help.hand} />
        </Suspense>
      ) : null}
      {/* The home's moments, one at a time over the free home (homeMoments.ts). */}
      {moments.current?.kind === 'arrival' ? (
        <ArrivalCard
          gameData={gameData}
          ids={moments.current.ids}
          onClose={moments.close}
          bookButton={() => document.querySelector<HTMLElement>('[data-testid="book-open"]')}
        />
      ) : null}
      {/* Lazy: it opens only while the home is still free when its chunk is in (a sheet the
          child opened meanwhile keeps the screen; the card waits for it to close). */}
      {moments.current?.kind === 'mastery' && cardFree ? (
        <Suspense fallback={null}>
          <MasteryCard
            gameData={gameData}
            guide={child.guide}
            buddyId={buddy?.id ?? null}
            buildingId={moments.current.workshopId}
            stage={buildingStage(moments.current.workshopId)}
            onClose={moments.close}
            tuckTo={() => document.querySelector<HTMLElement>('[data-testid="island-change-look"]')}
          />
        </Suspense>
      ) : null}
      {/* Lazy: it opens only while the home is still free when its chunk is in (a sheet the
          child opened meanwhile keeps the screen; the card waits for it to close). */}
      {moments.current?.kind === 'jar-full' && cardFree ? (
        <Suspense fallback={null}>
          <JarFullCard
            guide={child.guide}
            places={moments.current.places}
            shells={moments.current.shells}
            onClose={moments.close}
            tuckTo={() => document.querySelector<HTMLElement>('[data-testid="weekly-jar"]')}
          />
        </Suspense>
      ) : null}
      {/* The weekly event's end, for a child who was not there when it ended (seen once). */}
      {moments.current?.kind === 'festival-done' && cardFree ? (
        <Suspense fallback={null}>
          <FestivalDoneCard
            guide={child.guide}
            childId={child.id}
            occurrence={moments.current.occurrence}
            onClose={moments.close}
            tuckTo={() => document.querySelector<HTMLElement>('[data-testid="island-change-look"]')}
          />
        </Suspense>
      ) : null}
      {/* The Collection Book: loaded on first open; closing returns the focus to its button. */}
      {bookOpen && island ? (
        <Suspense fallback={null}>
          <CollectionBook
            gameData={gameData}
            island={island}
            onClose={() => {
              setBookOpen(false);
              requestAnimationFrame(() =>
                document.querySelector<HTMLElement>('[data-testid="book-open"]')?.focus(),
              );
            }}
          />
        </Suspense>
      ) : null}
      {moving ? (
        <Suspense fallback={null}>
          <MoveScreen
            child={child}
            forBuilding={moving === 'any' ? null : moving}
            all={moveAll}
            tray={<FlowerIcon />}
            onClose={(limit, changed) => {
              setMoving(null);
              if (changed) {
                setPlan(null);
                setMoved(changed);
              }
              setMoveCapped(limit);
              if (limit) say('ui.move.closed');
            }}
          />
        </Suspense>
      ) : null}
      {/* Loaded when it is first opened, and kept: closing returns the focus as any sheet does. */}
      {naming !== 'closed' ? (
        <Suspense fallback={null}>
          <NameSheet
            choices={nameChoices}
            open={naming === 'open'}
            onClose={() => {
              setNaming('used');
              // Closed without a name on the first run: the island as usual for this visit.
              if (firstRun?.kind === 'name') firstRun.onLeave();
            }}
            onName={(name) => {
              setNaming('used');
              // The first child names it: a name that came meanwhile from a sibling stands.
              nameIsland(store, child.id, name).then(async (result) => {
                const named = firstRun?.kind === 'name' ? firstRun.onNamed : null;
                if (result !== 'ok') {
                  named?.();
                  return;
                }
                markWelcomed(child.id, name);
                audio.stop();
                if (!named) {
                  say(name.welcome);
                  return;
                }
                // The first run goes on to the beach once the welcome has been said.
                await sayThrough(audio, { key: name.welcome });
                await whenQuiet(audio);
                named();
              }, raise);
            }}
          />
        </Suspense>
      ) : null}
      {build.sheetUsed ? (
        <Suspense fallback={null}>
          <BuildSheet
            open={build.sheetOpen}
            onClose={(from) => {
              build.closeSheet();
              // The first run has its own next step.
              help.point(firstRun ? null : from);
            }}
            requests={requests}
            recommended={recommended}
            cards={build.cards}
            growth={build.growth}
            gameData={gameData}
            mode={child.grade === 'K' ? 'ten-frames' : 'base-ten'}
            onBuy={build.buy}
            onMove={(id, all) => {
              build.closeSheet();
              setLateBefore(lateThings);
              setMoving(id ?? 'any');
              setMoveAll(all);
            }}
            {...(target ? { highlight: target.building.id } : {})}
          />
        </Suspense>
      ) : null}
      <Suspense fallback={null}>
        <StorehouseSheet
          open={storehouseOpen}
          onClose={() => setStorehouseOpen(false)}
          gameData={gameData}
          inventory={inventory ?? { materials: {} }}
          mode={child.grade === 'K' ? 'ten-frames' : 'base-ten'}
          makers={inventory ? makersOf(members, inventory) : {}}
          empty={
            inventory ? (
              <div className="flex items-center gap-5">
                <SpeechBubble say="ui.island.empty" tail="none" showText />
              </div>
            ) : null
          }
        />
      </Suspense>
    </div>
  );
}

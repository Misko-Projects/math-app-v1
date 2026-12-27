// The hub's state for one stay in the play area (`PlayLayout`), which outlives moving between
// the island and a workshop: the request the child picked, what the last request produced
// (shown on the island as it arrives in the Storehouse), whether the session's warmup was played,
// and how long the child has been on the island (the non-math time, 05 §8).

import type {
  ChildId,
  DecorId,
  NarrationKey,
  PlannedRequest,
  Recipe,
  SkillId,
  StrandId,
} from '@number-island/shared';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useSession } from '@/app/session/SessionProvider';
import {
  handOver,
  hasMaterials,
  isWaiting,
  noteShown,
  onWaiting,
  takeWaiting,
  together,
} from './handover';

export interface RequestResult {
  requestId: string;
  /** What the request brought to the Storehouse: what it made, less a stone it laid on the road. */
  materials: Recipe;
  /** The decor a completed request earned (`reward.decor`): already in the collection. */
  decor: DecorId[];
  /** The road stone the request's workshop laid (Road Crew): the island counts on to it. */
  road?: number;
  /**
   * The home moments the request brought (#25), read after it is written. The island does not
   * wait for them: it shows at once and the cards join its queue when they are in.
   */
  moments?: Promise<RequestMoments>;
}

export interface RequestMoments {
  /** The workshop the request was played in (the mastery moment draws its building). */
  workshopId?: string;
  /** Skills the child mastered by playing this request, whose badges this tablet just wrote. */
  mastered?: SkillId[];
  /** This request's shell filled the week's jar: what the jar shows. */
  jarFilled?: { places: number; shells: number };
}

/**
 * The session's time outside workshops, on the session's clock (its active milliseconds): the
 * island tells it when the child arrives and leaves.
 */
export interface NonMathTime {
  arrive(activeMs: number): void;
  leave(activeMs: number): void;
  /** Milliseconds on the island so far, the present stay included. */
  ms(activeMs: number): number;
}

export function createNonMathTime(): NonMathTime {
  let banked = 0;
  let since: number | null = null;
  const stay = (activeMs: number) => (since === null ? 0 : Math.max(0, activeMs - since));
  return {
    arrive(activeMs) {
      since ??= activeMs;
    },
    leave(activeMs) {
      banked += stay(activeMs);
      since = null;
    },
    ms: (activeMs) => banked + stay(activeMs),
  };
}

/** The strand's mini-placement a picked request plays instead of its tasks (`placement/strand.ts`). */
export interface PickedPlacement {
  strand: StrandId;
  placementId: string;
}

/** One thing the guide still has to tell: lines to say in order, or a stone to count on to. */
export type Telling = { lines: NarrationKey[] } | { road: number };

/** What the guide told, and has still to tell, of what arrived since the last pick. */
export interface ToldArrivals {
  /** What was noted, told or not: counts of late things and decor, and the laid stone. */
  things: number;
  decor: number;
  road: number;
  /** Something was noted: what comes in from then on is news. */
  begun: boolean;
  /** The lines of what came in after the rest was told: the bubble is about them. */
  news: NarrationKey[] | null;
  /** Noted and not told yet, in the order it came in. */
  owed: Telling[];
}

export interface Hub {
  /** The request being played, from the tap until its result is in. */
  picked: PlannedRequest | null;
  /** The picked request's mini-placement, when it is the first request of a strand to place. */
  placement: PickedPlacement | null;
  pick(request: PlannedRequest, placement?: PickedPlacement | null): void;
  /**
   * One screen plays a picked request: the first `owner` to claim it. A later one (the browser's
   * Forward into a request that is still being written) is refused, so it never starts again.
   */
  claim(requestId: string, owner: object): boolean;
  /** The last finished request, until the island has shown it. */
  result: RequestResult | null;
  /**
   * The picked request is over (however the child left it). When this hub is gone by then, the
   * result waits for the child's next island (`handover.ts`).
   */
  complete(result: RequestResult): void;
  dismissResult(): void;
  /**
   * What requests earned while this child's island was gone waits for this one (`handover.ts`):
   * the island takes it before it plans or speaks, and shows it as `result`. Taken, it is used
   * up, so an island that could not show it now leaves it (`cover`).
   */
  late: boolean;
  takeLate(): void;
  /** How many times things for the Storehouse came in late in this stay: the guide names each. */
  lateThings: number;
  /** The same for decor, which may come after the things of its request: named for its own place. */
  lateDecor: number;
  /**
   * What the guide told and still owes of what arrived since the last pick. It outlives an island
   * that closes for the guide chooser, so nothing is news twice; and a line or a count is owed
   * until it starts itself, so what an island had still to say is told by the next one.
   */
  told: { current: ToldArrivals };
  /**
   * The island says whether something covers it: what waits is not taken meanwhile. No island on
   * screen (a workshop, the guide chooser, the character's screen) counts as covered.
   */
  cover(covered: boolean): void;
  /**
   * True the first time the island takes these moments (`RequestResult.moments`), and never again.
   * They are known by themselves, not by a request: a result can bring those of several.
   */
  takeMoments(moments: Promise<RequestMoments>): boolean;
  /** A request of this stay started with the plan's warmup (04 §6.1). */
  warmedUp: boolean;
  markWarmedUp(): void;
  nonMath: NonMathTime;
}

/**
 * A late result comes to a tab that may miss parts of its version. A card whose code cannot load
 * is left out: it would take the child's island away with it. The jar and the badges stay as they are.
 */
function withItsCards(came: RequestResult | null): RequestResult | null {
  if (!came?.moments) return came;
  const moments = came.moments.then((m) =>
    m.mastered || m.jarFilled
      ? import('./moments/MomentCards').then(
          () => m,
          () => ({}),
        )
      : m,
  );
  return { ...came, moments };
}

const HubContext = createContext<Hub | null>(null);

/** One child's hub (`PlayLayout` keys it by the child). */
export function HubProvider({ childId, children }: { childId: ChildId; children?: ReactNode }) {
  const [picked, setPicked] = useState<PlannedRequest | null>(null);
  const [placement, setPlacement] = useState<PickedPlacement | null>(null);
  const [result, setResult] = useState<RequestResult | null>(null);
  const [warmedUp, setWarmedUp] = useState(false);
  const owner = useRef<{ requestId: string; by: object } | null>(null);
  const momentsTaken = useRef(new WeakSet<Promise<RequestMoments>>());
  const nonMath = useRef<NonMathTime | null>(null);
  nonMath.current ??= createNonMathTime();
  const time = nonMath.current;
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  // A result handed over (`handover.ts`) is the island's to take, once this child's island shows:
  // not during a request, and not once the visit winds down or is over (it waits for the next one).
  const waits = useSyncExternalStore(onWaiting, () => isWaiting(childId));
  const { session, windDown } = useSession();
  const visiting = session !== null && windDown === null;
  const visitingNow = useRef(visiting);
  visitingNow.current = visiting;
  const covered = useRef(true);
  const [lateThings, setLateThings] = useState(0);
  const [lateDecor, setLateDecor] = useState(0);
  const told = useRef<ToldArrivals>({
    things: 0,
    decor: 0,
    road: 0,
    begun: false,
    news: null,
    owed: [],
  });
  const late = waits && visiting && picked === null;
  const hub = useMemo<Hub>(() => {
    /** What waited, for an island that shows it now. */
    const take = () => {
      const came = withItsCards(takeWaiting(childId));
      if (came && hasMaterials(came.materials)) setLateThings((n) => n + 1);
      if (came && came.decor.length > 0) setLateDecor((n) => n + 1);
      return came;
    };
    return {
      picked,
      placement,
      result,
      pick(request, mini = null) {
        owner.current = null;
        told.current = {
          things: lateThings,
          decor: lateDecor,
          road: 0,
          begun: false,
          news: null,
          owed: [],
        };
        setResult(null);
        setPicked(request);
        setPlacement(mini);
      },
      claim(requestId, by) {
        if (picked?.id !== requestId) return false;
        owner.current ??= { requestId, by };
        return owner.current.requestId === requestId && owner.current.by === by;
      },
      complete(done) {
        if (!live.current) {
          handOver(childId, done);
          return;
        }
        // One arrival with what waited meanwhile, so their cards are one queue too.
        const free = visitingNow.current && !covered.current;
        const came = free ? take() : null;
        noteShown(childId, done);
        setPicked((now) => (now?.id === done.requestId ? null : now));
        setResult(came ? together(came, done) : done);
      },
      late,
      takeLate() {
        const came = take();
        if (!came) return;
        if (!result) {
          setResult(came);
          return;
        }
        // Cards of `result` that are not in the island's queue yet join those that came, so both
        // requests bring theirs at once; the island drops them if it still waits for them alone.
        const { moments, ...rest } = result;
        const queued = moments !== undefined && momentsTaken.current.has(moments);
        const both = together(queued ? rest : result, came);
        if (moments && both.moments !== moments) momentsTaken.current.add(moments);
        setResult(both);
      },
      lateThings,
      lateDecor,
      told,
      cover(now) {
        covered.current = now;
      },
      dismissResult: () => setResult(null),
      takeMoments(moments) {
        if (momentsTaken.current.has(moments)) return false;
        momentsTaken.current.add(moments);
        return true;
      },
      warmedUp,
      markWarmedUp: () => setWarmedUp(true),
      nonMath: time,
    };
  }, [childId, picked, placement, result, late, lateThings, lateDecor, warmedUp, time]);
  return <HubContext.Provider value={hub}>{children}</HubContext.Provider>;
}

export function useHub(): Hub {
  const hub = useContext(HubContext);
  if (!hub) throw new Error('useHub: no HubProvider (the play layout provides it)');
  return hub;
}

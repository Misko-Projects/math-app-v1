// The child's home at `/play/:childId`: the island hub (`IslandHub`) while the session runs, and
// the calm sunset when it winds down ("Great playing! See you next time!", no guilt, 05 §7), after
// which the picker returns.

import {
  type AnyEventEnvelope,
  type ChildProfile,
  type IslandState,
  type Recipe,
  type SuggestionRecord,
  waitingSuggestion,
} from '@number-island/shared';
import {
  BigButton,
  icons,
  ReplayButton,
  SpeechBubble,
  SunsetShore,
  useSpeech,
} from '@number-island/ui';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ChildUi, useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import type { ActiveSession } from '@/app/session/SessionController';
import { useSession } from '@/app/session/SessionProvider';
import { useProfiles } from '@/data/hooks';
import { currentAdventureId } from '@/data/placementEvents';

import { firstBuildTarget, firstRunStep, hasBuilt, isNewcomer } from './firstRun';
import { GuideScreen } from './GuideScreen';
import { IslandHub } from './IslandHub';
import { emptyRecap, type Recap, recapPhrases, sessionRecap } from './recap';

const WindDownRecap = lazy(() => import('./WindDownRecap'));
const loadCreator = () => import('./CreatorScreen');
const CreatorScreen = lazy(loadCreator);
const loadPlacement = () => import('@/placement/PlacementScreen');
const PlacementScreen = lazy(loadPlacement);

/**
 * The sunset stays this long before the picker comes back (a tap on "okay" goes sooner): from
 * the start of the goodbye, or from the end of the recap when there is one to say.
 */
export const SUNSET_MS = 9000;

const sameId = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Play sessions whose arrival already decided on a look from a photo (#24). The home remounts on
 * the way back from a workshop; the decision belongs to the session, so a look that synced in
 * during it waits for the next session's arrival.
 */
const photoArrivals = new Set<string>();

export function ChildHomePage() {
  const { childId = '' } = useParams();
  const profiles = useProfiles();
  const { session } = useSession();
  // The session that wound down: it is over by the time the sunset shows.
  const [sunset, setSunset] = useState<ActiveSession | null>(null);
  const windDown = useCallback(() => setSunset(session), [session]);
  // Switching guides (tap the guide on the island, 05 §10); a child with no guide yet chooses first.
  const [choosing, setChoosing] = useState(false);
  const chooseGuide = useCallback(() => setChoosing(true), []);
  // The Character Creator (05 §9, §10 step 2): from the child's own avatar on the island, once
  // after the guide for a profile without `avatarMade`, or pre-filled from a photo suggestion (#24).
  const [dressing, setDressing] = useState(false);
  const [madeHere, setMadeHere] = useState(false);
  // A look from a photo waiting for this child (#24): decided once, when the child arrives on the
  // plain island. A look that syncs in during the visit waits for the next arrival.
  const [photoLook, setPhotoLook] = useState<SuggestionRecord | null | undefined>(undefined);
  const changeLook = useCallback(() => setDressing(true), []);
  // The rest of the first run (05 §10 steps 3–6; `firstRun.ts` decides the step from the profile
  // and the log, read again whenever a step ends). The placement adventure has its turn once per
  // visit; Home on a first-run step leaves to the island as usual for this visit.
  const { store, content } = useAppServices();
  const [boxesDone, setBoxesDone] = useState(false);
  const [left, setLeft] = useState(false);
  const [log, setLog] = useState<{
    events: readonly AnyEventEnvelope[];
    island: IslandState;
  } | null>(null);
  const [reads, setReads] = useState(0);
  const readAgain = useCallback(() => setReads((n) => n + 1), []);
  // What the boxes gave on this visit, shown beside the Storehouse.
  const [cargo, setCargo] = useState<Recipe | undefined>(undefined);
  const donePlacing = useCallback(() => {
    setBoxesDone(true);
    readAgain();
  }, [readAgain]);
  const homeFromPlacing = useCallback(() => {
    setBoxesDone(true);
    setLeft(true);
    readAgain();
  }, [readAgain]);
  const sessionId = session?.sessionId ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again when a step ends (`reads`)
  useEffect(() => {
    let alive = true;
    (async () => {
      const id = childId.toLowerCase();
      const { gameData } = content.store;
      let events = await store.events();
      let island = await store.island();
      // The boxes become materials: whatever the placement's boxes still owe is paid now.
      const home = firstBuildTarget(gameData, { buildings: {} });
      if (home) {
        const target = firstBuildTarget(gameData, island);
        const newcomer = isNewcomer(events, id) && !hasBuilt(events, id);
        // The cargo's rules load with the boxes' screen, off the shell's path (02 §6a).
        const { cargoRule, payCargo } = await import('@/placement/cargo');
        const paid = await payCargo(
          store,
          id,
          currentAdventureId(events, id),
          cargoRule(home.recipe, newcomer && target ? target.recipe : null),
          sessionId,
        );
        if (Object.keys(paid).length > 0) {
          setCargo((had) => {
            const sum: Recipe = { ...had };
            for (const [m, n] of Object.entries(paid))
              sum[m as keyof Recipe] = (sum[m as keyof Recipe] ?? 0) + (n ?? 0);
            return sum;
          });
          events = await store.events();
          island = await store.island();
        }
      }
      if (alive) setLog({ events, island });
    })().catch((e) => {
      // The log could not be read: the island as usual (nothing of the first run is lost).
      recordDiagnostic('firstrun.read', e);
      if (alive) setLeft(true);
    });
    return () => {
      alive = false;
    };
  }, [reads, childId, store, content]);
  // Fetch the creator's chunk ahead, so a tap on the avatar never opens a blank screen.
  useEffect(() => {
    void loadCreator().catch((e) => recordDiagnostic('creator.chunk', e));
    void loadPlacement().catch((e) => recordDiagnostic('placement.chunk', e));
  }, []);
  const doneDressing = useCallback(() => {
    setDressing(false);
    setMadeHere(true);
    setPhotoLook(null);
    // The log may have moved while the character was made (a name synced from another tablet).
    readAgain();
  }, [readAgain]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: decided once a session, at the first read of the log
  useEffect(() => {
    if (photoLook !== undefined || log === null || profiles === undefined) return;
    const me = profiles.find((p) => sameId(p.id, childId));
    if (!me || sessionId === null) return;
    if (photoArrivals.has(sessionId)) {
      setPhotoLook(null);
      return;
    }
    photoArrivals.add(sessionId);
    const arrival = firstRunStep({
      child: me,
      madeHere,
      log,
      gameData: content.store.gameData,
      boxesDone,
      left,
    });
    setPhotoLook(arrival === 'none' ? waitingSuggestion(log.events, me.id, store.now()) : null);
  }, [log, profiles, sessionId]);
  if (profiles === undefined) return null;
  const index = [...profiles]
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
    .findIndex((p) => sameId(p.id, childId));
  const child = profiles.find((p) => sameId(p.id, childId));
  // Only a started session plays here: a reload or a typed URL goes back to the picker.
  const playing = session !== null && sameId(session.childId, childId);
  if (!child || (!playing && sunset === null)) return <Navigate to="/" replace />;
  const step = firstRunStep({
    child,
    madeHere,
    log,
    gameData: content.store.gameData,
    boxesDone,
    left,
  });
  const target =
    log && step === 'build' ? firstBuildTarget(content.store.gameData, log.island) : null;
  // Whether today's end of the boxes leads to the first build.
  const afterBoxes =
    step === 'boxes'
      ? firstRunStep({
          child,
          madeHere,
          log,
          gameData: content.store.gameData,
          boxesDone: true,
          left,
          sortedNow: true,
        })
      : null;
  return (
    <ChildUi ageMode={child.grade === 'K' ? 'k' : 'g1-up'} childId={child.id} guide={child.guide}>
      {sunset ? (
        <SunsetScreen child={child} session={sunset} />
      ) : choosing || step === 'guide' ? (
        <GuideScreen child={child} onDone={() => setChoosing(false)} onWindDown={windDown} />
      ) : dressing || photoLook || step === 'character' ? (
        <Suspense fallback={null}>
          <CreatorScreen
            child={child}
            first={child.avatarMade !== true && !dressing && !photoLook}
            suggestion={dressing ? null : (photoLook ?? null)}
            onDone={doneDressing}
            onWindDown={windDown}
          />
        </Suspense>
      ) : step === null ? null : step === 'boxes' ? (
        <Suspense fallback={null}>
          <PlacementScreen
            child={child}
            onDone={donePlacing}
            onHome={homeFromPlacing}
            onWindDown={windDown}
            next={afterBoxes === 'build' ? 'build' : 'island'}
          />
        </Suspense>
      ) : (
        <IslandHub
          key={step === 'none' ? 'island' : step}
          child={child}
          index={Math.max(0, index)}
          onWindDown={windDown}
          onChangeGuide={chooseGuide}
          onChangeLook={changeLook}
          {...(cargo ? { cargo } : {})}
          {...(step === 'name'
            ? {
                firstRun: {
                  kind: 'name' as const,
                  onNamed: readAgain,
                  onLeave: () => setLeft(true),
                },
              }
            : target
              ? { firstRun: { kind: 'build' as const, target } }
              : {})}
        />
      )}
    </ChildUi>
  );
}

/**
 * The wind-down sunset (06 §2): warm, slow and short, then back to the picker. It shows and says
 * what the child made and built in the session (`recap.ts`), then the goodbye; with nothing made
 * or built, the goodbye alone.
 */
export function SunsetScreen({ child, session }: { child: ChildProfile; session: ActiveSession }) {
  const { say } = useSpeech();
  const { store, content, audio } = useAppServices();
  const navigate = useNavigate();
  const { gameData } = content.store;
  // undefined while the log is read; null with nothing to recap.
  const [recap, setRecap] = useState<Recap | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    Promise.all([store.events(), store.device()]).then(
      ([events, { deviceId }]) => {
        const found = sessionRecap(events, gameData, child.id, session, deviceId, store.now());
        if (alive) setRecap(emptyRecap(found) ? null : found);
      },
      (e) => {
        recordDiagnostic('winddown.recap', e);
        if (alive) setRecap(null);
      },
    );
    return () => {
      alive = false;
    };
  }, [store, gameData, child.id, session]);

  const speak = useCallback(
    () =>
      recap
        ? audio.sayPhrases(recapPhrases(recap, gameData)).catch(() => {})
        : Promise.resolve(say('ui.winddown.done')),
    [recap, audio, gameData, say],
  );
  useEffect(() => {
    if (recap === undefined) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const leaveLater = () => {
      if (alive) timer = setTimeout(() => navigate('/', { replace: true }), SUNSET_MS);
    };
    const spoken = speak();
    // The goodbye alone: the time runs from its start. A recap is heard to its end first.
    if (recap === null) leaveLater();
    else void spoken.then(leaveLater);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [recap, speak, navigate]);

  // The sunset came by itself: the keyboard's focus moves to its "Okay".
  const okay = useRef<HTMLDivElement>(null);
  useEffect(() => {
    okay.current
      ?.querySelector<HTMLButtonElement>('button:last-of-type')
      ?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      className="ni-sunset relative h-dvh min-h-[600px] w-full overflow-hidden"
      data-testid="sunset"
    >
      <SunsetShore
        className="absolute inset-0 size-full"
        title="The sun sets over the sea behind the island."
      />
      <main className="relative flex h-full flex-col items-center justify-end gap-4 px-6 pb-[clamp(1rem,5vh,5rem)]">
        {recap ? (
          <Suspense fallback={null}>
            <WindDownRecap
              recap={recap}
              gameData={gameData}
              mode={child.grade === 'K' ? 'ten-frames' : 'base-ten'}
            />
          </Suspense>
        ) : null}
        <div ref={okay} className="flex flex-wrap items-center justify-center gap-5">
          <SpeechBubble say="ui.winddown.done" tail="none" tone="sun" showText />
          <ReplayButton onPress={() => void speak()} />
          <BigButton
            label="ui.btn.okay"
            icon={<icons.CheckIcon tone="light" />}
            tone="leaf"
            showLabel
            onPress={() => navigate('/', { replace: true })}
          />
        </div>
      </main>
    </div>
  );
}

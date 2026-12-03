// The child's home at `/play/:childId`: the island hub (`IslandHub`) while the session runs, and
// the calm sunset when it winds down ("Great playing! See you next time!", no guilt, 05 §7), after
// which the picker returns.

import type { ChildProfile } from '@number-island/shared';
import {
  BigButton,
  icons,
  ReplayButton,
  SpeechBubble,
  SunsetShore,
  useSpeech,
} from '@number-island/ui';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { ChildUi, useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import type { ActiveSession } from '@/app/session/SessionController';
import { useSession } from '@/app/session/SessionProvider';
import { useProfiles } from '@/data/hooks';
import { suggestionFromState } from './creatorEntry';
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
  const location = useLocation();
  const navigate = useNavigate();
  const suggestion = suggestionFromState(location.state);
  const changeLook = useCallback(() => setDressing(true), []);
  // The placement adventure (05 §10 step 4): once per visit of the child's home, after the guide
  // and the creator. It decides from the log whether today holds anything; else the island.
  const [placed, setPlaced] = useState(false);
  const donePlacing = useCallback(() => setPlaced(true), []);
  // Fetch the creator's chunk ahead, so a tap on the avatar never opens a blank screen.
  useEffect(() => {
    void loadCreator().catch((e) => recordDiagnostic('creator.chunk', e));
    void loadPlacement().catch((e) => recordDiagnostic('placement.chunk', e));
  }, []);
  const doneDressing = useCallback(() => {
    setDressing(false);
    setMadeHere(true);
    if (location.state !== null) void navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);
  if (profiles === undefined) return null;
  const index = [...profiles]
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
    .findIndex((p) => sameId(p.id, childId));
  const child = profiles.find((p) => sameId(p.id, childId));
  // Only a started session plays here: a reload or a typed URL goes back to the picker.
  const playing = session !== null && sameId(session.childId, childId);
  if (!child || (!playing && sunset === null)) return <Navigate to="/" replace />;
  return (
    <ChildUi ageMode={child.grade === 'K' ? 'k' : 'g1-up'} guide={child.guide}>
      {sunset ? (
        <SunsetScreen child={child} session={sunset} />
      ) : choosing || child.guide === undefined ? (
        <GuideScreen child={child} onDone={() => setChoosing(false)} onWindDown={windDown} />
      ) : dressing || suggestion !== null || (child.avatarMade !== true && !madeHere) ? (
        <Suspense fallback={null}>
          <CreatorScreen
            child={child}
            first={child.avatarMade !== true && !dressing && suggestion === null}
            suggestion={suggestion}
            onDone={doneDressing}
            onWindDown={windDown}
          />
        </Suspense>
      ) : !placed && child.skipPlacement !== true ? (
        <Suspense fallback={null}>
          <PlacementScreen child={child} onDone={donePlacing} onWindDown={windDown} />
        </Suspense>
      ) : (
        <IslandHub
          child={child}
          index={Math.max(0, index)}
          onWindDown={windDown}
          onChangeGuide={chooseGuide}
          onChangeLook={changeLook}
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
    store.events().then(
      (events) => {
        const found = sessionRecap(events, gameData, child.id, session);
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

  return (
    <div className="relative h-dvh min-h-[600px] w-full overflow-hidden" data-testid="sunset">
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
        <div className="flex flex-wrap items-center justify-center gap-5">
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

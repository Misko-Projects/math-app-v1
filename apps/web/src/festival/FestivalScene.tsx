// The weekly event's scene at `/play/:childId/festival` (#25 slice 3; 05 §5, §7; 06 screen table):
// the family's own island in its event dress, the co-op picture under it, and the button that
// plays a short turn of mixed review. Loaded on demand.
//
// One mechanism, a skin per entry: Storm Watch is soft grey felt clouds and gentle stitched rain
// over the island that clear to the rainbow when the last item is done (no lightning, no thunder,
// nothing in danger). A festival is an evening: a soft evening sky while it is on (the full one at
// its end), its floats round the island in the shallows (lanterns, drum lanterns or shells, on
// every island however built: floats.ts) lighting in pairs as the row fills, and its reward pieces
// on free ground where there is some, dim while it is on and lit when it is done. No clock
// anywhere, no numbers, no names: the rings are the places left.

import type { ChildProfile, FestivalDef, IslandState } from '@number-island/shared';
import {
  BigButton,
  buildingArtFor,
  Cloud,
  decorArtFor,
  HomeButton,
  IslandScene,
  icons,
  PlacedBuilding,
  terrainOf,
  useNarrationText,
  useSpeech,
  useUiPreferences,
} from '@number-island/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { ChildUi, useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import { useSession } from '@/app/session/SessionProvider';
import { useCollection, useIsland, useProfiles } from '@/data/hooks';
import DecorLayer from '@/island/decorate/DecorLayer';
import { landBox } from '@/island/layout';
import { familyMembers } from '@/island/shared/family';
import { badgesFor, CoopRow } from './CoopRow';
import { festivalDress } from './dress';
import { FestivalFloats } from './FestivalFloats';
import { FestivalTurn } from './FestivalTurn';
import {
  festivalFloats,
  floatKindOf,
  floatObstacles,
  litSlots,
  sceneFrame,
  sceneRoom,
} from './floats';
import { markFestivalSeen } from './seen';
import { festivalFor, settleFestival } from './settle';

const sameId = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const TOTAL = 10;

function useViewport() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

export function FestivalPage() {
  const { childId = '' } = useParams();
  const profiles = useProfiles();
  const { session } = useSession();
  if (profiles === undefined) return null;
  const child = profiles.find((p) => sameId(p.id, childId));
  if (!child || session === null || !sameId(session.childId, childId)) {
    return <Navigate to="/" replace />;
  }
  return (
    <ChildUi ageMode={child.grade === 'K' ? 'k' : 'g1-up'} childId={child.id} guide={child.guide}>
      <FestivalScene child={child} profiles={profiles} />
    </ChildUi>
  );
}

/**
 * `/play/:childId/festival/turn`: a turn while the event is open for items, else back to its scene.
 * The turn keeps the event it began with: when another tablet finishes it meanwhile, the runner
 * ends the turn after the item on screen (`stillOn`), never in the middle of an answer.
 */
export function FestivalTurnPage() {
  const { childId = '' } = useParams();
  const profiles = useProfiles();
  const { session } = useSession();
  const island = useIsland();
  const held = useRef<NonNullable<IslandState['festival']['active']> | null>(null);
  if (profiles === undefined || island === undefined) return null;
  const child = profiles.find((p) => sameId(p.id, childId));
  if (!child || session === null || !sameId(session.childId, childId)) {
    return <Navigate to="/" replace />;
  }
  const now = island.festival.active;
  if (held.current === null && now && now.done.length < TOTAL) held.current = now;
  const active = held.current;
  if (!active) return <Navigate to={`/play/${child.id}/festival`} replace />;
  return (
    <ChildUi ageMode={child.grade === 'K' ? 'k' : 'g1-up'} childId={child.id} guide={child.guide}>
      <FestivalTurn child={child} session={session} active={active} />
    </ChildUi>
  );
}

/** What the scene shows: the event that is on, or the one just done (its end). */
export function sceneOf(
  festivals: readonly FestivalDef[],
  state: IslandState['festival'],
): {
  def: FestivalDef;
  occurrence: number;
  done: IslandState['festival']['active'];
  ended: boolean;
} | null {
  if (state.active) {
    const def = festivals.find((f) => f.id === state.active?.festivalId);
    // All ten done and the completion not folded yet (it is being written): already its end.
    const full = state.active.done.length >= TOTAL;
    return def
      ? {
          def,
          occurrence: state.active.occurrence,
          done: full ? null : state.active,
          ended: full,
        }
      : null;
  }
  if (state.completed === 0) return null;
  const def = festivalFor({ festivals }, state.completed);
  return def ? { def, occurrence: state.completed, done: null, ended: true } : null;
}

export function FestivalScene({
  child,
  profiles,
}: {
  child: ChildProfile;
  profiles: readonly ChildProfile[];
}) {
  const { content } = useAppServices();
  const { gameData } = content.store;
  const island = useIsland();
  const collection = useCollection();
  const navigate = useNavigate();
  const location = useLocation();
  const { audio, store } = useAppServices();
  const { ageMode } = useUiPreferences();
  const text = useNarrationText();
  const { say } = useSpeech();
  const k = ageMode === 'k';
  const size = useViewport();
  const members = useMemo(() => familyMembers(profiles), [profiles]);
  const scene = island ? sceneOf(gameData.festivals, island.festival) : null;
  const spoke = useRef(false);
  useEffect(() => {
    if (!scene || spoke.current) return;
    spoke.current = true;
    say(
      scene.ended
        ? scene.def.kind === 'storm-watch'
          ? 'ui.festival.rainbow'
          : 'ui.festival.done'
        : scene.def.kind === 'storm-watch'
          ? 'ui.festival.storm'
          : 'ui.festival.party',
    );
  }, [scene, say]);

  // The festival track, under the family's music setting like every track.
  useEffect(() => {
    audio.music('festival');
    return () => audio.music(null);
  }, [audio]);
  // Ten done here but not completed yet (the last item came from another tablet): write it.
  const owed = island?.festival.active ? island.festival.active.done.length >= TOTAL : false;
  useEffect(() => {
    if (!owed) return;
    void settleFestival(store, gameData).catch((e) => recordDiagnostic('festival.settle', e));
  }, [owed, store, gameData]);
  // The end, seen here: the home's card does not show it again to this child on this device.
  const endSeen = scene?.ended ? scene.occurrence : null;
  useEffect(() => {
    if (endSeen !== null) markFestivalSeen(child.id, endSeen);
  }, [endSeen, child.id]);

  const rings = island?.ringsUnlocked ?? 1;
  const evening = scene !== null && scene.def.kind !== 'storm-watch';
  const { ring, gap } = sceneRoom(size, k);
  // The land framed in the room; a festival's frame also holds its floats (floats.ts).
  const { crop, floatSize, horizon } = useMemo(
    () => sceneFrame(gameData.island, rings, size, k, evening),
    [gameData.island, rings, size, k, evening],
  );
  // The floats ride where nothing is built; placed once per island state and size.
  const sceneDef = scene?.def;
  const dress = useMemo(
    () =>
      island && sceneDef
        ? festivalDress(
            gameData,
            island,
            collection ?? { decorOwned: {} },
            sceneDef.kind === 'storm-watch' ? [] : sceneDef.rewardDecor,
          )
        : { family: [], event: [] },
    [island, sceneDef, collection, gameData],
  );
  // The floats keep clear of everything built and every piece of decor, the event's included.
  const floats = useMemo(() => {
    if (!island || !floatSize) return [];
    const decor = [...dress.family, ...dress.event].flatMap((i) =>
      i.pos ? [{ art: i.def.art, pos: i.pos }] : [],
    );
    return festivalFloats(gameData, island, floatSize, floatObstacles(gameData, island, decor));
  }, [island, floatSize, gameData, dress]);

  if (!island) return null;
  if (!scene) return <Navigate to={`/play/${child.id}`} replace />;
  const { def, ended } = scene;
  const done = ended ? Array.from({ length: TOTAL }, () => null) : (scene.done?.done ?? []);
  const badges = ended ? [] : badgesFor(members, done);
  const pieces = def.rewardDecor
    .map((id) => gameData.decor.find((d) => d.id === id)?.art)
    .filter((a): a is string => a !== undefined);
  const buildings = Object.entries(island.buildings)
    .map(([instanceId, b]) => ({
      instanceId,
      ...b,
      art: gameData.buildings.find((d) => d.id === b.buildingId)?.art,
    }))
    .sort((a, b) => a.plot[1] - b.plot[1] || a.plot[0] - b.plot[0]);
  const storm = def.kind === 'storm-watch';
  // How far the family is: the island answers each item (clouds thin, lanterns light).
  const share = ended ? 1 : Math.min(1, done.length / TOTAL);
  const land = landBox(gameData.island, rings);
  const Rainbow = decorArtFor('decor/rainbow-arch');
  const rainbowW = land.w * 0.5;
  const terrain = terrainOf(gameData.island, rings);
  const litCount = Math.floor(share * dress.event.length);
  const lit = dress.event.slice(0, litCount);
  const dim = dress.event.slice(litCount);

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-sky"
      data-testid="festival-scene"
      data-festival={def.id}
      data-state={ended ? 'done' : 'on'}
    >
      <IslandScene
        className="absolute inset-0 size-full"
        fit="fill"
        lighting={evening ? 'sunset' : 'day'}
        // Under the storm's clouds no sun shows.
        bareSky={storm && !ended}
        island={{
          rings: gameData.island.rings,
          road: gameData.island.road.filter((s) => s.n <= island.roadLength),
        }}
        ringsUnlocked={rings}
        roadLength={island.roadLength}
        horizon={horizon}
        crop={crop}
        title={text(storm ? 'ui.festival.storm' : 'ui.festival.party')}
      >
        {/* The rainbow stands on the far shore, behind everything built. */}
        {storm && ended && Rainbow ? (
          <svg
            x={land.x + (land.w - rainbowW) / 2}
            y={land.y - rainbowW * 0.62}
            width={rainbowW}
            height={rainbowW}
            overflow="visible"
            aria-hidden
            data-dress="rainbow"
          >
            <Rainbow size={rainbowW} />
          </svg>
        ) : null}
        {floatSize ? (
          <FestivalFloats
            floats={floats}
            size={floatSize}
            kind={floatKindOf(def.id)}
            lit={litSlots(floats, ended ? TOTAL : done.length, TOTAL)}
          />
        ) : null}
        {buildings.map((b) => {
          const id = b.art?.replace(/^building\//, '');
          return b.art && buildingArtFor(b.art) && id ? (
            <PlacedBuilding
              key={b.instanceId}
              id={id as Parameters<typeof PlacedBuilding>[0]['id']}
              plot={b.plot}
              stage={b.level}
              lighting={evening ? 'sunset' : 'day'}
            />
          ) : null;
        })}
        <DecorLayer items={dress.family} selected={null} terrain={terrain} />
        {/* The festival's pieces: dim while it is on, lit when it is done. */}
        <DecorLayer
          items={lit}
          selected={null}
          terrain={terrain}
          lighting={ended ? 'sunset' : undefined}
        />
        <g data-dress="dim" style={{ filter: 'saturate(0.35) brightness(0.92)' }}>
          <DecorLayer items={dim} selected={null} terrain={terrain} />
        </g>
      </IslandScene>
      {storm && !ended ? <StormDress share={share} size={size} /> : null}
      {/* While the festival is on, its evening is a soft one: a light wash over the sunset. */}
      {evening && !ended ? (
        <div
          className="pointer-events-none absolute inset-0 bg-paper/25"
          aria-hidden
          data-dress="soft-evening"
        />
      ) : null}
      <header className="absolute top-4 left-4 z-10 flex items-center gap-3">
        <HomeButton onPress={() => navigate(`/play/${child.id}`, { replace: true })} />
      </header>
      <section
        className="absolute inset-x-0 bottom-4 z-10 flex items-center justify-center"
        style={{ gap: 24 }}
      >
        <div
          className="flex items-center rounded-[22px] bg-paper/95 shadow-soft ring-4 ring-sand-deep"
          style={{ padding: 16 }}
        >
          {ended ? (
            <RewardPicture pieces={storm ? ['decor/rainbow-arch'] : pieces} size={ring * 2 + gap} />
          ) : (
            <CoopRow
              done={badges}
              total={TOTAL}
              ring={ring}
              gap={gap}
              label={text('ui.festival.together')}
            />
          )}
        </div>
        {ended ? (
          <BigButton
            label="ui.btn.okay"
            icon={<icons.CheckIcon tone="light" />}
            tone="leaf"
            showLabel={!k}
            onPress={() => navigate(`/play/${child.id}`, { replace: true })}
          />
        ) : (
          <BigButton
            label="ui.festival.play"
            icon={<icons.ArrowIcon />}
            tone="leaf"
            showLabel={!k}
            onPress={() => navigate(`/play/${child.id}/festival/turn`, { state: location.state })}
          />
        )}
      </section>
    </div>
  );
}

function RewardPicture({ pieces, size }: { pieces: readonly string[]; size: number }) {
  return (
    <div className="flex items-end gap-4" data-testid="festival-reward" aria-hidden>
      {pieces.map((art) => {
        const Icon = decorArtFor(art);
        return Icon ? <Icon key={art} size={size} /> : null;
      })}
    </div>
  );
}

/** Soft grey felt clouds and gentle stitched rain, thinning as the family's row fills. */
function StormDress({ share, size }: { share: number; size: { w: number; h: number } }) {
  const clouds: [number, number, number][] = [
    [0.18, 0.13, 1.5],
    [0.5, 0.09, 1.9],
    [0.82, 0.14, 1.6],
    [0.34, 0.24, 1.2],
    [0.68, 0.25, 1.3],
  ].slice(0, Math.max(1, Math.ceil(5 * (1 - share)))) as [number, number, number][];
  const drops = Math.max(6, Math.round(28 * (1 - share)));
  return (
    <svg
      className="pointer-events-none absolute inset-0 size-full"
      viewBox={`0 0 ${size.w} ${size.h}`}
      preserveAspectRatio="none"
      aria-hidden
      data-dress="storm"
    >
      <defs>
        <linearGradient id="festival-storm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8f9aa6" stopOpacity="0.34" />
          <stop offset="1" stopColor="#8f9aa6" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={size.w} height={size.h * 0.6} fill="url(#festival-storm-sky)" />
      <g className="motion-loop festival-rain">
        {Array.from({ length: drops }, (_, i) => {
          const x = ((i * 137) % 100) / 100;
          const y = 0.2 + ((i * 61) % 40) / 100;
          return (
            <path
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed drops
              key={i}
              d={`M ${x * size.w} ${y * size.h} l -6 18`}
              stroke="#7fa9c9"
              strokeWidth={5}
              strokeLinecap="round"
              opacity={0.75}
            />
          );
        })}
      </g>
      {clouds.map(([x, y, s]) => (
        <g key={`${x}`} style={{ filter: 'saturate(0.3) brightness(0.88)' }}>
          <Cloud x={x * size.w} y={y * size.h} s={s * (size.w / 960)} />
        </g>
      ))}
    </svg>
  );
}

// The weekly event's scene at `/play/:childId/festival` (#25 slice 3; 05 §5, §7; 06 screen table):
// the family's own island in its event dress, the co-op picture under it, and the button that
// plays a short turn of mixed review. Loaded on demand.
//
// One mechanism, a skin per entry: Storm Watch is soft grey felt clouds and gentle stitched rain
// over the island that clear to the rainbow when the last item is done (no lightning, no thunder,
// nothing in danger); a festival hangs its reward pieces over the island, dim while it is on and
// lit when it is done. No clock anywhere, no numbers, no names: the rings are the places left.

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
  useNarrationText,
  useSpeech,
  useUiPreferences,
} from '@number-island/ui';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ChildUi, useAppServices } from '@/app/AppServices';
import { useSession } from '@/app/session/SessionProvider';
import { useIsland, useProfiles } from '@/data/hooks';
import { landBox, roomCrop } from '@/island/layout';
import { familyMembers } from '@/island/shared/family';
import { badgesFor, CoopRow } from './CoopRow';
import { festivalFor } from './settle';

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
    return def
      ? { def, occurrence: state.active.occurrence, done: state.active, ended: false }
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
  const navigate = useNavigate();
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

  const rings = island?.ringsUnlocked ?? 1;
  const ring = size.h >= 700 ? (k ? 72 : 64) : k ? 64 : 56;
  const gap = 12;
  const panelH = 2 * ring + gap + 32;
  const portrait = size.h > size.w;
  const crop = useMemo(() => {
    const land = landBox(gameData.island, rings);
    const room = { left: 16, top: 112, right: size.w - 16, bottom: size.h - panelH - 32 };
    return roomCrop(land, room, size, portrait ? 520 : 800);
  }, [gameData.island, rings, size, panelH, portrait]);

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
        lighting={!storm && ended ? 'sunset' : 'day'}
        island={{
          rings: gameData.island.rings,
          road: gameData.island.road.filter((s) => s.n <= island.roadLength),
        }}
        ringsUnlocked={rings}
        roadLength={island.roadLength}
        crop={crop}
        title={text(storm ? 'ui.festival.storm' : 'ui.festival.party')}
      >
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
      </IslandScene>
      {storm ? (
        <StormDress cleared={ended} size={size} />
      ) : (
        <FestivalDress lit={ended} pieces={pieces} size={size} />
      )}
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
        {ended ? null : (
          <BigButton
            label="ui.festival.play"
            icon={<icons.ArrowIcon />}
            tone="leaf"
            showLabel={!k}
            onPress={() => navigate(`/play/${child.id}/festival/turn`)}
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

/** Soft grey felt clouds and gentle stitched rain; when cleared, the sun and the rainbow. */
function StormDress({ cleared, size }: { cleared: boolean; size: { w: number; h: number } }) {
  const Rainbow = decorArtFor('decor/rainbow-arch');
  if (cleared) {
    return (
      <div
        className="pointer-events-none absolute inset-x-0 top-0 flex justify-center"
        style={{ paddingTop: 40 }}
        aria-hidden
        data-dress="rainbow"
      >
        {Rainbow ? <Rainbow size={Math.min(360, size.w * 0.4)} /> : null}
      </div>
    );
  }
  const clouds: [number, number, number][] = [
    [0.18, 0.13, 1.5],
    [0.5, 0.09, 1.9],
    [0.82, 0.14, 1.6],
    [0.34, 0.24, 1.2],
    [0.68, 0.25, 1.3],
  ];
  return (
    <svg
      className="pointer-events-none absolute inset-0 size-full"
      viewBox={`0 0 ${size.w} ${size.h}`}
      preserveAspectRatio="none"
      aria-hidden
      data-dress="storm"
    >
      <rect x={0} y={0} width={size.w} height={size.h * 0.45} fill="#8f9aa6" opacity={0.28} />
      <g className="motion-loop festival-rain">
        {Array.from({ length: 28 }, (_, i) => {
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

/** The festival's pieces strung over the island: dim while it is on, lit when it is done. */
function FestivalDress({
  lit,
  pieces,
  size,
}: {
  lit: boolean;
  pieces: readonly string[];
  size: { w: number; h: number };
}): ReactNode {
  const n = 5;
  const piece = Math.min(140, size.w / 7);
  return (
    <div
      className="pointer-events-none absolute inset-x-0 flex justify-evenly"
      style={{ top: 88, filter: lit ? undefined : 'saturate(0.35) brightness(0.92)' }}
      aria-hidden
      data-dress={lit ? 'lit' : 'dim'}
    >
      {Array.from({ length: n }, (_, i) => {
        const art = pieces[i % Math.max(1, pieces.length)];
        const Icon = art ? decorArtFor(art) : undefined;
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed places
        return Icon ? <Icon key={i} size={piece} /> : null;
      })}
    </div>
  );
}

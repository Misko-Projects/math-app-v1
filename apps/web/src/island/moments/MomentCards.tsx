// The home's own moments (#25; 05 §5 mastery, §7 weekly goal), loaded lazily with their art.
// - Mastery: the child's buddy receives a stitched badge beside the building of the workshop where
//   the skill was practised, and the guide says "You've really got this now!". Informational, no
//   points, no level, nothing about a sibling.
// - Full jar: the week's jar, full, and the guide says what was done in plain words.

import type { GameData, GuideId, ResidentId } from '@number-island/shared';
import {
  type BuildingArtId,
  BuildingArtView,
  Guide,
  Pebbling,
  pebblingFromResident,
  useNarrationText,
  WeeklyJarArt,
} from '@number-island/ui';
import { MomentDialog } from './MomentDialog';

/** A stitched felt rosette, the badge pinned on the buddy. */
export function BadgeRosette({ size = 64 }: { size?: number }) {
  const petals = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    return `${32 + Math.cos(a) * 19},${30 + Math.sin(a) * 19}`;
  });
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-testid="badge-rosette"
    >
      <path d="M22 40L14 62L24 57L30 63L32 44Z" fill="#c5633d" stroke="#9d4a2b" strokeWidth="2" strokeLinejoin="round" />
      <path d="M42 40L50 62L40 57L34 63L32 44Z" fill="#c5633d" stroke="#9d4a2b" strokeWidth="2" strokeLinejoin="round" />
      {petals.map((p) => {
        const [x, y] = p.split(',').map(Number) as [number, number];
        return <circle key={p} cx={x} cy={y} r={8} fill="#e2a62a" stroke="#b9821b" strokeWidth="1.6" />;
      })}
      <circle cx="32" cy="30" r="15" fill="#f0cb78" stroke="#b9821b" strokeWidth="2" />
      <circle
        cx="32"
        cy="30"
        r="10.5"
        fill="none"
        stroke="#fffbf2"
        strokeWidth="1.8"
        strokeDasharray="3.4 2.6"
      />
      <path
        d="M32 22.5l2.3 4.7 5.2.8-3.8 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.8-3.6 5.2-.8z"
        fill="#c5633d"
        stroke="#9d4a2b"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MasteryCard({
  gameData,
  guide,
  buddyId,
  buildingId,
  stage,
  onClose,
  tuckTo,
}: {
  gameData: Pick<GameData, 'residents'>;
  guide: GuideId | undefined;
  buddyId: ResidentId | null;
  /** The workshop's building where the skill was practised. */
  buildingId: string;
  stage: 1 | 2 | 3;
  onClose: () => void;
  tuckTo?: () => HTMLElement | null;
}) {
  const text = useNarrationText();
  const buddy = gameData.residents.find((r) => r.id === buddyId) ?? null;
  return (
    <MomentDialog
      label={`${text('ui.mastery.got')} ${text('ui.mastery.badge')}`}
      testId="mastery-moment"
      data={{ 'data-building': buildingId }}
      speak={async (audio) => {
        await audio.say('ui.mastery.got');
        await audio.say('ui.mastery.badge');
      }}
      onClose={onClose}
      tuckTo={tuckTo}
    >
      <span className="flex-none self-end">
        <Guide guide={guide} mood="cheer" height={150} />
      </span>
      {buddy ? (
        <span className="relative flex-none" data-testid="mastery-buddy" data-buddy={buddy.id}>
          <Pebbling {...pebblingFromResident(buddy)} size={190} pose="cheer" />
          <span className="motion-entrance absolute -top-2 -right-4">
            <BadgeRosette size={84} />
          </span>
        </span>
      ) : (
        <BadgeRosette size={150} />
      )}
      <span
        className="flex size-[180px] flex-none items-end justify-center self-end [&>svg]:!h-full [&>svg]:!w-full"
        data-testid="mastery-building"
      >
        <BuildingArtView id={buildingId as BuildingArtId} stage={stage} size={170} />
      </span>
    </MomentDialog>
  );
}

export function JarFullCard({
  guide,
  places,
  shells,
  onClose,
  tuckTo,
}: {
  guide: GuideId | undefined;
  places: number;
  shells: number;
  onClose: () => void;
  tuckTo?: () => HTMLElement | null;
}) {
  const text = useNarrationText();
  return (
    <MomentDialog
      label={text('ui.jar.full', { n: shells })}
      testId="jar-full-moment"
      speak={(audio) => audio.say('ui.jar.full', { n: shells })}
      onClose={onClose}
      tuckTo={tuckTo}
    >
      <span className="flex-none self-end">
        <Guide guide={guide} mood="cheer" height={150} />
      </span>
      <span className="flex-none" data-testid="jar-full-art">
        <WeeklyJarArt places={places} shells={shells} size={340} />
      </span>
    </MomentDialog>
  );
}

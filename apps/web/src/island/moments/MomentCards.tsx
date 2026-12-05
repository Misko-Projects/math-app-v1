// The home's own moments (#25; 05 §5 mastery, §7 weekly goal), loaded lazily with their art.
// - Mastery: the child's buddy receives a stitched badge (BuddyWithBadge) beside the building of the workshop where
//   the skill was practised, and the guide says "You've really got this now!". Informational, no
//   points, no level, nothing about a sibling.
// - Full jar: the week's jar, full, and the guide says what was done in plain words.
// - Weekly event done (#25 slice 3): the reward pieces the family earned together, now in
//   Decorate, and "We did it together!". Nobody is named and nothing is counted.

import type { ChildId, GameData, GuideId, ResidentId } from '@number-island/shared';
import {
  BadgeRosette,
  BuddyWithBadge,
  type BuildingArtId,
  BuildingArtView,
  decorArtFor,
  Guide,
  pebblingFromResident,
  sayLines,
  useNarrationText,
  WeeklyJarArt,
} from '@number-island/ui';
import { useAppServices } from '@/app/AppServices';
import { markFestivalSeen } from '@/festival/seen';
import { festivalFor } from '@/festival/settle';
import { MomentDialog } from './MomentDialog';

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
      // The second line only after the first was said to its end: a card dismissed (its line
      // stopped) or a line spoken over says no more.
      speak={(audio) => sayLines(audio, [{ key: 'ui.mastery.got' }, { key: 'ui.mastery.badge' }])}
      onClose={onClose}
      tuckTo={tuckTo}
    >
      <span className="flex-none self-end">
        <Guide guide={guide} mood="cheer" height={150} />
      </span>
      {buddy ? (
        <span className="flex-none" data-testid="mastery-buddy" data-buddy={buddy.id}>
          <BuddyWithBadge spec={pebblingFromResident(buddy)} size={190} />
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

export function FestivalDoneCard({
  guide,
  childId,
  occurrence,
  onClose,
  tuckTo,
}: {
  guide: GuideId | undefined;
  childId: ChildId;
  /** The family's finished event: its reward pieces show, and closing marks it seen here. */
  occurrence: number;
  onClose: () => void;
  tuckTo?: () => HTMLElement | null;
}) {
  const text = useNarrationText();
  const { gameData } = useAppServices().content.store;
  const pieces = (festivalFor(gameData, occurrence)?.rewardDecor ?? [])
    .map((id) => gameData.decor.find((d) => d.id === id)?.art)
    .filter((a): a is string => a !== undefined);
  return (
    <MomentDialog
      label={`${text('ui.festival.done')} ${text('ui.festival.reward')}`}
      testId="festival-done-moment"
      speak={(audio) =>
        sayLines(audio, [{ key: 'ui.festival.done' }, { key: 'ui.festival.reward' }])
      }
      onClose={() => {
        markFestivalSeen(childId, occurrence);
        onClose();
      }}
      tuckTo={tuckTo}
    >
      <span className="flex-none self-end">
        <Guide guide={guide} mood="cheer" height={150} />
      </span>
      <span className="flex flex-none items-end gap-4" data-testid="festival-done-art">
        {pieces.map((art) => {
          const Icon = decorArtFor(art);
          return Icon ? <Icon key={art} size={pieces.length > 1 ? 190 : 300} /> : null;
        })}
      </span>
    </MomentDialog>
  );
}

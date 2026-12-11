// The Character Creator on the child's route (05 §9, §10 step 2; issue #19): once after the guide
// chooser for a child whose profile has no `avatarMade`, and whenever the child taps their own
// avatar on the island home. The child alone, no parent gate: it is their own look, nothing is
// spent, and undo and later visits change it back. Its own lazy chunk (ChildHomePage).
//
// Done saves the look on the profile (`store.setAvatar`, LWW like the guide) and, when it changed,
// appends one `avatar.updated` event; both are local first, so offline works. Home, a reload or
// leaving the route writes nothing. The session's wind-down waits until the child leaves.
//
// Opened on a look from a photo (#24): Done also writes `avatar.suggestion` `used`, and Home writes
// `kept` and saves nothing, so the look stops waiting and the parent page can say what happened.
// A reload writes nothing: the look still waits, for the next arrival.

import {
  type AvatarSpec,
  type ChildProfile,
  creatorStartFromSuggestion,
  type GameData,
  lockedOptions,
  type SuggestionRecord,
  sameLook,
} from '@number-island/shared';
import {
  BUILDING_IDS,
  type BuildingArtId,
  BuildingArtView,
  pebblingFromResident,
} from '@number-island/ui';
import {
  type BuddyChoice,
  CharacterCreator,
  type EarnInfo,
  EarnStars,
} from '@number-island/ui/creator';
import { useCallback, useMemo, useRef } from 'react';
import { useAppServices } from '@/app/AppServices';
import { recordDiagnostic } from '@/app/diagnostics';
import type { WindDownReason } from '@/app/session/SessionController';
import { useCollection } from '@/data/hooks';
import { starterBuddies } from './creatorEntry';
import { useWindDownAfter } from './useWindDownAfter';

const BUILDINGS: ReadonlySet<string> = new Set(BUILDING_IDS);

/**
 * What earns each outfit (GameData.outfits): a building as the island draws it, or a star with
 * how many things to learn. Read from the data, so a new outfit rule needs no code here.
 */
export function earnFor(
  gameData: Pick<GameData, 'outfits' | 'buildings'>,
): Record<string, EarnInfo> {
  const out: Record<string, EarnInfo> = {};
  for (const { option, unlock } of gameData.outfits) {
    if ('building' in unlock) {
      const art = gameData.buildings
        .find((b) => b.id === unlock.building)
        ?.art.replace(/^building\//, '');
      if (art !== undefined && BUILDINGS.has(art)) {
        out[option] = {
          picture: <BuildingArtView id={art as BuildingArtId} stage={unlock.level ?? 1} />,
          line: 'ui.avatar.locked.build',
        };
        continue;
      }
    }
    if ('masteredCount' in unlock) {
      out[option] = {
        picture: <EarnStars count={unlock.masteredCount} />,
        line: 'ui.avatar.locked.learn',
        vars: { count: unlock.masteredCount },
      };
      continue;
    }
    out[option] = { picture: <EarnStars count={0} />, line: 'ui.avatar.locked.later' };
  }
  return out;
}

export function buddiesFor(gameData: Pick<GameData, 'residents'>): BuddyChoice[] {
  return starterBuddies(gameData).map((r) => ({
    id: r.id,
    pebbling: pebblingFromResident(r),
    nameLine: `res.${r.id}`,
  }));
}

export default function CreatorScreen({
  child,
  first,
  suggestion,
  onDone,
  onWindDown,
}: {
  child: ChildProfile;
  /** The first visit (05 §10 step 2): no Home, Done is the way on. */
  first: boolean;
  /** A look from a photo (#24) to start from; Done then saves with source `photo-suggestion`. */
  suggestion: SuggestionRecord | null;
  /** After Done (saved) or Home (nothing written). */
  onDone: () => void;
  onWindDown: (reason: WindDownReason) => void;
}) {
  const { store, content } = useAppServices();
  const { gameData } = content.store;
  const collection = useCollection();
  const leave = useWindDownAfter(onWindDown);
  const busy = useRef(false);
  const locked = useMemo(
    () => lockedOptions(gameData.outfits, collection?.outfitsUnlocked ?? []),
    [gameData, collection],
  );
  const earn = useMemo(() => earnFor(gameData), [gameData]);
  const buddies = useMemo(() => buddiesFor(gameData), [gameData]);
  // The visit's starting look is fixed when it opens (a sync landing mid-visit does not reset it).
  const initial = useRef<AvatarSpec | null>(null);
  initial.current ??= suggestion
    ? creatorStartFromSuggestion(child.avatar, suggestion.look, locked)
    : child.avatar;

  const finish = useCallback(() => {
    if (!leave()) onDone();
  }, [leave, onDone]);

  /** The look from a photo stops waiting: `used` after Done, `kept` after Home. */
  const close = useCallback(
    async (action: 'used' | 'kept') => {
      if (!suggestion) return;
      await store
        .append(
          'avatar.suggestion',
          { suggestionId: suggestion.suggestionId, action },
          { childId: child.id },
        )
        .catch((e: unknown) => recordDiagnostic('avatar.suggestion', e));
    },
    [store, suggestion, child.id],
  );
  const home = useCallback(() => {
    void close('kept').then(finish);
  }, [close, finish]);

  /** Saves, then leaves; false (stay, the work kept) when the save failed. */
  const done = useCallback(
    async (look: AvatarSpec): Promise<boolean> => {
      if (busy.current) return false;
      busy.current = true;
      try {
        const changed = !sameLook(look, child.avatar);
        // The look and its event commit together (one transaction), or neither does.
        if (changed || child.avatarMade !== true) {
          await store.setAvatar(
            child.id,
            look,
            changed ? { event: suggestion ? 'photo-suggestion' : 'creator' } : {},
          );
        }
      } catch (e) {
        recordDiagnostic('avatar.save', e);
        return false;
      } finally {
        busy.current = false;
      }
      await close('used');
      finish();
      return true;
    },
    [child, store, suggestion, finish, close],
  );

  return (
    <CharacterCreator
      initial={initial.current}
      locked={locked}
      earn={earn}
      buddies={buddies}
      onDone={done}
      {...(first ? {} : { onHome: home })}
    />
  );
}

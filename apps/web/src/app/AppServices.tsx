// The app-wide providers (02 §2 `src/app`): the booted services, D01's DataProvider, and the UI
// preferences with the AudioManager and narration text (U01, A01). Family audio settings follow
// the stored settings document live.

import {
  type ChildId,
  type ChildSettings,
  type NarrationKey,
  usableSnapRadiusPx,
} from '@number-island/shared';
import { type AgeMode, GuideProvider, planLine, UiProvider } from '@number-island/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react';
import { DataProvider, useSettings } from '@/data/hooks';
import type { AppServices } from './boot/boot';
import { NarrationCaption } from './NarrationCaption';
import { SessionProvider } from './session/SessionProvider';

const ServicesContext = createContext<AppServices | null>(null);

/** The booted services. Only valid below `<AppProviders>`. */
export function useAppServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('useAppServices must be used inside <AppProviders>');
  return services;
}

/** Whether the sync client is running (re-renders when it starts or stops). */
export function useSyncRunning(): boolean {
  const { sync } = useAppServices();
  return useSyncExternalStore(sync.subscribe, sync.isRunning, sync.isRunning);
}

/** Keeps the AudioManager's volumes, voice rate and music flag in step with family settings. */
function FamilyAudioSettings() {
  const { audio } = useAppServices();
  const settings = useSettings();
  const family = settings?.family;
  useEffect(() => {
    if (family) audio.applyFamilySettings(family);
  }, [audio, family]);
  return null;
}

function useNarrationResolver(services: AppServices) {
  const { narration } = services.content;
  return useCallback(
    (key: NarrationKey, vars?: Record<string, string | number>) =>
      planLine(narration, key, vars)?.text,
    [narration],
  );
}

/**
 * A child's stored settings (02 §5.8 `ChildSettings`), read live; undefined until loaded and
 * without a child. `ChildUi` reads `captions`, `speakOnTap`, `tapOnly` and `snapRadiusPx` here; the Rhythm
 * Orchard, `timedChallenges`. Right after a switch to another child it is undefined until that
 * child's settings are read: never the previous child's.
 */
export function useChildSettings(childId: ChildId | undefined): ChildSettings | null | undefined {
  const { store } = useAppServices();
  const read = useLiveQuery(
    async () =>
      childId === undefined ? null : { childId, value: await store.childSettings(childId) },
    [store, childId],
  );
  if (read === undefined) return undefined;
  if (read === null) return childId === undefined ? null : undefined;
  return read?.childId === childId ? read.value : undefined;
}

/**
 * Child screens' UI preferences (06 §4 target sizes, §5 reading rules): `k` makes every control
 * K-sized and icon-only. The Profile Picker uses `k` (anyone may be about to play).
 *
 * `speakOnTap` (02 §5.8) is the child's stored setting, read live: off until it has loaded (never a
 * burst of speech, then silence) and off without a child (the picker), the default since the
 * owner's decision of 2026-12-04.
 *
 * The motor settings (06 §7, #270) are the child's own too, read live the same way: `tapOnly`
 * (no drag begins anywhere below) and `snapRadiusPx`, held to the range play uses
 * (`usableSnapRadiusPx`). Until a child's settings have loaded (after mount or a switch) play is
 * tap-only: a drag begun in that interval could not be taken back once a tap-only setting arrives,
 * and taps work either way. With no child, dragging is on at 48 px.
 */
export function ChildUi({
  ageMode,
  childId,
  guide,
  children,
}: {
  ageMode: AgeMode;
  /** The child whose settings apply; omitted on screens before a child is chosen. */
  childId?: ChildId | undefined;
  /** The child's guide (05 §1), drawn by the screens under this child's route. */
  guide?: string | undefined;
  children: ReactNode;
}) {
  const services = useAppServices();
  const narrationText = useNarrationResolver(services);
  const settings = useChildSettings(childId);
  const loading = childId !== undefined && settings === undefined;
  return (
    <UiProvider
      ageMode={ageMode}
      speakOnTap={settings?.speakOnTap ?? false}
      tapOnly={loading || (settings?.tapOnly ?? false)}
      snapRadiusPx={usableSnapRadiusPx(settings?.snapRadiusPx)}
      audio={services.audio}
      narrationText={narrationText}
    >
      {childId && (
        <NarrationCaption
          key={childId}
          audio={services.audio}
          enabled={settings?.captions === true}
        />
      )}
      <GuideProvider guide={guide}>{children}</GuideProvider>
    </UiProvider>
  );
}

export function AppProviders({
  services,
  children,
}: {
  services: AppServices;
  children: ReactNode;
}) {
  const narrationText = useNarrationResolver(services);
  return (
    <ServicesContext.Provider value={services}>
      <DataProvider store={services.store}>
        <UiProvider audio={services.audio} narrationText={narrationText}>
          <FamilyAudioSettings />
          <SessionProvider controller={services.session}>{children}</SessionProvider>
        </UiProvider>
      </DataProvider>
    </ServicesContext.Provider>
  );
}

// The app-wide providers (02 §2 `src/app`): the booted services, D01's DataProvider, and the UI
// preferences with the AudioManager and narration text (U01, A01). Family audio settings follow
// the stored settings document live.

import type { ChildId, NarrationKey } from '@number-island/shared';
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
 * without a child. `ChildUi` reads `speakOnTap` here; the Rhythm Orchard, `timedChallenges`.
 */
export function useChildSettings(childId: ChildId | undefined) {
  const { store } = useAppServices();
  return useLiveQuery(
    () => (childId === undefined ? null : store.childSettings(childId)),
    [store, childId],
  );
}

/**
 * Child screens' UI preferences (06 §4 target sizes, §5 reading rules): `k` makes every control
 * K-sized and icon-only. The Profile Picker uses `k` (anyone may be about to play).
 *
 * `speakOnTap` (02 §5.8) is the child's stored setting, read live: off until it has loaded (never a
 * burst of speech, then silence) and off without a child (the picker), the default since the
 * owner's decision of 2026-12-04.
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
  return (
    <UiProvider
      ageMode={ageMode}
      speakOnTap={settings?.speakOnTap ?? false}
      audio={services.audio}
      narrationText={narrationText}
    >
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

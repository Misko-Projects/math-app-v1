import { useSyncExternalStore } from 'react';
import { recordDiagnostic } from '@/app/diagnostics';

/*
 * The avatar art (packages/ui/src/art/avatar, issue #19) is its own chunk, so its drawings stay out
 * of the initial JS. main.tsx starts loading it at boot; until it is ready (or if it fails) an
 * avatar draws as the child's lettered colour disc, never as a different face that is then
 * swapped. The profile picker holds its cards until the art is ready (useAvatarArtSettled).
 */

type AvatarArtModule = typeof import('@number-island/ui/avatar');

let art: AvatarArtModule | null = null;
let failed = false;
let loading: Promise<AvatarArtModule | null> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

/** Start loading the avatar art (once); resolves with the module, or null if it failed. */
export function loadAvatarArt(): Promise<AvatarArtModule | null> {
  loading ??= import('@number-island/ui/avatar').then(
    (m) => {
      art = m;
      emit();
      return m;
    },
    (e: unknown) => {
      failed = true;
      recordDiagnostic('avatar.art', e);
      emit();
      return null;
    },
  );
  return loading;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** The avatar art module once loaded, else null (starts the load on first use). */
export function useAvatarArt(): AvatarArtModule | null {
  if (!loading) void loadAvatarArt();
  return useSyncExternalStore(
    subscribe,
    () => art,
    () => art,
  );
}

/** True once the art has loaded or failed to load (a failed load draws lettered discs). */
export function useAvatarArtSettled(): boolean {
  if (!loading) void loadAvatarArt();
  return useSyncExternalStore(
    subscribe,
    () => art !== null || failed,
    () => art !== null || failed,
  );
}

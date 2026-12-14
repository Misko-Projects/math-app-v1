// The music track ids and their labels (05 §12). Kept apart from the track recipes (`tracks.ts`)
// so the AudioManager can check a track id without loading the music engine, which loads on
// demand (`player.ts` via `loadMusic`, 02 §6).

export const MUSIC_IDS = [
  'island',
  'festival',
  'sunset',
  'workshop.shore',
  'workshop.harbor',
  'workshop.garden',
  'workshop.town',
] as const;

export type KnownMusicId = (typeof MUSIC_IDS)[number];

const known: ReadonlySet<string> = new Set(MUSIC_IDS);

export function isKnownMusic(id: string): id is KnownMusicId {
  return known.has(id);
}

export const MUSIC_CATALOG: Record<KnownMusicId, { label: string; use: string }> = {
  island: { label: 'Island loop', use: 'The island hub' },
  festival: { label: 'Festival theme', use: 'Festivals and celebrations' },
  sunset: { label: 'Sunset theme', use: 'Winding down at the end of a session' },
  'workshop.shore': {
    label: 'Shore workshops',
    use: 'Road Crew, Lantern Grove, Treasure Beach, Practice Pier',
  },
  'workshop.harbor': {
    label: 'Harbor workshops',
    use: "Ten-Boat Dock, Brick Factory, Builder's Yard",
  },
  'workshop.garden': {
    label: 'Garden workshops',
    use: 'Garden Terraces, Bakery, Rhythm Orchard',
  },
  'workshop.town': {
    label: 'Town workshops',
    use: 'Market, Clock Tower & Ferry, Weigh Station, Puzzle Tower',
  },
};

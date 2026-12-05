// Which weekly event's end each child has seen, on this device (#25 slice 3): the last completed
// occurrence they were shown (the scene's end or the home's card). Never synced: a sync that brings
// several completions shows one card, for the latest, and each child sees it once per device.

const key = (childId: string) => `ni.festivalSeen.${childId.toLowerCase()}`;

export function festivalSeen(childId: string): number {
  try {
    const n = Number(localStorage.getItem(key(childId)) ?? '0');
    return Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function markFestivalSeen(childId: string, occurrence: number): void {
  try {
    if (occurrence > festivalSeen(childId)) localStorage.setItem(key(childId), String(occurrence));
  } catch {
    // Private mode without storage: the card may show again next visit; nothing else depends on it.
  }
}

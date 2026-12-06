// What this device remembers about the placement adventure beyond the event log (Refs #26). Neither
// note is an event: losing one costs at most one more invitation, or the rest of a day's boxes.
//
// - The day the invitation was last shown: it shows at the first entry of a local day only.
// - The day a frustration stop ended a mini-session (a probe event cannot carry the signal, so the
//   replay would reopen the day's mini-session; the next day starts a new one anyway).

const INVITE = 'ni.placement.invite.';
const RESTED = 'ni.placement.rested.';

const key = (prefix: string, childId: string) => `${prefix}${childId.toLowerCase()}`;

function read(k: string): string | null {
  try {
    return globalThis.localStorage?.getItem(k) ?? null;
  } catch {
    return null;
  }
}

function write(k: string, v: string): void {
  try {
    globalThis.localStorage?.setItem(k, v);
  } catch {
    // Private mode or a full store: the note is only a courtesy.
  }
}

// The invitation note names its adventure (`<placementId>|<day>`): after a placement reset the
// new adventure is a new invitation, even on a day the old one was shown (#23 slice 5).
export const inviteShownOn = (childId: string, placementId: string): string | null => {
  const raw = read(key(INVITE, childId));
  const at = raw?.lastIndexOf('|') ?? -1;
  return raw && at >= 0 && raw.slice(0, at) === placementId ? raw.slice(at + 1) : null;
};

export const markInviteShown = (childId: string, placementId: string, day: string): void =>
  write(key(INVITE, childId), `${placementId}|${day}`);

export function restedDay(childId: string): { placementId: string; day: string } | null {
  const raw = read(key(RESTED, childId));
  if (!raw) return null;
  const at = raw.lastIndexOf('|');
  return at < 0 ? null : { placementId: raw.slice(0, at), day: raw.slice(at + 1) };
}

export const markRested = (childId: string, placementId: string, day: string): void =>
  write(key(RESTED, childId), `${placementId}|${day}`);

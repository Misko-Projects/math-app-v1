// The invitation note names its adventure (#23 review round 1): after a placement reset the new
// adventure is invited even on a day this tablet showed the old one's invitation.

import { beforeEach, describe, expect, it } from 'vitest';
import { adventurePlacementId } from '@/data/placementEvents';
import { inviteShownOn, markInviteShown } from './deviceNotes';

const CHILD = '019a0000-0000-7000-8000-00000000c001';
const DAY = '2026-12-06';

describe('the invitation note', () => {
  beforeEach(() => localStorage.clear());

  it('holds the day for the adventure it was shown for', () => {
    markInviteShown(CHILD, adventurePlacementId(CHILD), DAY);
    expect(inviteShownOn(CHILD, adventurePlacementId(CHILD))).toBe(DAY);
  });

  it('says nothing for the adventure of a reset made later that day', () => {
    markInviteShown(CHILD, adventurePlacementId(CHILD), DAY);
    expect(inviteShownOn(CHILD, adventurePlacementId(CHILD, 'r1'))).toBeNull();
    markInviteShown(CHILD, adventurePlacementId(CHILD, 'r1'), DAY);
    expect(inviteShownOn(CHILD, adventurePlacementId(CHILD, 'r1'))).toBe(DAY);
    expect(inviteShownOn(CHILD, adventurePlacementId(CHILD))).toBeNull();
  });

  it('an older build’s note (the day alone) costs at most one more invitation', () => {
    localStorage.setItem(`ni.placement.invite.${CHILD}`, DAY);
    expect(inviteShownOn(CHILD, adventurePlacementId(CHILD))).toBeNull();
  });
});

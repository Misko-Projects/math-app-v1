// The weekly event's co-op picture (05 §5 shared projects, §7): a ten frame of stitched rings, and
// each finished item puts the badge of the child who did it in the next ring, in the order done.
// No numbers, no names, no per-child totals: the family fills one row together. Empty rings are
// the places left, so a child who cannot read sees how much is left.

import type { AvatarSpec, ChildId } from '@number-island/shared';
import { ChildAvatar } from '@/app/picker/ChildAvatar';
import type { FamilyMember } from '@/island/shared/family';

export interface CoopBadge {
  name: string;
  avatar: Partial<AvatarSpec>;
  /** The child's place in the family (their accent colour, as everywhere). */
  index: number;
}

/** The badges of the event's items, in order: a child no longer in the family is a plain badge. */
export function badgesFor(
  members: readonly FamilyMember[],
  done: readonly (ChildId | null)[],
): (CoopBadge | null)[] {
  return done.map((id) => {
    const m =
      id === null
        ? undefined
        : members.find((x) => x.profile.id.toLowerCase() === id.toLowerCase());
    return m ? { name: m.profile.name, avatar: m.profile.avatar, index: m.index } : null;
  });
}

const RING_LINE = '#8a6f5c';

export function CoopRow({
  done,
  total,
  ring,
  gap,
  label,
  plain = false,
}: {
  /** Who finished each item, in order; null for a child no longer in the family. */
  done: readonly (CoopBadge | null)[];
  total: number;
  /** A ring's size in px. */
  ring: number;
  gap: number;
  label?: string;
  /** A plain dot in the child's colour with their letter, never a face (the home's small sign). */
  plain?: boolean;
}) {
  const perRow = Math.ceil(total / 2);
  return (
    <div
      role="img"
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-testid="festival-coop"
      data-done={Math.min(done.length, total)}
      data-total={total}
      className="grid flex-none"
      style={{ gridTemplateColumns: `repeat(${perRow}, ${ring}px)`, gap }}
    >
      {Array.from({ length: total }, (_, i) => {
        const badge = i < done.length ? done[i] : undefined;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: places are fixed, in order
          <span key={i} className="relative block" style={{ width: ring, height: ring }}>
            {badge === undefined ? (
              <svg width={ring} height={ring} viewBox="0 0 20 20" aria-hidden data-place="empty">
                <circle cx="10" cy="10" r="8.6" fill="#f6eedb" opacity="0.85" />
                <circle
                  cx="10"
                  cy="10"
                  r="7.4"
                  fill="none"
                  stroke={RING_LINE}
                  strokeWidth="1.3"
                  strokeDasharray="2.2 1.6"
                  strokeLinecap="round"
                />
              </svg>
            ) : badge === null ? (
              <svg width={ring} height={ring} viewBox="0 0 20 20" aria-hidden data-place="done">
                <circle cx="10" cy="10" r="9" fill="#e5b84e" />
                <circle cx="10" cy="10" r="4" fill="#f6eedb" />
              </svg>
            ) : (
              <span data-place="done" className="block" style={{ width: ring, height: ring }}>
                <ChildAvatar
                  name={badge.name}
                  avatar={badge.avatar}
                  index={badge.index}
                  size={ring}
                  plain={plain || ring < 24}
                  letter={ring >= 40}
                  className="block size-full"
                />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

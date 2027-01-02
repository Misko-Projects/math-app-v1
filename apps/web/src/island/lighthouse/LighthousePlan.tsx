// The Lighthouse the family is gathering for, beside the things that just came back (#369): a
// dashed, faint picture (planned, not built: it is never on the map), its three materials as far
// as they lie in the Storehouse, and the children who made them. The recipe card's own marks: what
// is still missing is a faint picture in a dashed place, and what is all there has a check.

import type { GameData, NarrationKey } from '@number-island/shared';
import { BuildingArtView, icons, materialArtFor, useNarrationText } from '@number-island/ui';
import { ChildBadge, type FamilyMember } from '../shared/family';
import type { Delivery, Stage } from './rules';

/** The plan, a material's place and a maker's badge (px), in one line: the box stays low. */
const PLAN = { width: 32, height: 60 };
/** The tower alone, of the picture's own units: the kit's box leaves room for its beams. */
const TOWER = { x: -32, y: -208, w: 64, h: 178 };
const PLACE = 34;
const BADGE = 28;
/** How far the next badge overlaps the one before it, as under a Storehouse pile. */
const OVERLAP = 6;
const CHECK = 16;

/** The stages for a screen reader, as the picture shows them: no numbers. Never said by the guide. */
const WORDS: Readonly<Record<Stage, string>> = { waiting: 'none yet', begun: 'some', here: 'all' };

const DASHED = { outline: '2px dashed rgb(58 45 41 / 0.5)', outlineOffset: -2 };

function Place({ art, stage }: { art: string; stage: Stage }) {
  const Art = materialArtFor(art);
  const size = PLACE - 6;
  return (
    <span
      className="relative flex items-center justify-center rounded-[8px]"
      style={{ width: PLACE, height: PLACE, ...(stage === 'here' ? {} : DASHED) }}
      data-stage={stage}
    >
      {Art && stage !== 'here' ? <Art size={size} style={{ opacity: 0.25 }} /> : null}
      {Art && stage !== 'waiting' ? (
        <span
          className="absolute inset-0 flex items-center justify-center"
          // Begun: its lower half is filled in.
          style={stage === 'begun' ? { clipPath: 'inset(50% 0 0 0)' } : undefined}
        >
          <Art size={size} />
        </span>
      ) : null}
      {stage === 'here' ? (
        <span className="absolute -right-1 -bottom-1 rounded-full bg-paper leading-[0]">
          <icons.CheckIcon width={CHECK} height={CHECK} />
        </span>
      ) : null}
    </span>
  );
}

export function LighthousePlan({
  delivery,
  members,
  gameData,
}: {
  delivery: Delivery;
  members: readonly FamilyMember[];
  gameData: Pick<GameData, 'materials'>;
}) {
  const t = useNarrationText();
  const material = (id: string) => gameData.materials.find((m) => m.id === id);
  // A maker the family no longer has is not among the members, so nobody is drawn for them.
  const makers = members.filter((m) => delivery.makers.includes(m.profile.id.toLowerCase()));
  const label = [
    t(delivery.line),
    delivery.stages
      .map((s) => {
        const name = material(s.materialId)?.name;
        return `${name ? t(name as NarrationKey) : s.materialId}: ${WORDS[s.stage]}`;
      })
      .join(', '),
    makers.map((m) => m.profile.name).join(', '),
  ];
  return (
    <div
      role="img"
      aria-label={label.filter(Boolean).join(' ')}
      className="flex flex-none items-center gap-2"
      data-arrived="lighthouse"
    >
      <span
        className="flex flex-none items-center justify-center rounded-[8px] leading-[0]"
        style={{ ...PLAN, ...DASHED }}
        data-part="plan"
      >
        <BuildingArtView
          id="lighthouse"
          stage={1}
          crop={TOWER}
          size={20}
          style={{ opacity: 0.5 }}
        />
      </span>
      <span className="flex gap-1">
        {delivery.stages.map((s) => (
          <Place key={s.materialId} art={material(s.materialId)?.art ?? ''} stage={s.stage} />
        ))}
      </span>
      {/* Beside them all, not under one of them: nobody is named for a material. */}
      {makers.length > 0 ? (
        <span className="flex" data-part="makers" data-children={makers.length}>
          {makers.map((m, i) => (
            <span key={m.profile.id} style={{ marginLeft: i === 0 ? 0 : -OVERLAP }}>
              <ChildBadge member={m} size={BADGE} />
            </span>
          ))}
        </span>
      ) : members.length === 0 && delivery.makers.length > 0 ? (
        // The family is read a moment after the box: its badges' place is kept, so the box is as
        // wide from its first frame.
        <span
          data-part="makers-place"
          style={{ width: BADGE + (delivery.makers.length - 1) * (BADGE - OVERLAP) }}
        />
      ) : null}
    </div>
  );
}

import { resolveAvatar } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { viewBoxOf } from '../../patterns/creator/crops';
import { AvatarArt, DollArt, type DollPart } from './AvatarDoll';
import type { Expression } from './face';
import { BRIM_HALF, hatCovers, rimOf } from './hats';
import { sampleAvatars } from './sample';

/*
 * The child's felt doll (05 §9, issue #19). `Sampled200Part1` to `Part4` are the layering check of the issue's
 * acceptance: 200 seeded specs (every option at least once, every hair class × hat kind ×
 * glasses), each checked in the browser for layering glitches.
 */

const meta: Meta = { title: 'Art/Avatar', parameters: { layout: 'fullscreen' } };
export default meta;

const RINGS = ['#179489', '#e5b84e', '#da614a', '#508f41', '#95cbf8', '#d3aef8'];
const SPECS = sampleAvatars(200, 19);
const CELLS = SPECS.map((s, i) => ({ s, i, key: `spec-${i}` }));

/** The layers of the fill pass, in the order they must be drawn. */
const ORDER = [
  'hair-back',
  'accessory-back',
  'legs',
  'shoes',
  'bottom',
  'top',
  'bottom-over',
  'arms',
  'neck',
  'accessory',
  'ears',
  'head',
  'face',
  'hair-front',
  'glasses',
  'accessory-head',
  'hat',
];
const REQUIRED = [
  'legs',
  'shoes',
  'bottom',
  'top',
  'arms',
  'neck',
  'ears',
  'head',
  'face',
  'hair-front',
];
const COVERING = '[data-layer="hair-front"],[data-layer="hat"],[data-layer="accessory-head"]';

const center = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2] as const;

/** 50 of the 200 specs: the check runs in four stories so each stays well inside the timeout. */
function sampled(part: 0 | 1 | 2 | 3): StoryObj {
  const part50 = CELLS.slice(part * 50, part * 50 + 50);
  return {
    render: () => (
      <div
        data-reduced-motion="true"
        style={{ display: 'flex', flexWrap: 'wrap', gap: 4, padding: 8, background: '#f3e6cc' }}
      >
        {part50.map(({ s, i, key }) => (
          <div key={key} data-spec={i} style={{ width: 120, height: 120 }}>
            <AvatarArt
              avatar={s}
              framing="full"
              tier="lg"
              ring={RINGS[i % 6] as string}
              className="size-full"
            />
          </div>
        ))}
      </div>
    ),
    play: async ({ canvasElement }) => {
      const shown = [...canvasElement.querySelectorAll<HTMLElement>('[data-spec]')];
      await expect(shown.length).toBe(50);
      for (const cell of shown) {
        const i = Number(cell.dataset.spec);
        const spec = SPECS[i];
        if (!spec) throw new Error(`no spec ${i}`);
        const tag = `spec ${i} (${spec.skinTone} ${spec.hairStyle} ${spec.hat ?? '-'} ${spec.glasses ?? '-'})`;
        const svg = cell.querySelector('svg') as SVGSVGElement;
        const fill = svg.querySelector('[data-pass="fill"]') as SVGGElement;
        // No broken geometry.
        await expect(svg.outerHTML.includes('NaN'), tag).toBe(false);
        // Every required layer is there and paints something; worn items are drawn, others not.
        const layers = [...fill.querySelectorAll<SVGGElement>('[data-layer]')];
        const names = layers.map((l) => l.dataset.layer as string);
        for (const r of REQUIRED) {
          const el = layers.find((l) => l.dataset.layer === r);
          await expect(el, `${tag}: ${r}`).toBeDefined();
          const b = (el as SVGGElement).getBBox();
          await expect(b.width > 0 && b.height > 0, `${tag}: ${r} is empty`).toBe(true);
        }
        await expect(names.includes('glasses'), `${tag}: glasses`).toBe(spec.glasses !== null);
        await expect(names.includes('hat'), `${tag}: hat`).toBe(spec.hat !== null);
        // Z-order: the layers come in the declared order.
        const idx = names.map((n) => ORDER.indexOf(n));
        await expect(idx.includes(-1), `${tag}: unknown layer`).toBe(false);
        await expect(
          [...idx].sort((a, b) => a - b),
          `${tag}: z-order ${names.join(',')}`,
        ).toEqual(idx);
        // A hat that covers hides every hair part above the brim line.
        if (hatCovers(spec.hat)) {
          for (const h of fill.querySelectorAll('[data-layer^="hair-"]')) {
            await expect(h.getAttribute('clip-path'), `${tag}: hair under the hat`).toMatch(
              /^url\(#brim/,
            );
          }
        }
        // Nothing of the doll leaves the ring (hair and hats clear it alike).
        cell.scrollIntoView({ block: 'center' });
        const box = svg.getBoundingClientRect();
        const doll = fill.getBoundingClientRect();
        const m = box.width * 0.03;
        await expect(
          doll.top >= box.top + m && doll.bottom <= box.bottom - m,
          `${tag}: inside the ring`,
        ).toBe(true);
        await expect(
          doll.left >= box.left && doll.right <= box.right,
          `${tag}: inside the ring`,
        ).toBe(true);
        // The hair, the hat and the feet stay inside the round ring with one margin (2 % of the
        // avatar): points along every outline, in screen space, against the ring's radius.
        const cx = box.left + box.width / 2;
        const cy = box.top + box.height / 2;
        const limit = box.width * (0.46 - 0.02);
        for (const path of fill.querySelectorAll<SVGPathElement>(
          '[data-layer^="hair-"] path, [data-layer="hat"] path, [data-layer="shoes"] path',
        )) {
          // Cheap first: a piece whose whole box is inside the ring needs no sampling.
          const r = path.getBoundingClientRect();
          const far = Math.max(
            ...[r.left, r.right].flatMap((x) =>
              [r.top, r.bottom].map((y) => Math.hypot(x - cx, y - cy)),
            ),
          );
          if (far <= limit) continue;
          const ctm = path.getScreenCTM();
          const len = path.getTotalLength();
          if (!ctm || !(len > 0)) continue;
          let worst = 0;
          for (let k = 0; k < 16; k += 1) {
            const p = path.getPointAtLength((len * k) / 16).matrixTransform(ctm);
            worst = Math.max(worst, Math.hypot(p.x - cx, p.y - cy));
          }
          const where = path.closest('[data-layer]')?.getAttribute('data-layer');
          await expect(
            worst <= limit,
            `${tag}: ${where} inside the ring (${worst.toFixed(1)} of ${limit.toFixed(1)} px)`,
          ).toBe(true);
        }
        // A doll wears a hat or a head accessory, never both drawn through each other.
        const hat = fill.querySelector('[data-layer="hat"]');
        const headAcc = fill.querySelector('[data-layer="accessory-head"]');
        if (hat && headAcc) {
          const a = hat.getBoundingClientRect();
          const b = headAcc.getBoundingClientRect();
          const overlap =
            a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          await expect(overlap, `${tag}: head accessory overlaps the hat`).toBe(false);
        }
        // The eyes and the mouth are never covered by hair, a hat or a head accessory; each eye
        // sits inside its lens when glasses are worn.
        const lenses = [...fill.querySelectorAll('[data-part="lens"]')].map((l) =>
          l.getBoundingClientRect(),
        );
        for (const part of fill.querySelectorAll('[data-part="eye"],[data-part="mouth"]')) {
          const [x, y] = center(part.getBoundingClientRect());
          const top = document.elementFromPoint(x, y);
          await expect(
            top?.closest(COVERING) ?? null,
            `${tag}: ${part.getAttribute('data-part')} covered`,
          ).toBeNull();
          if (part.getAttribute('data-part') === 'eye' && spec.glasses) {
            const inLens = lenses.some(
              (r) => x > r.left && x < r.right && y > r.top && y < r.bottom,
            );
            await expect(inLens, `${tag}: eye inside its lens`).toBe(true);
          }
        }
      }
    },
  };
}

export const Sampled200Part1 = sampled(0);
export const Sampled200Part2 = sampled(1);
export const Sampled200Part3 = sampled(2);
export const Sampled200Part4 = sampled(3);

const ONE = { ...(SPECS[2] as (typeof SPECS)[number]), hat: null };

export const Expressions: StoryObj = {
  render: () => (
    <div style={{ display: 'flex', gap: 12, padding: 12, background: '#f3e6cc' }}>
      {(['happy', 'proud', 'curious', 'oops'] as Expression[]).map((e) => (
        <div key={e} style={{ width: 240, height: 240 }}>
          <AvatarArt
            avatar={ONE}
            framing="full"
            tier="lg"
            expression={e}
            ring={RINGS[1] as string}
            className="size-full"
          />
        </div>
      ))}
    </div>
  ),
};

export const Sizes: StoryObj = {
  render: () => (
    <div
      style={{
        display: 'flex',
        gap: 12,
        padding: 12,
        alignItems: 'flex-end',
        background: '#f3e6cc',
      }}
    >
      <div style={{ width: 168, height: 168 }}>
        <AvatarArt
          avatar={ONE}
          framing="full"
          tier="lg"
          motion
          ring={RINGS[0] as string}
          className="size-full"
        />
      </div>
      <div style={{ width: 64, height: 64 }}>
        <AvatarArt
          avatar={ONE}
          framing="bust"
          tier="md"
          ring={RINGS[0] as string}
          className="size-full"
        />
      </div>
      <div style={{ width: 28, height: 28 }}>
        <AvatarArt
          avatar={ONE}
          framing="bust"
          tier="sm"
          ring={RINGS[0] as string}
          className="size-full"
        />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    // Only the whole doll at its large size idles (blink, bob); the busts on the island are still.
    const svgs = canvasElement.querySelectorAll('svg[data-avatar]');
    await expect(svgs[0]?.querySelector('.ni-av-bob')).not.toBeNull();
    await expect(svgs[0]?.querySelector('[data-part="blink"]')).not.toBeNull();
    await expect(svgs[1]?.querySelector('.ni-av-bob')).toBeNull();
    // The small tier drops stitching and grain.
    await expect(svgs[2]?.querySelector('[data-part="stitch"]')).toBeNull();
  },
};

export const ReducedMotion: StoryObj = {
  render: () => (
    <div
      data-reduced-motion="true"
      style={{ width: 168, height: 168, padding: 12, background: '#f3e6cc' }}
    >
      <AvatarArt
        avatar={ONE}
        framing="full"
        tier="lg"
        motion
        ring={RINGS[0] as string}
        className="size-full"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const bob = canvasElement.querySelector('.ni-av-bob') as Element;
    await expect(getComputedStyle(bob).animationName).toBe('none');
    const lids = canvasElement.querySelector('.art-blink-lid') as Element;
    await expect(getComputedStyle(lids).opacity).toBe('0');
  },
};

const HAIR_BY_CLASS = ['short', 'long', 'afro', 'hijab'] as const;
const HATS = ['cap', 'beanie', 'sun-hat', 'hat-captain', 'hat-flower-crown', 'hat-festival'];

/**
 * The bust makes room for a wide hat (19a follow-up): every hat on every hair class shows whole at
 * 64 px and at 28 px, points along its outline inside the bust's ring. And a bow draws when no hat
 * is worn (the bow is hidden only under a hat).
 */
export const BustHats: StoryObj = {
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: 12, background: '#f3e6cc' }}>
      {HATS.flatMap((hat) =>
        HAIR_BY_CLASS.flatMap((hairStyle) =>
          [64, 28].map((px) => (
            <div key={`${hat}-${hairStyle}-${px}`} style={{ width: px, height: px }} data-cell="">
              <AvatarArt
                avatar={{ ...ONE, hat, hairStyle, accessory: null }}
                framing="bust"
                tier={px >= 48 ? 'md' : 'sm'}
                ring={RINGS[1] as string}
                className="size-full"
              />
            </div>
          )),
        ),
      )}
      <div style={{ width: 64, height: 64 }} data-bow="">
        <AvatarArt
          avatar={{ ...ONE, hat: null, accessory: 'bow' }}
          framing="bust"
          tier="md"
          ring={RINGS[2] as string}
          className="size-full"
        />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>('[data-cell]');
    await expect(cells.length).toBe(HATS.length * HAIR_BY_CLASS.length * 2);
    for (const cell of cells) {
      const svg = cell.querySelector('svg') as SVGSVGElement;
      const box = svg.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      // The bust's clip is r 80 of 200; the hat's edge pass may reach one stroke past its fill.
      const limit = box.width * 0.4 + 1;
      const fill = svg.querySelector('[data-pass="fill"]') as Element;
      const hat = fill.querySelector('[data-layer="hat"]');
      await expect(hat, 'a hat is drawn').not.toBeNull();
      for (const path of hat?.querySelectorAll<SVGPathElement>('path') ?? []) {
        const ctm = path.getScreenCTM();
        const len = path.getTotalLength();
        if (!ctm || !(len > 0)) continue;
        for (let k = 0; k < 24; k += 1) {
          const p = path.getPointAtLength((len * k) / 24).matrixTransform(ctm);
          const d = Math.hypot(p.x - cx, p.y - cy);
          await expect(
            d <= limit,
            `${hat?.getAttribute('data-option')} at ${box.width}px: ${d.toFixed(1)} of ${limit.toFixed(1)}`,
          ).toBe(true);
        }
      }
    }
    const bow = canvasElement.querySelector('[data-bow] [data-pass="fill"]');
    await expect(bow?.querySelector('[data-layer="accessory-head"] path')).not.toBeNull();
  },
};

const HAT_ONLY: ReadonlySet<DollPart> = new Set(['hat']);

/**
 * No hat is a flat bar: on every hair class a hat stands at least 0.36 as high as it is wide (its
 * brim included), shows whole on the full doll even as it bobs, lets no hair show beside it above
 * its rim, and shows whole in its creator tile.
 */
export const HatShapes: StoryObj = {
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: 12, background: '#f3e6cc' }}>
      {HATS.flatMap((hat) =>
        HAIR_BY_CLASS.map((hairStyle) => {
          const avatar = { ...ONE, hat, hairStyle, accessory: null };
          const look = resolveAvatar(avatar);
          return (
            <div key={`${hat}-${hairStyle}`} style={{ display: 'flex' }} data-hat={hat}>
              <div style={{ width: 160, height: 160 }} data-doll="">
                <AvatarArt
                  avatar={avatar}
                  framing="full"
                  tier="lg"
                  ring={RINGS[0] as string}
                  className="size-full"
                />
              </div>
              <svg
                viewBox={viewBoxOf('hat', look)}
                style={{ width: 96, height: 96 }}
                aria-hidden="true"
                data-tile=""
              >
                <DollArt look={look} tier="md" parts={HAT_ONLY} />
              </svg>
            </div>
          );
        }),
      )}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const cells = canvasElement.querySelectorAll<HTMLElement>('[data-hat]');
    await expect(cells.length).toBe(HATS.length * HAIR_BY_CLASS.length);
    for (const cell of cells) {
      const tag = cell.dataset.hat;
      const doll = cell.querySelector('[data-doll] svg') as SVGSVGElement;
      const worn = doll.querySelector('[data-pass="fill"] [data-layer="hat"]') as SVGGElement;
      const size = worn.getBBox();
      await expect(size.height / size.width, `${tag}: height to width`).toBeGreaterThan(0.36);
      // The whole hat is on the cream inside the ring (r 84 of 200), with 3 to spare for the idle bob
      // (3 doll units up) and the felt edge.
      const box = doll.getBoundingClientRect();
      const [cx, cy] = center(box);
      for (const path of worn.querySelectorAll<SVGPathElement>('path')) {
        const ctm = path.getScreenCTM();
        const len = path.getTotalLength();
        if (!ctm || !(len > 0)) continue;
        for (let k = 0; k < 24; k += 1) {
          const p = path.getPointAtLength((len * k) / 24).matrixTransform(ctm);
          const d = Math.hypot(p.x - cx, p.y - cy) / box.width;
          await expect(d, `${tag}: inside the ring`).toBeLessThanOrEqual(0.405);
        }
      }
      if (hatCovers(tag ?? null)) {
        const y = rimOf(tag ?? null);
        for (const pass of ['edge', 'fill']) {
          const shown = doll.querySelector(`[data-pass="${pass}"] clipPath path`) as SVGPathElement;
          for (const side of [-1, 1]) {
            const x = 100 + side * (BRIM_HALF.tall + 4);
            await expect(
              shown.isPointInFill(new DOMPoint(x, y - 0.5)),
              `${tag}: hair beside the hat (${pass})`,
            ).toBe(false);
            await expect(
              shown.isPointInFill(new DOMPoint(x, y + 12)),
              `${tag}: hair under the hat (${pass})`,
            ).toBe(true);
          }
        }
      }
      const tile = (cell.querySelector('[data-tile]') as SVGSVGElement).getBoundingClientRect();
      const hat = cell
        .querySelector('[data-tile] [data-pass="fill"] [data-layer="hat"]')
        ?.getBoundingClientRect() as DOMRect;
      await expect(
        hat.left >= tile.left &&
          hat.right <= tile.right &&
          hat.top >= tile.top &&
          hat.bottom <= tile.bottom,
        `${tag}: whole in its tile`,
      ).toBe(true);
    }
  },
};

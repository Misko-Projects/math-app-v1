import type { ReactNode } from 'react';
import { capsule, circle, Fill, P, roundRect, Stitch } from './kit';
import { CLOTH, lightOf, type SkinFelt, shadeOf, threadOn } from './palette';

/*
 * The body and clothes (05 §9): one young child's felt-doll body for every child (a short body,
 * mitten hands, simple feet). No option changes the body. Clothes are felt pieces cut to it, each
 * with a stitched hem; every top, bottom and pair of shoes is open to every child.
 */

/** Shoulder pivots (an arm turns about its shoulder for a wave or a cheer). */
export const SHOULDER = { l: { x: 72, y: 143 }, r: { x: 128, y: 143 } } as const;
export const TORSO =
  'M66,148C66,139 74,135 84,135L116,135C126,135 134,139 134,148L138,195C138,199 135,201 131,201L69,201C65,201 62,199 62,195Z';
const LEG_X = [88, 112] as const;

export function cloth(id: string): string {
  return CLOTH[id] ?? (CLOTH.sea as string);
}

// ---------------------------------------------------------------- legs and shoes

export function Legs({ skin }: { skin: SkinFelt }) {
  return (
    <g data-layer="legs">
      {LEG_X.map((x) => (
        <P key={x} d={capsule(x, 196, x, 234, 9.6)} fill={skin.fill} />
      ))}
    </g>
  );
}

export function Shoes({ id, color }: { id: string; color: string }) {
  const c = cloth(color);
  return (
    <g data-layer="shoes" data-option={id}>
      {LEG_X.map((x, i) => {
        const s = i === 0 ? -1 : 1;
        const x0 = x - 13 + s * 4;
        return (
          <g key={x}>
            <P d={roundRect(x0, 229, 26, 20, 9.5)} fill={c} />
            <Fill>
              <path d={roundRect(x0 + 0.5, 244.5, 25, 4.5, 2.2)} fill={shadeOf(c)} />
              <path d={circle(x + s * 7, 237, 2.6)} fill={lightOf(c)} />
            </Fill>
            <Stitch d={`M${x - 5},233L${x + 3},235.5M${x - 5},238L${x + 3},240.5`} color={threadOn(c)} />
          </g>
        );
      })}
    </g>
  );
}

// ---------------------------------------------------------------- bottoms

const SHORTS =
  'M64,186L136,186L139.5,214C139.6,216.5 138,218 135.5,218L104,218L100,207L96,218L64.5,218C62,218 60.4,216.5 60.5,214Z';

export function Bottom({ id, color }: { id: string; color: string }) {
  const c = cloth(color);
  return (
    <g data-layer="bottom" data-option={id}>
      <P d={SHORTS} fill={c} grain />
      <Stitch d="M63,213.5L96.5,213.5M103.5,213.5L137,213.5" color={threadOn(c)} />
      <Stitch d="M100,190L100,204" color={threadOn(c)} />
    </g>
  );
}

// ---------------------------------------------------------------- tops

export function Top({ id, color }: { id: string; color: string }) {
  const c = cloth(color);
  return (
    <g data-layer="top" data-option={id}>
      <P d={TORSO} fill={c} grain />
      <Stitch d="M69.5,152L66.5,191M130.5,152L133.5,191M66,195.5L134,195.5" color={threadOn(c)} />
    </g>
  );
}

/** The sleeve length of a top: short (to the elbow's top) or long (to the wrist). */
function sleeveOf(top: string): 'short' | 'long' {
  return top === 'tee' || top === 'polo' || top === 'jersey' || top === 'dress' ? 'short' : 'long';
}

function Arm({
  side,
  skin,
  top,
  color,
  children,
}: {
  side: 'l' | 'r';
  skin: SkinFelt;
  top: string;
  color: string;
  children?: ReactNode;
}) {
  const { x, y } = SHOULDER[side];
  const s = side === 'l' ? -1 : 1;
  const c = cloth(color);
  const long = sleeveOf(top) === 'long';
  // The arm hangs a little away from the body; the hand is a felt mitten with a thumb.
  const hx = s * 13;
  const hy = 47;
  return (
    <g transform={`translate(${x} ${y})`} data-part={`arm-${side}`}>
      <g className={`ni-av-arm-${side}`}>
        <P d={capsule(0, 0, hx * 0.92, hy * 0.92, 8)} fill={skin.fill} />
        <P d={circle(hx, hy, 9.6)} fill={skin.fill} />
        <P d={circle(hx - s * 7, hy - 6, 4.4)} fill={skin.fill} />
        <P
          d={long ? capsule(0, 0, hx * 0.78, hy * 0.78, 9.6) : capsule(0, 0, hx * 0.3, hy * 0.3, 10.4)}
          fill={c}
          grain
        />
        <Stitch
          d={
            long
              ? `M${hx * 0.78 - 8.6},${hy * 0.78 + 1.6}L${hx * 0.78 + 8.6},${hy * 0.78 - 1.6}`
              : `M${hx * 0.3 - 9.4},${hy * 0.3 + 2}L${hx * 0.3 + 9.4},${hy * 0.3 - 2}`
          }
          color={threadOn(c)}
        />
        {children}
      </g>
    </g>
  );
}

export function Arms({ skin, top, color }: { skin: SkinFelt; top: string; color: string }) {
  return (
    <g data-layer="arms">
      <Arm side="l" skin={skin} top={top} color={color} />
      <Arm side="r" skin={skin} top={top} color={color} />
    </g>
  );
}

/** The neck, and the top's neckline sewn round it. */
export function Neck({ skin, top, color }: { skin: SkinFelt; top: string; color: string }) {
  const c = cloth(color);
  return (
    <g data-layer="neck" data-option={top}>
      <P d="M91,118L109,118L109,138C109,143 91,143 91,138Z" fill={skin.fill} />
      <Fill>
        <path d="M89,136C92,146 108,146 111,136L114,136C111,150 89,150 86,136Z" fill={shadeOf(c)} />
      </Fill>
      <Stitch d="M85,137C88,152 112,152 115,137" color={threadOn(c)} />
    </g>
  );
}

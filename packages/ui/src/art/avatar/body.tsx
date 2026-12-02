import { circle, ellipse, Fill, P, Stitch } from './kit';
import { CLOTH, lightOf, type SkinFelt, shadeOf, threadOn } from './palette';

/*
 * The body and clothes (05 §9): one stuffed felt doll for every child, sewn like the bunny guide: a
 * short round body, arms and legs as stuffed pieces that overlap it, mitten hands, simple round
 * feet. No option changes the body. Clothes are felt pieces cut to it, each with a stitched hem;
 * every top, bottom and pair of shoes is open to every child.
 */

/** Shoulder pivots (an arm turns about its shoulder for a wave or a cheer). */
export const SHOULDER = { l: { x: 70, y: 144 }, r: { x: 130, y: 144 } } as const;
export const TORSO =
  'M64,154C64,139 78,133 100,133C122,133 136,139 136,154L139,190C140,200 128,205 100,205C72,205 60,200 61,190Z';
const LEG_X = [88, 112] as const;

export function cloth(id: string): string {
  return CLOTH[id] ?? (CLOTH.sea as string);
}

// ---------------------------------------------------------------- legs and shoes

export function Legs({ skin }: { skin: SkinFelt }) {
  return (
    <g data-layer="legs">
      {LEG_X.map((x) => (
        <P key={x} d={ellipse(x, 214, 10.5, 18)} fill={skin.fill} puff />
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
        const cx = x + s * 3;
        return (
          <g key={x}>
            <P d={ellipse(cx, 233, 13.5, 9)} fill={c} puff lift />
            <Fill>
              <path
                d={`M${cx - 12.5},236Q${cx},243.5 ${cx + 12.5},236Q${cx + 12},241.5 ${cx},242Q${cx - 12},241.5 ${cx - 12.5},236Z`}
                fill={shadeOf(c)}
              />
            </Fill>
            <Stitch d={`M${cx - 5},228.5L${cx + 3},230.5M${cx - 5},232.5L${cx + 3},234.5`} color={threadOn(c)} />
          </g>
        );
      })}
    </g>
  );
}

// ---------------------------------------------------------------- bottoms

const SHORTS =
  'M63,184L137,184L139.5,212C139.8,215 138,217 135,217L105,217L100,205L95,217L65,217C62,217 60.2,215 60.5,212Z';

export function Bottom({ id, color }: { id: string; color: string }) {
  const c = cloth(color);
  return (
    <g data-layer="bottom" data-option={id}>
      <P d={SHORTS} fill={c} grain puff />
      <Stitch d="M63,212.5L96,212.5M104,212.5L137,212.5" color={threadOn(c)} />
    </g>
  );
}

// ---------------------------------------------------------------- tops

export function Top({ id, color }: { id: string; color: string }) {
  const c = cloth(color);
  return (
    <g data-layer="top" data-option={id}>
      <P d={TORSO} fill={c} grain puff lift />
      <Stitch d="M66,196Q100,203 134,196" color={threadOn(c)} />
    </g>
  );
}

/** The sleeve length of a top: short (a cap over the shoulder) or long (to the wrist). */
function sleeveOf(top: string): 'short' | 'long' {
  return top === 'tee' || top === 'polo' || top === 'jersey' || top === 'dress' ? 'short' : 'long';
}

function Arm({ side, skin, top, color }: { side: 'l' | 'r'; skin: SkinFelt; top: string; color: string }) {
  const { x, y } = SHOULDER[side];
  const s = side === 'l' ? -1 : 1;
  const c = cloth(color);
  const long = sleeveOf(top) === 'long';
  // A stuffed arm hanging a little away from the body, a felt mitten with a thumb at its end.
  const arm = `translate(${s * 7} 21) rotate(${-s * 20})`;
  return (
    <g transform={`translate(${x} ${y})`} data-part={`arm-${side}`}>
      <g className={`ni-av-arm-${side}`}>
        <P d={ellipse(0, 0, 9.5, 23)} transform={arm} fill={long ? c : skin.fill} puff lift grain={long} />
        <P d={circle(s * 15, 42, 8.4)} fill={skin.fill} puff lift />
        <P d={ellipse(s * 9.5, 37.5, 3.6, 4.6)} fill={skin.fill} puff />
        {long ? (
          <Stitch d={`M${s * 7},36.5L${s * 20},31.5`} color={threadOn(c)} />
        ) : (
          <>
            <P d={ellipse(s * 3, 9, 11.5, 12)} fill={c} puff lift grain />
            <Stitch d={`M${s * -4},17Q${s * 4},22.5 ${s * 13},16`} color={threadOn(c)} />
          </>
        )}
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
      <P d="M92,122L108,122L108,138C108,142 92,142 92,138Z" fill={skin.fill} />
      <Fill>
        <path d="M88,135C91,144 109,144 112,135L115,136C112,149 88,149 85,136Z" fill={lightOf(c)} />
      </Fill>
    </g>
  );
}

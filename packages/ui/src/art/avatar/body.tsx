import { useId } from 'react';
import { capsule, circle, ellipse, Fill, P, Stitch } from './kit';
import { CLOTH, CREAM, lightOf, type SkinFelt, shadeOf, threadOn } from './palette';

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

function Shoe({
  id,
  c,
  x,
  s,
  skin,
}: {
  id: string;
  c: string;
  x: number;
  s: 1 | -1;
  skin: SkinFelt;
}) {
  const cx = x + s * 3;
  const sole = (
    <Fill>
      <path
        d={`M${cx - 12.5},236Q${cx},243.5 ${cx + 12.5},236Q${cx + 12},241.5 ${cx},242Q${cx - 12},241.5 ${cx - 12.5},236Z`}
        fill={shadeOf(c)}
      />
    </Fill>
  );
  if (id === 'sandals') {
    return (
      <g>
        <P d={ellipse(cx, 232, 12, 8)} fill={skin.fill} puff />
        <P
          d={`M${cx - 13},236Q${cx},244 ${cx + 13},236L${cx + 13},239Q${cx},247 ${cx - 13},239Z`}
          fill={c}
        />
        <P
          d={`M${cx - 9},229Q${cx},224 ${cx + 9},229L${cx + 9},233Q${cx},228 ${cx - 9},233Z`}
          fill={c}
        />
      </g>
    );
  }
  if (id === 'boots' || id === 'rain-boots') {
    const rain = id === 'rain-boots';
    return (
      <g>
        <P
          d={`M${x - 10},${rain ? 206 : 214}L${x + 10},${rain ? 206 : 214}L${x + 10},228L${x - 10},228Z`}
          fill={c}
          puff
        />
        <P d={ellipse(cx, 233, 13.5, 9)} fill={c} puff lift />
        {sole}
        {rain ? (
          <P d={`M${x - 11},204L${x + 11},204L${x + 11},210L${x - 11},210Z`} fill={lightOf(c)} />
        ) : (
          <Stitch d={`M${x - 8},218L${x + 8},218`} color={threadOn(c)} />
        )}
      </g>
    );
  }
  return (
    <g>
      <P d={ellipse(cx, 233, 13.5, 9)} fill={c} puff lift />
      {sole}
      {id === 'sneakers' ? (
        <Stitch
          d={`M${cx - 5},228.5L${cx + 3},230.5M${cx - 5},232.5L${cx + 3},234.5`}
          color={threadOn(c)}
        />
      ) : id === 'strap-shoes' ? (
        <>
          <P
            d={`M${cx - 9},227L${cx + 9},227L${cx + 9},230.5L${cx - 9},230.5Z`}
            fill={shadeOf(c)}
          />
          <P d={circle(cx + s * 6, 229, 2)} fill={CREAM} />
        </>
      ) : (
        <Stitch d={`M${cx - 9},229Q${cx},225 ${cx + 9},229`} color={threadOn(c)} />
      )}
    </g>
  );
}

export function Shoes({ id, color, skin }: { id: string; color: string; skin: SkinFelt }) {
  const c = cloth(color);
  return (
    <g data-layer="shoes" data-option={id}>
      {LEG_X.map((x, i) => (
        <Shoe key={x} id={id} c={c} x={x} s={i === 0 ? -1 : 1} skin={skin} />
      ))}
    </g>
  );
}

// ---------------------------------------------------------------- bottoms

const SHORTS =
  'M63,184L137,184L139.5,212C139.8,215 138,217 135,217L105,217L100,205L95,217L65,217C62,217 60.2,215 60.5,212Z';
const TROUSERS =
  'M63,184L137,184L136,226C136,229 134,230 131,230L106,230L100,206L94,230L69,230C66,230 64,229 64,226Z';
const LEGGINGS =
  'M65,184L135,184L131,226C131,229 129,230 126,230L106,230L100,206L94,230L74,230C71,230 69,229 69,226Z';
const SKIRT = 'M64,184L136,184L146,218C146,221 144,222 141,222L59,222C56,222 54,221 54,218Z';
const LONG_SKIRT = 'M64,184L136,184L148,226C148,229 146,230 143,230L57,230C54,230 52,229 52,226Z';

export function Bottom({ id, color }: { id: string; color: string }) {
  const c = cloth(color);
  const t = threadOn(c);
  let art: React.ReactNode;
  switch (id) {
    case 'trousers':
    case 'overalls':
      art = (
        <>
          <P d={TROUSERS} fill={c} grain puff />
          <Stitch d="M67,225L95,225M105,225L133,225" color={t} />
        </>
      );
      break;
    case 'joggers':
      art = (
        <>
          <P d={TROUSERS} fill={c} grain puff />
          <P d="M66,222L95,222L94,230L69,230C66,230 66,228 66,226Z" fill={shadeOf(c)} />
          <P d="M105,222L134,222L134,226C134,228 134,230 131,230L106,230Z" fill={shadeOf(c)} />
          <Stitch d="M66,190L134,190" color={t} />
        </>
      );
      break;
    case 'leggings':
      art = <P d={LEGGINGS} fill={c} grain puff />;
      break;
    case 'skirt':
      art = (
        <>
          <P d={SKIRT} fill={c} grain puff />
          <Stitch d="M58,217L142,217" color={t} />
          <Fill min="md">
            <path d="M84,188L80,220M116,188L120,220" stroke={shadeOf(c)} strokeWidth={1.8} />
          </Fill>
        </>
      );
      break;
    case 'long-skirt':
      art = (
        <>
          <P d={LONG_SKIRT} fill={c} grain puff />
          <Stitch d="M56,225L144,225" color={t} />
          <Fill min="md">
            <path
              d="M82,188L76,228M100,188L100,228M118,188L124,228"
              stroke={shadeOf(c)}
              strokeWidth={1.8}
            />
          </Fill>
        </>
      );
      break;
    case 'cargo':
      art = (
        <>
          <P d={SHORTS} fill={c} grain puff />
          <P d="M64,196L78,196L78,208L64,208Z" fill={shadeOf(c)} />
          <P d="M122,196L136,196L136,208L122,208Z" fill={shadeOf(c)} />
          <Stitch d="M63,212.5L96,212.5M104,212.5L137,212.5" color={t} />
        </>
      );
      break;
    default:
      art = (
        <>
          <P d={SHORTS} fill={c} grain puff />
          <Stitch d="M63,212.5L96,212.5M104,212.5L137,212.5" color={t} />
        </>
      );
  }
  return (
    <g data-layer="bottom" data-option={id}>
      {art}
    </g>
  );
}

/** What a bottom wears over the top: the overalls' bib and straps. */
export function BottomOver({ id, color }: { id: string; color: string }) {
  if (id !== 'overalls') return null;
  const c = cloth(color);
  return (
    <g data-layer="bottom-over" data-option={id}>
      <P d="M78,160L122,160L124,190L76,190Z" fill={c} grain puff lift />
      <P d={capsule(80, 160, 76, 138, 3.4)} fill={c} />
      <P d={capsule(120, 160, 124, 138, 3.4)} fill={c} />
      <P d="M90,168L110,168L109,180L91,180Z" fill={shadeOf(c)} />
      <P d={circle(82, 163, 2.6)} fill="#e8b23a" />
      <P d={circle(118, 163, 2.6)} fill="#e8b23a" />
      <Stitch d="M80,163L80,187M120,163L120,187" color={threadOn(c)} />
    </g>
  );
}

// ---------------------------------------------------------------- tops

const DRESS =
  'M64,154C64,139 78,133 100,133C122,133 136,139 136,154L148,216C148,221 144,224 138,224L62,224C56,224 52,221 52,216Z';
const LONG_TOP =
  'M64,154C64,139 78,133 100,133C122,133 136,139 136,154L140,206C140,212 130,215 100,215C70,215 60,212 60,206Z';

/** Tops that cover the bottom's waist (drawn longer). */
function topShape(id: string): string {
  if (id === 'dress') return DRESS;
  if (id === 'tunic' || id === 'raincoat') return LONG_TOP;
  return TORSO;
}

export function Top({ id, color }: { id: string; color: string }) {
  const c = cloth(color);
  const t = threadOn(c);
  const d = topShape(id);
  const clip = `t${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const hemY = id === 'dress' ? 218 : d === LONG_TOP ? 209 : 196;
  return (
    <g data-layer="top" data-option={id}>
      <P d={d} fill={c} grain puff lift />
      <Fill min="md">
        <defs>
          <clipPath id={clip}>
            <path d={d} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clip})`}>
          {id === 'stripes' ? (
            <path
              d="M50,160L150,160M50,174L150,174M50,188L150,188"
              stroke={CREAM}
              strokeWidth={6}
            />
          ) : null}
          {id === 'jersey' ? (
            <path d="M50,168L150,168" stroke={lightOf(c)} strokeWidth={7} />
          ) : null}
          {id === 'top-festival' ? (
            <path
              d="M60,150L70,162L80,150L90,162L100,150L110,162L120,150L130,162L140,150"
              fill="none"
              stroke="#e8b23a"
              strokeWidth={4}
              strokeLinejoin="round"
            />
          ) : null}
          {id === 'sweater' ? (
            <path d="M50,197L150,197" stroke={shadeOf(c)} strokeWidth={9} />
          ) : null}
        </g>
      </Fill>
      {id === 'hoodie' ? (
        <>
          <P d="M78,178L122,178L120,194L80,194Z" fill={shadeOf(c)} />
          <Stitch d="M94,140L92,160M106,140L108,160" color={t} />
        </>
      ) : null}
      {id === 'button-up' || id === 'raincoat' ? (
        <>
          <Stitch d={`M100,146L100,${hemY - 2}`} color={t} />
          {[156, 170, 184].map((y) => (
            <P key={y} d={circle(104, y, 2.4)} fill={id === 'raincoat' ? '#e8b23a' : CREAM} />
          ))}
        </>
      ) : null}
      {id === 'polo' ? (
        <>
          <P d={circle(100, 150, 2)} fill={CREAM} />
          <P d={circle(100, 157, 2)} fill={CREAM} />
        </>
      ) : null}
      {id === 'tunic' ? <Stitch d="M100,140L100,160" color={t} /> : null}
      {id === 'top-festival' ? (
        <P
          d="M100,170L102.6,175.4L108.5,176L104,180L105.3,186L100,183L94.7,186L96,180L91.5,176L97.4,175.4Z"
          fill="#e8b23a"
        />
      ) : null}
      <Stitch
        d={`M${id === 'dress' ? 56 : 66},${hemY}Q100,${hemY + 7} ${id === 'dress' ? 144 : 134},${hemY}`}
        color={t}
      />
    </g>
  );
}

/** The sleeve length of a top: short (a cap over the shoulder) or long (to the wrist). */
function sleeveOf(top: string): 'short' | 'long' {
  return top === 'tee' ||
    top === 'polo' ||
    top === 'jersey' ||
    top === 'dress' ||
    top === 'stripes' ||
    top === 'top-festival'
    ? 'short'
    : 'long';
}

function Arm({
  side,
  skin,
  top,
  color,
}: {
  side: 'l' | 'r';
  skin: SkinFelt;
  top: string;
  color: string;
}) {
  const { x, y } = SHOULDER[side];
  const s = side === 'l' ? -1 : 1;
  const c = cloth(color);
  const long = sleeveOf(top) === 'long';
  // A stuffed arm hanging a little away from the body, a felt mitten with a thumb at its end.
  const arm = `translate(${s * 7} 21) rotate(${-s * 20})`;
  return (
    <g transform={`translate(${x} ${y})`} data-part={`arm-${side}`}>
      <g className={`ni-av-arm-${side}`}>
        <P
          d={ellipse(0, 0, 9.5, 23)}
          transform={arm}
          fill={long ? c : skin.fill}
          puff
          lift
          grain={long}
        />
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

/** The neck, and the top's neckline or collar sewn round it. */
export function Neck({ skin, top, color }: { skin: SkinFelt; top: string; color: string }) {
  const c = cloth(color);
  const collar = top === 'polo' || top === 'button-up';
  return (
    <g data-layer="neck" data-option={top}>
      {top === 'hoodie' || top === 'raincoat' ? (
        <P d="M76,140C76,128 124,128 124,140C118,146 82,146 76,140Z" fill={shadeOf(c)} puff />
      ) : null}
      <P d="M92,122L108,122L108,138C108,142 92,142 92,138Z" fill={skin.fill} />
      {collar ? (
        <>
          <P d="M100,141L84,134L86,146Z" fill={lightOf(c)} puff />
          <P d="M100,141L116,134L114,146Z" fill={lightOf(c)} puff />
        </>
      ) : top === 'jersey' || top === 'tunic' ? (
        <Fill>
          <path d="M88,135L100,149L112,135L115,136L100,154L85,136Z" fill={lightOf(c)} />
        </Fill>
      ) : (
        <Fill>
          <path
            d="M88,135C91,144 109,144 112,135L115,136C112,149 88,149 85,136Z"
            fill={lightOf(c)}
          />
        </Fill>
      )}
    </g>
  );
}

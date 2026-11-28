import { Grain, Stitch } from './felt';
import { paint } from './paint';

/*
 * The one felt palm of the island (slice 7): the decor palm, the Welcome island's palms and the
 * palm on a building (slice 5's Palm) are this drawing. A wood-felt trunk, five fronds in a clear
 * leaf green lighter than the grass, each with a thin darker same-hue edge (leaf-deep) so the crown
 * separates from grass and sand alike, and two coconuts. The edge is screen px (`--felt-u`).
 * `seams` adds the appliqué tier's stitches (a vein on the two big fronds, one down the trunk).
 */

const f = (n: number) => Number(n.toFixed(2));

/** The frond outlines around the crown point (tx, ty), at scale k (1 = slice 5's building palm). */
export function palmFronds(tx: number, ty: number, k: number): string[] {
  const p = (dx: number, dy: number) => `${f(tx + dx * k)} ${f(ty + dy * k)}`;
  return [
    `M${p(0, 0)}Q${p(-6, -18)} ${p(-20, -22)}Q${p(-8, -12)} ${p(0, 0)}Z`,
    `M${p(0, 0)}Q${p(8, -18)} ${p(22, -20)}Q${p(8, -10)} ${p(0, 0)}Z`,
    `M${p(0, 0)}Q${p(-4, 4)} ${p(-18, 16)}Q${p(-6, 2)} ${p(0, 0)}Z`,
    `M${p(0, 0)}Q${p(-16, -12)} ${p(-30, 4)}Q${p(-16, -4)} ${p(0, 0)}Z`,
    `M${p(0, 0)}Q${p(16, -14)} ${p(30, 2)}Q${p(15, -4)} ${p(0, 0)}Z`,
  ];
}

/** A palm whose trunk stands on (x, y), `h` tall (scene units). */
export function FeltPalm({
  x,
  y,
  h,
  crown,
  seams,
  grain,
}: {
  x: number;
  y: number;
  h: number;
  /** The crown's scale (1 = slice 5's building palm); default: in step with the height. */
  crown?: number;
  /** The class of the seams' group (for example the decor's standalone-only class); none: no seams. */
  seams?: string;
  /** The grain pattern id laid on the crown in the seams' group (the appliqué tier). */
  grain?: string;
}) {
  const k = crown ?? h / 56;
  const tx = x + 8 * k;
  const ty = y - h;
  const w = 4 * k;
  const trunk = `M${f(x - w)} ${y}Q${f(x - w / 2)} ${f(y - h * 0.6)} ${f(tx - 3 * k)} ${f(ty + 2 * k)}H${f(tx + 3 * k)}Q${f(x + w * 1.25)} ${f(y - h * 0.6)} ${f(x + w)} ${y}Z`;
  const fronds = palmFronds(tx, ty, k);
  const edge = {
    stroke: paint('leaf-deep'),
    strokeLinejoin: 'round' as const,
    className: 'ni-palm-edge',
  };
  return (
    <g data-part="felt-palm">
      <path d={trunk} fill={paint('wood')} />
      {seams ? (
        <g className={seams}>
          <Stitch
            d={`M${f(x)} ${f(y - 4 * k)}Q${f(x + w * 0.2)} ${f(y - h * 0.6)} ${f(tx)} ${f(ty + 6 * k)}`}
            color={paint('wood-deep')}
          />
        </g>
      ) : null}
      {fronds.map((d) => (
        <path key={d} d={d} fill={paint('leaf-light')} {...edge} />
      ))}
      {seams ? (
        <g className={seams}>
          {grain ? <Grain d={fronds.join('')} id={grain} /> : null}
          <Stitch
            d={`M${f(tx - 4 * k)} ${f(ty - 3 * k)}Q${f(tx - 15 * k)} ${f(ty - 8 * k)} ${f(tx - 24 * k)} ${f(ty + 1 * k)}`}
            color={paint('leaf-deep')}
          />
          <Stitch
            d={`M${f(tx + 4 * k)} ${f(ty - 3 * k)}Q${f(tx + 15 * k)} ${f(ty - 9 * k)} ${f(tx + 24 * k)} ${f(ty)}`}
            color={paint('leaf-deep')}
          />
        </g>
      ) : null}
      <circle cx={f(tx - 3 * k)} cy={f(ty + 4 * k)} r={f(3.5 * k)} fill={paint('wood-deep')} />
      <circle cx={f(tx + 3 * k)} cy={f(ty + 5 * k)} r={f(3.5 * k)} fill={paint('wood-deep')} />
    </g>
  );
}

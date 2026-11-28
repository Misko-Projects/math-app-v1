import { paint } from '../core/paint';
import { FeltPiece, filled, Seam } from './felt';
import { type DecorDef, decor, Line, Loop, MIN_LINE, scallopFan } from './kit';

/*
 * Beach finds (05 §7 surprise gifts and "The guide found something!"), in felt (slice 7): castle,
 * sign and kite; the umbrella and the tide pool are in handmade.tsx. Big felt pieces, the biggest
 * with grain and a seam in the tray, no outlines, gloss, ground shadow or hairlines.
 */

const f = (n: number) => Number(n.toFixed(2));

function battlement(x0: number, x1: number, top: number, bottom: number, n: number) {
  const step = (x1 - x0) / (2 * n - 1);
  let d = `M${x0} ${bottom}V${top}`;
  for (let i = 0; i < 2 * n - 1; i++) {
    const x = f(x0 + (i + 1) * step);
    d += i % 2 === 0 ? `H${x}` : `V${top}H${x}`;
    if (i % 2 === 0 && i < 2 * n - 2) d += `V${top + 5}`;
  }
  return `${d}V${bottom}Z`;
}

const sandcastle = decor(
  [1, 1],
  -112,
  -16,
  'beach',
  () => (
    <g>
      {[-38, 18].map((x) => (
        <g key={x}>
          <path d={battlement(x, x + 20, -70, -24, 3)} {...filled('wood')} />
          <path d={`M${x + 7} -44v-7a3 3 0 0 1 6 0v7z`} fill={paint('wood-deep')} />
        </g>
      ))}
      <FeltPiece
        d={battlement(-27, 27, -54, -26, 5)}
        fill="wood"
        seam="M-22 -44h44"
        thread="wood-deep"
      />
      <path d={battlement(-12, 12, -84, -24, 3)} {...filled('wood')} />
      <path d="M-6.5 -24v-11a6.5 6.5 0 0 1 13 0v11z" fill={paint('wood-deep')} />
      <circle cx={0} cy={-62} r={3.5} fill={paint('wood-deep')} />
      <path d={scallopFan(-22, -33, 7, 5).d} {...filled('coral')} />
      <path
        d="M0 -84v-22"
        stroke={paint('wood-deep')}
        strokeWidth={MIN_LINE}
        strokeLinecap="round"
      />
      <g transform="translate(1 -106)">
        <Loop kind="flutter" origin="0% 50%">
          <path d="M0 0l20 6l-20 6z" {...filled('coral')} />
        </Loop>
      </g>
    </g>
  ),
  true,
);

function starPath(x: number, y: number, r: number, rot: number) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + rot + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * 0.5;
    return `${f(x + Math.cos(a) * rr)} ${f(y + Math.sin(a) * rr * 0.78)}`;
  });
  return `M${pts.join('L')}Z`;
}

const driftwoodSign = decor([1, 1], -102, -16, 'beach', () => {
  const shell = scallopFan(-4, -62, 8, 5);
  return (
    <g>
      <path d="M-4.5 -24c-1-20 2-50 0-74h9c-1 20 2 52 1 74z" {...filled('wood-deep')} />
      <FeltPiece
        d="M-30 -86h46l10 10l-10 10h-46c-3 0-5-2-5-5v-10c0-3 2-5 5-5z"
        fill="wood"
        seam="M-28 -81h42l5 5l-5 5h-42"
        thread="wood-deep"
      />
      <Line d="M2 -82l7 6l-7 6M10 -82l7 6l-7 6" color="wood-deep" />
      <path d="M26 -58h-44l-10-9l10-9h44c3 0 5 2 5 5v8c0 3-2 5-5 5z" {...filled('sun')} />
      <path d={shell.d} {...filled('paper')} />
      <path d={starPath(14, -30, 8, -8)} {...filled('coral')} />
    </g>
  );
});

const KITE = 'M22 -150L41 -126L22 -102L4 -126Z';

const kiteStand = decor(
  [1, 1],
  -158,
  -16,
  'beach',
  () => (
    <g>
      <Loop kind="sway" origin="0% 100%">
        <Line d="M-26 -52C-10 -64 6 -80 22 -102" color="wood-deep" />
        <g className="ni-decor-fine">
          <Line d="M22 -102c-2 8 10 10 6 18s8 10 6 18" color="wood-deep" />
          {[
            [27, -90],
            [32, -74],
          ].map(([x, y], i) => (
            <path
              key={x}
              d={`M${x} ${y}l-7 -5v10zM${x} ${y}l7 -5v10z`}
              {...filled(i ? 'sea' : 'sunshine')}
            />
          ))}
        </g>
        <FeltPiece
          d={KITE}
          fill="sunshine"
          seam="M22 -142L34 -126L22 -110L10 -126Z"
          thread="coral"
        />
        <path d="M22 -150L4 -126H22Z" fill={paint('coral')} />
        <path d="M41 -126L22 -102V-126Z" fill={paint('coral')} />
      </Loop>
      <rect x={-29.5} y={-60} width={7} height={36} rx={3} {...filled('wood')} />
      <circle cx={-26} cy={-52} r={8.5} {...filled('sunshine')} />
      <circle cx={-26} cy={-52} r={3} fill={paint('wood-deep')} />
      <Seam d="M-31 -52a5 5 0 0 1 10 0" thread="wood-deep" />
    </g>
  ),
  true,
);

export const BEACH_DECOR = {
  sandcastle,
  'driftwood-sign': driftwoodSign,
  'kite-stand': kiteStand,
} satisfies Record<string, DecorDef>;

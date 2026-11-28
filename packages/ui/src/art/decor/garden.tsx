import { paint } from '../core/paint';
import { FeltPiece, filled, Seam } from './felt';
import {
  Blossom,
  bumpyBlob,
  type DecorDef,
  decor,
  groundY,
  Line,
  Loop,
  MIN_LINE,
  scallopFan,
  Stem,
} from './kit';

/*
 * Island and garden decor (05 §6: flowers, benches, paths, fountains), earned through projects
 * and building levels, in felt (slice 7): a few big felt pieces each, the biggest with grain and a
 * stitched seam in the tray (`FeltPiece`), no outline, gloss or ground shadow, no hairline (every
 * line at least MIN_LINE; small detail is `ni-decor-fine`, drawn only standalone). Drawn in scene
 * units around the footprint's bottom-centre (kit.tsx). The palm, tulips, lamp post and windmill
 * are in handmade.tsx.
 */

const shellBench = decor([1, 1], -84, -18, 'island', () => {
  const fan = scallopFan(0, -48, 31, 7);
  return (
    <g>
      <FeltPiece d={fan.d} fill="sun" seam="M-22 -50a22 22 0 0 1 44 0" />
      <g className="ni-decor-fine">
        {fan.ribs.map((d) => (
          <Line key={d} d={d} color="sun-deep" />
        ))}
      </g>
      <rect x={-30} y={-44} width={7} height={19} rx={3} {...filled('wood-deep')} />
      <rect x={23} y={-44} width={7} height={19} rx={3} {...filled('wood-deep')} />
      <rect x={-37} y={-53} width={74} height={14} rx={5} {...filled('wood')} />
      <Seam d="M-31 -46h62" thread="wood-deep" />
    </g>
  );
});

const flowerPot = decor([1, 1], -92, -18, 'island', () => (
  <g>
    <Stem x={-8} y={-52} h={22} lean={-6} />
    <Stem x={8} y={-52} h={26} lean={5} />
    <Stem x={0} y={-52} h={34} lean={0} />
    <path d={bumpyBlob(0, -56, 17, 8, 7, 1.15)} {...filled('leaf')} />
    <Blossom x={-14} y={-76} r={9} petal="coral" />
    <Blossom x={13} y={-80} r={9} petal="cloud" />
    <Blossom x={0} y={-86} r={9.5} petal="sun" />
    <FeltPiece d="M-16 -51h32l-5 25h-22z" fill="coral" seam="M-12 -40h24" />
    <rect x={-20} y={-58} width={40} height={9} rx={3.5} {...filled('coral-deep')} />
  </g>
));

const daisyPatch = decor([1, 1], -70, -14, 'island', () => {
  const daisies: [number, number, number][] = [
    [-24, -42, 7],
    [-6, -52, 7.5],
    [14, -47, 7],
    [28, -36, 6.5],
    [-14, -31, 6.5],
    [6, -31, 7],
  ];
  return (
    <g>
      <FeltPiece
        d={bumpyBlob(0, -32, 40, 13, 11, 1.05)}
        fill="leaf"
        seam="M-30 -29q12 6 30 6t30-6"
        thread="leaf-light"
      />
      {daisies.map(([x, y, r]) => (
        <Blossom key={`${x},${y}`} x={x} y={y} r={r} petal="cloud" />
      ))}
    </g>
  );
});

const roundBush = decor([1, 1], -82, -16, 'island', () => (
  <g>
    <FeltPiece
      d={bumpyBlob(0, -50, 34, 26, 10, 1.1)}
      fill="leaf"
      seam={bumpyBlob(0, -50, 24, 17, 9, 1.1)}
      thread="leaf-light"
    />
    {[
      [-16, -40],
      [14, -60],
      [20, -42],
      [-4, -52],
      [-18, -62],
    ].map(([x, y]) => (
      <circle key={`${x}`} cx={x} cy={y} r={4.5} {...filled('coral')} />
    ))}
  </g>
));

const PICKETS = [-40, -24, -8, 8, 24, 40];

const picketFence = decor([1, 1], -66, -16, 'island', () => (
  <g>
    <rect x={-47} y={-55} width={94} height={8} rx={4} {...filled('wood')} />
    <rect x={-47} y={-39} width={94} height={8} rx={4} {...filled('wood')} />
    <FeltPiece
      d={PICKETS.map((x) => `M${x - 6} -24v-32l6-8l6 8v32q-6 2.5-12 0z`).join('')}
      fill="paper"
      seam={PICKETS.map((x) => `M${x} -54v24`).join('')}
    />
  </g>
));

const STONES: [number, number, number, number, number][] = [
  [30, -58, 12, 7, -6],
  [6, -47, 14, 8, 4],
  [-16, -33, 13, 7.5, -4],
  [-32, -16, 14, 8, 6],
];

const steppingPath = decor([1, 1], -70, -4, 'island', () => (
  <g>
    {STONES.map(([x, y, rx, ry, tilt], i) => (
      <g key={`${x},${y}`} transform={`translate(${x} ${y}) rotate(${tilt})`}>
        {i === 1 ? (
          <FeltPiece
            d={`M${-rx} 0a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`}
            fill="pebble-deep"
            seam={`M${-rx * 0.6} 0a${rx * 0.6} ${ry * 0.55} 0 1 0 ${rx * 1.2} 0a${rx * 0.6} ${ry * 0.55} 0 1 0 ${-rx * 1.2} 0`}
          />
        ) : (
          <ellipse cx={0} cy={0} rx={rx} ry={ry} {...filled('pebble-deep')} />
        )}
      </g>
    ))}
  </g>
));

const rockPile = decor([1, 1], -78, -16, 'island', () => (
  <g>
    <FeltPiece
      d="M-22 -40c-4-18 6-32 22-32c16 0 26 12 22 30c-2 8-12 12-22 12c-10 0-20-3-22-10z"
      fill="pebble-deep"
      seam="M-12 -52q12-10 24 0"
    />
    <path d="M-6 -71q4-6 10-2q4-5 9 0q-9 4-19 2z" {...filled('leaf')} />
    <path
      d="M-38 -30c-2-10 4-18 14-18c10 0 16 6 16 16c0 7-7 10-15 10c-8 0-14-2-15-8z"
      {...filled('pebble')}
    />
    <path
      d="M6 -28c-1-10 6-16 15-16c10 0 17 6 16 15c-1 6-7 9-16 9c-8 0-15-2-15-8z"
      {...filled('pebble')}
    />
  </g>
));

const mailbox = decor([1, 1], -92, -16, 'island', () => (
  <g>
    <rect x={-4.5} y={-58} width={9} height={34} rx={3} {...filled('wood')} />
    <FeltPiece
      d="M-22 -56v-16a14 14 0 0 1 28 0v16z"
      fill="sea"
      seam="M-17 -60v-12a9 9 0 0 1 18 0v12"
    />
    <path d="M6 -56v-16a14 14 0 0 0-14-14h6a14 14 0 0 1 14 14v16z" {...filled('sea-deep')} />
    <circle cx={-8} cy={-64} r={3} {...filled('sunshine')} />
    <path d="M13 -62v-26" stroke={paint('wood-deep')} strokeWidth={MIN_LINE} strokeLinecap="round" />
    <path d="M13 -89h13l-3.5 5l3.5 5h-13z" {...filled('coral')} />
  </g>
));

const flagPole = decor(
  [1, 1],
  -136,
  -16,
  'island',
  () => (
    <g>
      <path d="M-13 -24v-5c0-3 3-6 7-6h12c4 0 7 3 7 6v5z" {...filled('pebble-deep')} />
      <rect x={-3.5} y={-126} width={6} height={94} rx={3} fill={paint('wood-deep')} />
      <circle cx={-0.5} cy={-128} r={5} {...filled('sunshine')} />
      <g transform="translate(1 -122)">
        <Loop kind="flutter" origin="0% 50%">
          <FeltPiece
            d="M0 0c10-4 22 4 40 0v26c-18 4-30-4-40 0z"
            fill="coral"
            seam="M4 4c9-3 19 3 32 0M4 22c9-3 19 3 32 0"
          />
          <path
            d="M20 5.5l2.2 4.6l5 .7l-3.6 3.5l.9 5l-4.5-2.4l-4.5 2.4l.9-5l-3.6-3.5l5-.7z"
            fill={paint('sunshine-light')}
          />
        </Loop>
      </g>
    </g>
  ),
  true,
);

const fountain = decor(
  [2, 2],
  -170,
  -14,
  'island',
  () => {
    const g = groundY([2, 2]);
    return (
      <g>
        <path
          d={`M-82 ${g - 6}v10a82 34 0 0 0 164 0v-10z`}
          {...filled('pebble-deep')}
        />
        <FeltPiece
          d={`M-82 ${g - 6}a82 34 0 1 0 164 0a82 34 0 1 0 -164 0z`}
          fill="pebble"
          seam={`M-76 ${g - 6}a76 30 0 1 0 152 0a76 30 0 1 0 -152 0`}
          thread="pebble-deep"
        />
        <ellipse cx={0} cy={g - 6} rx={68} ry={25} {...filled('shallows')} />
        <g className="ni-decor-fine">
          <ellipse
            className="motion-loop art-foam"
            cx={0}
            cy={g - 4}
            rx={50}
            ry={16}
            fill="none"
            stroke={paint('foam')}
            strokeWidth={MIN_LINE}
          />
        </g>
        <path d={`M-12 ${g - 4}v-40h24v40c0 4-24 4-24 0z`} {...filled('pebble')} />
        <path d={`M-34 ${g - 48}c0 10 15 16 34 16s34-6 34-16z`} {...filled('pebble-deep')} />
        <ellipse cx={0} cy={g - 48} rx={34} ry={10} {...filled('pebble')} />
        <ellipse cx={0} cy={g - 48} rx={27} ry={6.5} fill={paint('shallows')} />
        <Line d={`M-30 ${g - 47}q-14 6-18 24M30 ${g - 47}q14 6 18 24`} color="sea" width={6} />
        <path d={`M-4 ${g - 50}v-12a4 4 0 0 1 8 0v12z`} {...filled('pebble')} />
        <Line
          d={`M0 ${g - 66}q-14-16-24 4M0 ${g - 66}q14-16 24 4M0 ${g - 66}v-18`}
          color="sea"
          width={6}
        />
        <g className="motion-loop art-loop art-hop">
          <circle cx={0} cy={g - 90} r={5} fill={paint('shallows')} />
          <circle cx={-26} cy={g - 54} r={3.5} fill={paint('shallows')} />
          <circle cx={26} cy={g - 54} r={3.5} fill={paint('shallows')} />
        </g>
      </g>
    );
  },
  true,
);

const birdBath = decor(
  [1, 1],
  -86,
  -16,
  'island',
  () => (
    <g>
      <path d="M-15 -24c0-6 6-9 15-9s15 3 15 9z" {...filled('pebble-deep')} />
      <path d="M-7 -30c2-6 2-16 0-22h14c-2 6-2 16 0 22z" {...filled('pebble')} />
      <path d="M-27 -58c0 6 12 11 27 11s27-5 27-11z" {...filled('pebble-deep')} />
      <FeltPiece
        d="M-27 -58a27 8 0 1 0 54 0a27 8 0 1 0 -54 0z"
        fill="pebble"
        seam="M-24 -57q24 9 48 0"
        thread="pebble-deep"
      />
      <ellipse cx={0} cy={-59} rx={20} ry={4.6} fill={paint('shallows')} />
      <g className="motion-loop art-loop art-hop">
        <path
          d="M10 -62c-2-8 3-14 10-13c4-5 11-3 11 3c4 0 6 2 7 4l-6 1c-1 4-5 7-10 7z"
          {...filled('sunshine')}
        />
        <path d="M36 -70l5-1-5 3z" fill={paint('sun')} />
        <circle cx={30} cy={-72} r={2} fill={paint('sea-dark')} />
        <path d="M11 -64l-6-3l5 6z" {...filled('sunshine')} />
      </g>
    </g>
  ),
  true,
);

const ARCH = 'M-34 -26V-72a34 34 0 0 1 68 0V-26';
const ARCH_BAND = 'M-39.5 -24V-72a39.5 39.5 0 0 1 79 0V-24h-11V-72a28.5 28.5 0 0 0 -57 0V-24z';

const gardenArch = decor([1, 1], -118, -16, 'island', () => {
  const leaves: [number, number][] = [
    [-34, -40],
    [-35, -60],
    [-31, -82],
    [-20, -100],
    [0, -106],
    [20, -100],
    [31, -82],
    [35, -60],
    [34, -40],
  ];
  return (
    <g>
      <FeltPiece d={ARCH_BAND} fill="wood" seam={ARCH} thread="wood-deep" />
      {leaves.map(([x, y], i) => (
        <path
          key={`${x},${y}`}
          d={bumpyBlob(x, y, 9.5, 7.5, 5, 1.15)}
          {...filled(i % 2 ? 'leaf' : 'leaf-deep')}
        />
      ))}
      <Blossom x={-31} y={-70} r={7} petal="coral" />
      <Blossom x={-12} y={-104} r={7.5} petal="sun" />
      <Blossom x={14} y={-103} r={7} petal="coral" />
      <Blossom x={33} y={-72} r={7} petal="cloud" />
      <Blossom x={-34} y={-48} r={6} petal="cloud" />
      <Blossom x={34} y={-46} r={6} petal="sun" />
    </g>
  );
});

const swingBench = decor(
  [1, 1],
  -116,
  -16,
  'island',
  () => (
    <g>
      <path
        d="M-40 -24l10-70M40 -24l-10-70"
        stroke={paint('wood')}
        strokeWidth={8}
        strokeLinecap="round"
      />
      <FeltPiece
        d="M-39 -95c0-11 78-11 78 0v6h-78z"
        fill="coral"
        seam="M-33 -96q33-6 66 0"
      />
      <path
        d="M-39 -90h78l-3 7c-5 3-9 3-12 0c-4 3-9 3-12 0c-4 3-9 3-13 0c-4 3-9 3-12 0c-4 3-9 3-12 0c-4 3-8 3-12 0z"
        {...filled('paper')}
      />
      <g transform="translate(0 -84)">
        <Loop kind="sway" origin="50% 0%">
          <path
            d="M-20 0v36M20 0v36"
            stroke={paint('wood-deep')}
            strokeWidth={MIN_LINE}
            strokeLinecap="round"
          />
          <rect x={-26} y={24} width={52} height={10} rx={4} {...filled('wood')} />
          <rect x={-26} y={33} width={52} height={7} rx={3} {...filled('wood-deep')} />
        </Loop>
      </g>
    </g>
  ),
  true,
);

export const GARDEN_DECOR = {
  'shell-bench': shellBench,
  'flower-pot': flowerPot,
  'daisy-patch': daisyPatch,
  'round-bush': roundBush,
  'picket-fence': picketFence,
  'stepping-path': steppingPath,
  'rock-pile': rockPile,
  mailbox,
  'flag-pole': flagPole,
  fountain,
  'bird-bath': birdBath,
  'garden-arch': gardenArch,
  'swing-bench': swingBench,
} satisfies Record<string, DecorDef>;


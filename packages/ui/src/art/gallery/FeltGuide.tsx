import type { CSSProperties, ReactNode } from 'react';
import { BigButton } from '../../primitives/BigButton';
import { ArrowIcon, CheckIcon } from '../../primitives/icons';
import { NumberDisplay } from '../../primitives/NumberDisplay';
import { HomeButton } from '../../primitives/presets';
import {
  contrastRatio,
  feltColor,
  type Lighting,
  PALETTE,
  type PaletteColor,
} from '../../tokens/tokens';
import { DigitalClock } from '../../widgets/kit/ClockView';
import { FELT_EDGE } from '../buildings/felt';
import { ArtSvg } from '../core/ArtSvg';
import { feltPairRatio } from '../core/contrast';
import { FeltGrainDefs, Grain, Stitch } from '../core/felt';
import { paint } from '../core/paint';
import { RoadStone } from '../island/RoadStone';
import '../../widgets/kit/kit.css';

/**
 * The style guide's felt examples (05 §11): when a piece takes an edge, how grain and numerals are
 * layered, and the real numerals and controls on a day, a dark and a sunset ground. Story-only.
 */

const row: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '20px 24px',
  alignItems: 'end',
};
const figure: CSSProperties = { margin: 0, display: 'grid', gap: 8, justifyItems: 'center' };
const note: CSSProperties = { fontSize: 14, lineHeight: 1.35, textAlign: 'center' };

const ratioText = (n: number) => `${n.toFixed(1)}:1`;

/* ---------- edges ---------- */

/** A felt piece on linen, with the edge its case asks for. */
function EdgePiece({ fill, edge, width = 0 }: { fill: string; edge?: string; width?: number }) {
  const d =
    'M34 14h72a18 18 0 0 1 18 18v36a18 18 0 0 1-18 18H34a18 18 0 0 1-18-18V32a18 18 0 0 1 18-18Z';
  return (
    <ArtSvg width={140} height={100} size={140}>
      <rect width={140} height={100} rx={16} fill={paint('sand')} />
      <path
        d={d}
        fill={fill}
        stroke={edge ?? 'none'}
        strokeWidth={width * 2}
        style={{ paintOrder: 'stroke' }}
      />
    </ArtSvg>
  );
}

const PALE: PaletteColor = 'sunshine';
const PALE_EDGE = FELT_EDGE[PALE] ?? PALETTE[PALE];

/** Each edge case with the ratio that decides it. The style guide's play checks the bounds. */
export const EDGE_CASES: readonly {
  id: string;
  title: string;
  text: string;
  ratio: number;
  min: number;
  max: number;
  piece: ReactNode;
}[] = [
  {
    id: 'none',
    title: 'No edge',
    text: 'The felt holds 3:1 on its ground.',
    ratio: contrastRatio(PALETTE['sea-deep'], PALETTE.sand),
    min: 3,
    max: 21,
    piece: <EdgePiece fill={paint('sea-deep')} />,
  },
  {
    id: 'read',
    title: 'Thin edge, same hue',
    text: 'A pale piece a child must read. The edge is only as dark as 3:1 needs.',
    ratio: contrastRatio(PALE_EDGE, PALETTE.sand),
    min: 3,
    max: 3.6,
    piece: <EdgePiece fill={paint(PALE)} edge={PALE_EDGE} width={2} />,
  },
  {
    id: 'scenery',
    title: 'Soft edge',
    text: 'Scenery that would melt into its neighbour. Nothing to read or count.',
    ratio: feltPairRatio({ fg: 'felt-grass-edge', bg: 'sand' }, 'day'),
    min: 1.5,
    max: 2.2,
    piece: <EdgePiece fill="var(--felt-grass)" edge="var(--felt-grass-edge)" width={3} />,
  },
];

export function EdgeExamples() {
  return (
    // The scene class gives the scenery piece its --felt-grass tokens.
    <div className="ni-felt-scene" style={{ ...row, alignItems: 'start' }}>
      {EDGE_CASES.map((c) => (
        <figure key={c.id} style={{ ...figure, width: 220 }} data-edge-case={c.id}>
          {c.piece}
          <figcaption style={note}>
            <strong>
              {c.title} ({ratioText(c.ratio)})
            </strong>
            <br />
            {c.text}
          </figcaption>
        </figure>
      ))}
      <figure style={{ ...figure, width: 220 }} data-edge-case="control">
        <span style={{ display: 'grid', placeItems: 'center', height: 100 }}>
          <PadKey digit="4" />
        </span>
        <figcaption style={note}>
          <strong>Control edge</strong>
          <br />
          One deeper shade, the same width on all four sides.
        </figcaption>
      </figure>
    </div>
  );
}

/* ---------- grain and numerals ---------- */

const GRAIN_ID = 'style-guide-grain';
const FACE =
  'M28 10h64a18 18 0 0 1 18 18v44a18 18 0 0 1-18 18H28a18 18 0 0 1-18-18V28a18 18 0 0 1 18-18Z';
const SEAM =
  'M30 17h60a13 13 0 0 1 13 13v40a13 13 0 0 1-13 13H30a13 13 0 0 1-13-13V30a13 13 0 0 1 13-13Z';
const LAYERS = ['1. Colour', '2. Grain', '3. Stitch', '4. Numeral'] as const;

/** One wood piece built up layer by layer: the numeral is always the last thing drawn. */
export function GrainOrder() {
  return (
    <div style={row} data-testid="grain-order">
      {LAYERS.map((name, i) => (
        <figure key={name} style={figure}>
          <ArtSvg width={120} height={100} size={120}>
            <FeltGrainDefs id={`${GRAIN_ID}-${i}`} />
            <path d={FACE} fill={paint('wood')} />
            {i >= 1 ? <Grain d={FACE} id={`${GRAIN_ID}-${i}`} /> : null}
            {i >= 2 ? <Stitch d={SEAM} color={paint('paper')} /> : null}
            {i >= 3 ? (
              <text
                x={60}
                y={67}
                textAnchor="middle"
                fontSize={48}
                fontWeight={800}
                fill={paint('ink')}
                style={{ fontFamily: 'var(--font-display)' }}
              >
                8
              </text>
            ) : null}
          </ArtSvg>
          <figcaption style={note}>{name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/* ---------- numerals and controls on each ground ---------- */

function PadKey({ digit }: { digit: string }) {
  const size: CSSProperties = { width: 'var(--target-big)', height: 'var(--target-big)' };
  return (
    <button type="button" className="ni-pad__key" style={size}>
      <span className="ni-pad__digit">{digit}</span>
    </button>
  );
}

export interface FeltSample {
  id: string;
  name: string;
  /** A numeral must hold 4.5:1 over 99% of its grained face; a control or words, on average. */
  kind: 'numeral' | 'control' | 'words';
  fg: PaletteColor;
  bg: PaletteColor;
  /** True when the face carries the grain tile. */
  grained: boolean;
  /** Selectors, inside the sample, of the drawn mark and the face under it. */
  mark: string;
  face: string;
  /** The CSS properties that paint them. */
  markPaint: 'color' | 'fill';
  facePaint: 'background-color' | 'fill';
  render: (lighting: Lighting) => ReactNode;
}

const onButton = {
  grained: true,
  mark: '.ni-btn',
  face: '.ni-btn',
  markPaint: 'color',
  facePaint: 'background-color',
} as const;

const SAMPLES: readonly FeltSample[] = [
  {
    id: 'stone',
    name: 'Road stone',
    kind: 'numeral',
    fg: 'ink',
    bg: 'pebble',
    grained: false,
    mark: 'text',
    face: 'path:has(+ text)',
    markPaint: 'fill',
    facePaint: 'fill',
    render: (lighting) => <RoadStone n={7} title="Stone 7" lighting={lighting} />,
  },
  {
    id: 'key',
    name: 'Pad key',
    kind: 'numeral',
    fg: 'ink',
    bg: 'wood',
    grained: true,
    mark: '.ni-pad__key',
    face: '.ni-pad__key',
    markPaint: 'color',
    facePaint: 'background-color',
    render: () => <PadKey digit="5" />,
  },
  {
    id: 'slate',
    name: 'Answer box',
    kind: 'numeral',
    fg: 'ink',
    bg: 'cloud',
    grained: true,
    mark: '.ni-number',
    face: '.ni-number',
    markPaint: 'color',
    facePaint: 'background-color',
    render: () => <NumberDisplay value={12} speakOnTap={false} />,
  },
  {
    id: 'check',
    name: 'Check',
    kind: 'control',
    fg: 'sea-dark',
    bg: 'sunshine',
    ...onButton,
    render: () => <BigButton label="ui.btn.check" icon={<CheckIcon />} tone="sun" showLabel />,
  },
  {
    id: 'next',
    name: 'Next',
    kind: 'control',
    fg: 'cloud',
    bg: 'leaf-deep',
    ...onButton,
    render: () => (
      <BigButton label="ui.btn.next" icon={<ArrowIcon tone="light" />} tone="leaf" showLabel />
    ),
  },
  {
    id: 'home',
    name: 'Home',
    kind: 'control',
    fg: 'ink',
    bg: 'wood',
    ...onButton,
    mark: '.ni-btn svg path',
    markPaint: 'fill',
    render: () => <HomeButton caption={false} />,
  },
];

const CLOCK: FeltSample = {
  id: 'clock',
  name: 'Digital clock',
  kind: 'numeral',
  fg: 'foam',
  bg: 'sea-dark',
  grained: false,
  mark: '.ni-digital__screen',
  face: '.ni-digital__screen',
  markPaint: 'color',
  facePaint: 'background-color',
  render: () => <DigitalClock h={3} m={30} />,
};

/**
 * The three grounds. There is no dark theme: dark is a felt ground (Lantern Grove's night). Only the
 * scenery is lit, so at sunset the ground and the stone take the sunset tokens and the controls,
 * which sit outside the scene in the app too, do not.
 */
export const GROUNDS: readonly {
  id: 'day' | 'dark' | 'sunset';
  title: string;
  color: PaletteColor;
  words: PaletteColor;
  lighting: Lighting;
  samples: readonly FeltSample[];
}[] = [
  {
    id: 'day',
    title: 'Day: linen',
    color: 'sand',
    words: 'ink',
    lighting: 'day',
    samples: SAMPLES,
  },
  {
    id: 'dark',
    title: 'Dark: navy felt',
    color: 'sea-dark',
    words: 'cloud',
    lighting: 'day',
    samples: [...SAMPLES, CLOCK],
  },
  {
    id: 'sunset',
    title: 'Sunset: warm sand',
    color: 'sand',
    words: 'ink',
    lighting: 'sunset',
    samples: SAMPLES,
  },
];

export function GroundExamples() {
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {GROUNDS.map((g) => {
        const ground = feltColor(g.color, g.lighting);
        return (
          <div
            key={g.id}
            data-ground={g.id}
            style={{
              display: 'grid',
              gap: 14,
              padding: 20,
              borderRadius: 24,
              color: paint(g.words),
              backgroundColor: ground,
              backgroundImage: 'var(--felt-grain)',
              backgroundSize: 'var(--felt-grain-size)',
              backgroundBlendMode: 'soft-light',
            }}
          >
            <p style={{ margin: 0 }} data-ground-words={g.id}>
              <strong>{g.title}.</strong> Words on it are {g.words} (
              {ratioText(contrastRatio(PALETTE[g.words], ground))}).
            </p>
            <div style={{ ...row, gap: '18px 22px' }}>
              {g.samples.map((s) => (
                <figure key={s.id} style={figure} data-sample={s.id}>
                  {s.render(g.lighting)}
                  <figcaption style={note}>
                    {s.name}
                    <br />
                    <strong>{ratioText(contrastRatio(PALETTE[s.fg], PALETTE[s.bg]))}</strong>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- typography ---------- */

export function TypeExamples() {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: 24,
      }}
    >
      <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
        <strong>Andika: text a child reads</strong>
        <span style={{ fontFamily: 'var(--font-body)', fontSize: 24 }} data-type="instruction">
          Find 12 shells. Put 1 in each bag.
        </span>
        <span style={{ fontFamily: 'var(--font-body)', fontSize: 40 }} data-type="letters">
          a g &nbsp; I l 1 &nbsp; b d
        </span>
        <span>
          Drawn for beginning readers: single-storey a and g, and I, l and 1 are easy to tell apart.
          A number in a sentence uses the sentence&rsquo;s font.
        </span>
      </div>
      <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
        <strong>Baloo 2: short headings, button labels, numerals to work with</strong>
        <span
          style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 28 }}
          data-type="heading"
        >
          Ten-Boat Dock
        </span>
        <span
          style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 48 }}
          data-type="numerals"
        >
          0 1 2 3 4 5 6 7 8 9
        </span>
        <span>
          Heavy and round, so it holds its shape on felt at the 32 px or more a math numeral needs.
          Too heavy for a sentence.
        </span>
      </div>
    </div>
  );
}

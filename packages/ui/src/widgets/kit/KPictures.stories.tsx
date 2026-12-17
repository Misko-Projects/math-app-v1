import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { expect } from 'storybook/test';
import { HandPointerIcon } from '../../primitives/icons';
import { measurePicture, picturesOffRule } from '../../test-support/pictureInk';
import { HAND_CENTRED } from '../coin-count/CoinCountWidget';
import { KBinIcon, type KBinPicture } from '../shape-sort/ShapeSortWidget';
import { K_PICS, type KPic, KPicture } from './KPictures';
import { type PiecePlace, PlacePieceIcon } from './PlacePieceIcon';
import { ClockPicture } from './SpokenCardView';
import '../coin-count/coin-count.css';
import '../shape-sort/shape-sort.css';
import './place-piece.css';

// #36: every picture kindergarten mode draws in place of a word, at the size it is drawn and six
// times larger, beside the word it replaces, with its measured ink (pictureInk.ts): box, ink,
// centre offset, how far past the box, thinnest line. The play checks each against the rules:
// ink centred within 1 px, nothing past its box, no line under 2.5 px.

const meta = {
  title: 'Kit/Kindergarten pictures',
  tags: ['!visual', '!autodocs'],
  parameters: { layout: 'padded', ui: { bare: true } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

interface Entry {
  id: string;
  word: string;
  /** Where it is drawn. */
  where: string;
  size: number;
  node: ReactNode;
}

const KPIC_WORDS: Record<KPic, [string, string, number]> = {
  flag: ['Make this time', 'clock-set card', 32],
  'thumb-up': ['yes', 'fraction-pick', 80],
  'thumb-down': ['no', 'fraction-pick', 80],
  rock: ['heavy', 'shape-sort bin', 46],
  balloon: ['light', 'shape-sort bin', 46],
  'stick-long': ['long', 'shape-sort bin', 46],
  'stick-short': ['short', 'shape-sort bin', 46],
  bucket: ['holds more', 'shape-sort bin', 46],
  cup: ['holds less', 'shape-sort bin', 46],
  sun: ['morning', 'shape-sort bin', 46],
  moon: ['night', 'shape-sort bin', 46],
  'arrow-in': ['In', 'pattern-extend head', 40],
  'arrow-out': ['Out', 'pattern-extend head', 40],
  corner: ['3 corners (beside its 3)', 'shape-sort bin', 46],
};

const PLACES: [PiecePlace, string][] = [
  ['ones', 'ones'],
  ['tens', 'tens'],
  ['hundreds', 'hundreds'],
  ['thousands', 'thousands'],
];

const BINS: [string, KBinPicture][] = [
  ['triangles', { kind: 'shapes', shapes: ['triangle'] }],
  ['squares', { kind: 'shapes', shapes: ['square'] }],
  ['circles', { kind: 'shapes', shapes: ['circle'] }],
  ['hexagons', { kind: 'shapes', shapes: ['hexagon'] }],
  ['rhombuses', { kind: 'shapes', shapes: ['rhombus'] }],
  ['trapezoids', { kind: 'shapes', shapes: ['trapezoid'] }],
  ['cubes', { kind: 'shapes', shapes: ['cube'] }],
  ['spheres', { kind: 'shapes', shapes: ['sphere'] }],
  ['cones', { kind: 'shapes', shapes: ['cone'] }],
  ['cylinders', { kind: 'shapes', shapes: ['cylinder'] }],
  ['flat', { kind: 'shapes', shapes: ['circle', 'hexagon'] }],
  ['solid', { kind: 'shapes', shapes: ['cube', 'cone'] }],
  ['rolls', { kind: 'shapes', shapes: ['sphere', 'cylinder'], motion: 'rolls' }],
  ['does not roll', { kind: 'shapes', shapes: ['rect-prism'], motion: 'still' }],
  ['3 corners', { kind: 'count', n: 3 }],
  ['6 corners', { kind: 'count', n: 6 }],
  ['only a rectangle', { kind: 'shapes', shapes: ['rectangle'] }],
  ['only a rhombus', { kind: 'shapes', shapes: ['rhombus'] }],
  ['both', { kind: 'shapes', shapes: ['rectangle', 'rhombus'] }],
  ['inches', { kind: 'sign', text: 'in' }],
  ['less than a liter', { kind: 'sign', text: '< 1 L' }],
];

const SOLID_BINS = new Set(
  ['cubes', 'spheres', 'cones', 'cylinders', 'solid', 'rolls', 'does not roll'].map(
    (w) => `bin-${w}`,
  ),
);

const ENTRIES: Entry[] = [
  ...K_PICS.map((pic) => {
    const [word, where, size] = KPIC_WORDS[pic];
    return { id: pic, word, where, size, node: <KPicture pic={pic} size={size} /> };
  }),
  {
    id: 'clock',
    word: 'Your clock',
    where: 'clock-set card',
    size: 32,
    node: (
      <span style={{ display: 'flex', width: 32, height: 32 }}>
        <ClockPicture />
      </span>
    ),
  },
  ...PLACES.flatMap(([kind, word]) =>
    [50, 32, 22].map((size) => ({
      id: `${kind}-${size}`,
      word,
      where:
        size === 50
          ? 'order / puzzle-grid cue'
          : size === 32
            ? 'number-pad place chart'
            : 'chart period band, tight chart',
      size,
      node: (
        <span className="ni-kplace" style={{ width: size, height: size }}>
          <PlacePieceIcon kind={kind} />
        </span>
      ),
    })),
  ),
  {
    id: 'hand',
    word: 'This one',
    where: 'coin-count card',
    size: 44,
    node: (
      <span className="ni-ccount__kpick">
        <HandPointerIcon direction="up" look="felt" viewBox={HAND_CENTRED} />
      </span>
    ),
  },
  ...BINS.map(([word, picture]) => ({
    id: `bin-${word}`,
    word,
    where: 'shape-sort bin',
    size: 46,
    node: (
      <span className="ni-ssort__bin-icon">
        <KBinIcon picture={picture} />
      </span>
    ),
  })),
];

const fmt = (n: number) => n.toFixed(1);

/** One picture: at its size, then six times larger, with the word and the numbers. */
function Cell({ e }: { e: Entry }) {
  const real = useRef<HTMLSpanElement>(null);
  const out = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const show = () => {
      const svgs = [...(real.current?.querySelectorAll('svg') ?? [])];
      if (!out.current) return;
      out.current.textContent =
        svgs
          .map((svg) => {
            const m = measurePicture(svg);
            if (!m) return 'no ink';
            return `box ${fmt(m.box.width)}×${fmt(m.box.height)} ink ${fmt(m.ink.width)}×${fmt(m.ink.height)} off ${m.offset.toFixed(2)} past ${Math.max(0, m.overflow).toFixed(2)} line ${m.thinnest === null ? '–' : m.thinnest.toFixed(2)}`;
          })
          .join(' | ') || 'text (a sign)';
    };
    show();
    void document.fonts.ready.then(show);
  }, []);
  return (
    <div
      data-entry={e.id}
      style={{
        display: 'grid',
        gridTemplateColumns: 'auto 1fr',
        gap: 12,
        padding: 10,
        background: 'var(--color-paper)',
        borderRadius: 12,
        alignItems: 'center',
      }}
    >
      <span ref={real} data-real={e.id} style={{ display: 'flex', outline: '1px dotted #bbb' }}>
        {e.node}
      </span>
      <span style={{ font: '700 16px var(--font-body)', color: 'var(--color-ink)' }}>
        “{e.word}” · {e.where} · {e.size} px
        <br />
        <span ref={out} data-numbers={e.id} style={{ font: '500 12px monospace' }} />
      </span>
      <span
        style={{
          gridColumn: '1 / 3',
          display: 'flex',
          zoom: 6,
          justifyContent: 'flex-start',
        }}
      >
        <span style={{ display: 'flex', outline: '0.2px dotted #bbb' }}>{e.node}</span>
      </span>
    </div>
  );
}

function Sheet({ only }: { only?: (e: Entry) => boolean }) {
  return (
    <div
      data-sheet="true"
      data-age-mode="k"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 12,
        background: 'var(--color-sand)',
        padding: 12,
        width: 2300,
      }}
    >
      {ENTRIES.filter(only ?? (() => true)).map((e) => (
        <Cell key={e.id} e={e} />
      ))}
    </div>
  );
}

export const Sheet1: Story = { render: () => <Sheet only={(e) => ENTRIES.indexOf(e) < 28} /> };
export const Sheet2: Story = { render: () => <Sheet only={(e) => ENTRIES.indexOf(e) >= 28} /> };

/** The rules every picture keeps at the size it is drawn. */
export const Measured: Story = {
  render: () => <Sheet />,
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const pictures = [...canvasElement.querySelectorAll<HTMLElement>('[data-real]')].flatMap((el) =>
      [...el.querySelectorAll('svg')].map((svg) => ({
        name: el.dataset.real ?? '',
        svg,
        minFill: 0,
        // A base-ten piece's grid is its texture (base-ten-trade's own pictures): its edge is
        // 2.5 px in kindergarten (.ni-kplace), the grid lines are not held to it.
        // A solid's seam lines are the cards' own drawing (ShapeView), not held to it either.
        minStroke:
          PLACES.some(([p]) => el.dataset.real?.startsWith(`${p}-`)) ||
          SOLID_BINS.has(el.dataset.real ?? '')
            ? undefined
            : 2.5,
      })),
    );
    await expect(pictures.length).toBeGreaterThan(40);
    await expect(picturesOffRule(pictures, 0, 1)).toEqual([]);
  },
};

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { expect } from 'storybook/test';
import { DecorSvg } from '../art/decor';
import { GiftParcelArt, TreasureChestArt } from '../art/island/HomeTreats';
import { WeeklyJarArt } from '../art/island/WeeklyJar';
import { UndoIcon } from '../patterns/creator/icons';
import { picturesOffRule } from '../test-support/pictureInk';
import { FillRowIcon } from '../widgets/area-tiles/icons';
import { ChoiceArt } from '../widgets/balance/art';
import { TakeBackIcon } from '../widgets/bar-graph-build/BarGraphBuildWidget';
import { HandIcon } from '../widgets/clock-set/ClockSetWidget';
import { AddIcon } from '../widgets/equal-groups/art';
import { EvenIcon, FairIcon, NotFairIcon, OddIcon, SeagullArt } from '../widgets/equal-share/art';
import { FillIcon } from '../widgets/fraction-cut/FractionCutWidget';
import { PlusMinus } from '../widgets/kit/Stepper';
import { BundleIcon } from '../widgets/make-set/containers';
import { UndoIcon as MeasureUndoIcon } from '../widgets/measure-length/MeasureLengthWidget';
import { UndoIcon as HopUndoIcon } from '../widgets/number-line-jump/NumberLineJumpWidget';
import { IconButton } from './IconButton';
import { ArrowIcon, BackIcon, CloseIcon, SproutIcon, StarIcon } from './icons';

// #36: the kit's pictures on controls a five-year-old must read without a caption: a sheet's and a
// moment card's cross, the pager's Next and Back arrows, and the weekly card's star
// balloon (a decoration the child also places on the map). Each fills at least 70 % of its box on
// its longer side, its ink centred within 1 px, at the size it is drawn: in a 72 px button (with
// captions) and an 88 px one (kindergarten), and the balloon at the card's 300 and 190 px, the
// Decorate tray's 72 px and 44 px. The island's own pictures (Build, the Storehouse, Decorate, the
// Book and its tabs) are measured in the app (e2e/tests/icon-centring.spec.ts).

const meta = {
  title: 'Primitives/Control pictures',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const BALLOON_SIZES = [300, 190, 72, 44] as const;

function Pictures() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
      <div style={{ display: 'flex', gap: 32, alignItems: 'flex-start' }}>
        <IconButton
          label="ui.sheet.close"
          icon={<CloseIcon />}
          data={{ 'data-picture': 'close' }}
        />
        <IconButton label="ui.sheet.prev" icon={<BackIcon />} data={{ 'data-picture': 'back' }} />
        <IconButton label="ui.build.next" icon={<ArrowIcon />} data={{ 'data-picture': 'next' }} />
      </div>
      <div style={{ display: 'flex', gap: 32, alignItems: 'flex-end' }}>
        {BALLOON_SIZES.map((size) => (
          <span key={size} data-picture={`star balloon ${size}`} style={{ display: 'flex' }}>
            <DecorSvg id="star-balloon" size={size} />
          </span>
        ))}
      </div>
    </div>
  );
}

const measured = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('[data-picture]')].map((el) => ({
    name: el.dataset.picture ?? '',
    svg: el.querySelector('svg'),
  }));

/** Kindergarten: 88 px buttons, pictures 44 px. */
export const Kindergarten: Story = {
  globals: { ageMode: 'k', motion: 'reduced' },
  render: () => <Pictures />,
  play: async ({ canvasElement }) => {
    await expect(picturesOffRule(measured(canvasElement))).toEqual([]);
  },
};

// #36, the pictures on the buttons inside the activities: every one drawn at 44 px (a 72 px
// button's picture) and 54 px (an 88 px kindergarten button's), measured: fill at least 70 % of its
// box on its longer side, ink centred within 1 px, and, for the signs drawn for that size, no line
// under 2.5 px. A picture whose box is not square keeps its own proportions (the balance card
// 72 × 56, the seagull 80 × 93, the shell jar 128 × 88), its longer side 44 or 54 px. The seagull
// is also measured at its own two sizes (80 × 93 and 96 × 112), where its lines count. The
// gift, the chest and the jar are the island home's; the festival sign is measured in apps/web
// (festival/eventPicture.browser.test.tsx).

type WidgetPicture = {
  name: string;
  draw: () => ReactNode;
  /** Width over height of its box (1 when square). */
  ratio?: number;
  /** The thinnest line it may draw at these sizes, in px. */
  minStroke?: number;
};

const SIGN = 2.5;
const WIDGET_PICTURES: readonly WidgetPicture[] = [
  { name: 'take one back', draw: () => <TakeBackIcon />, minStroke: SIGN },
  { name: 'creator undo', draw: () => <UndoIcon />, minStroke: SIGN },
  { name: 'hop undo', draw: () => <HopUndoIcon />, minStroke: SIGN },
  { name: 'measure undo', draw: () => <MeasureUndoIcon />, minStroke: SIGN },
  { name: 'one less', draw: () => <PlusMinus plus={false} />, minStroke: SIGN },
  { name: 'one more', draw: () => <PlusMinus plus />, minStroke: SIGN },
  { name: 'the same', draw: () => <ChoiceArt glyph="eq" />, ratio: 72 / 56, minStroke: SIGN },
  { name: 'not the same', draw: () => <ChoiceArt glyph="ne" />, ratio: 72 / 56, minStroke: SIGN },
  { name: 'fill this row', draw: () => <FillRowIcon />, minStroke: SIGN },
  { name: 'fill', draw: () => <FillIcon />, minStroke: SIGN },
  { name: 'seagull', draw: () => <SeagullArt />, ratio: 80 / 93 },
  { name: 'long hand', draw: () => <HandIcon hand="minute" />, minStroke: SIGN },
  { name: 'short hand', draw: () => <HandIcon hand="hour" />, minStroke: SIGN },
  ...(['raft', 'basket', 'plate', 'nest'] as const).map((kind) => ({
    name: `add a ${kind}`,
    draw: () => <AddIcon kind={kind} />,
    minStroke: SIGN,
  })),
  { name: 'fair', draw: () => <FairIcon />, minStroke: SIGN },
  { name: 'not fair', draw: () => <NotFairIcon />, minStroke: SIGN },
  { name: 'even', draw: () => <EvenIcon />, minStroke: SIGN },
  { name: 'odd', draw: () => <OddIcon />, minStroke: SIGN },
  { name: 'make a ten', draw: () => <BundleIcon />, minStroke: SIGN },
  { name: 'gift', draw: () => <GiftParcelArt size="100%" /> },
  { name: 'chest', draw: () => <TreasureChestArt size="100%" /> },
  { name: 'jar', draw: () => <WeeklyJarArt places={5} shells={3} size="100%" />, ratio: 128 / 88 },
  { name: 'sprout', draw: () => <SproutIcon /> },
  { name: 'star', draw: () => <StarIcon /> },
];

/** The seagull at the sizes the equal-share widget draws it (its lines count there). */
const SEAGULL_SIZES = [
  [80, 93],
  [96, 112],
] as const;

/** The add-a-group pictures also at their text-mode size: the round button's 36 px icon box. */
const ADD_KINDS = ['raft', 'basket', 'plate', 'nest'] as const;
const TEXT_ICON = 36;

function WidgetPictures() {
  const box = (w: number, h: number) =>
    ({ width: w, height: h, display: 'flex', flex: 'none' }) as const;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
      {/* Every picture fills the box it is given (the clock's and the fill's own CSS sizes them for their buttons). */}
      <style>
        {'[data-widget-picture] > svg { width: 100% !important; height: 100% !important; }'}
      </style>
      {WIDGET_PICTURES.flatMap(({ name, draw, ratio = 1, minStroke }) =>
        [44, 54].map((size) => (
          <span
            key={`${name}-${size}`}
            data-widget-picture={`${name} ${size}`}
            data-min-stroke={minStroke}
            style={ratio >= 1 ? box(size, size / ratio) : box(size * ratio, size)}
          >
            {draw()}
          </span>
        )),
      )}
      {SEAGULL_SIZES.map(([w, h]) => (
        <span
          key={w}
          data-widget-picture={`seagull ${w} x ${h}`}
          data-min-stroke={SIGN}
          style={box(w, h)}
        >
          <SeagullArt />
        </span>
      ))}
      {ADD_KINDS.map((kind) => (
        <span
          key={kind}
          data-widget-picture={`add a ${kind} ${TEXT_ICON}`}
          data-min-stroke={SIGN}
          style={box(TEXT_ICON, TEXT_ICON)}
        >
          <AddIcon kind={kind} />
        </span>
      ))}
    </div>
  );
}

/** The activities' pictures (#36), at 44 and 54 px. */
export const InTheActivities: Story = {
  globals: { ageMode: 'k', motion: 'reduced' },
  render: () => <WidgetPictures />,
  play: async ({ canvasElement }) => {
    const pictures = [...canvasElement.querySelectorAll<HTMLElement>('[data-widget-picture]')].map(
      (el) => ({
        name: el.dataset.widgetPicture ?? '',
        svg: el.querySelector('svg'),
        minStroke: el.dataset.minStroke ? Number(el.dataset.minStroke) : undefined,
      }),
    );
    await expect(pictures).toHaveLength(
      WIDGET_PICTURES.length * 2 + SEAGULL_SIZES.length + ADD_KINDS.length,
    );
    await expect(picturesOffRule(pictures)).toEqual([]);
  },
};

/** With captions (grade 1 up): 72 px buttons, pictures 36 px. */
export const WithCaptions: Story = {
  globals: { ageMode: 'g1-up', motion: 'reduced' },
  render: () => <Pictures />,
  play: async ({ canvasElement }) => {
    await expect(picturesOffRule(measured(canvasElement))).toEqual([]);
  },
};

import type { AvatarSpec } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { BuildingArtView } from '../../art/buildings/BuildingArt';
import { pebblingFromResident } from '../../art/characters/pebbling';
import { type BuddyChoice, CharacterCreator, type EarnInfo, EarnStars } from './CharacterCreator';

/*
 * The Character Creator (05 §9, 06 §2; issue #19). The fixtures mirror the shipped game data's
 * starter buddies and outfit rules; the app reads both from GameData.
 */

const BUDDY_DEFS = [
  { id: 'nib', species: 'hermit-crab', palette: 'coral', number: 1 },
  { id: 'tuck', species: 'snail', palette: 'leaf', number: 2 },
  { id: 'bimi', species: 'seal', palette: 'sun', number: 3 },
  { id: 'wim', species: 'puffin', palette: 'sky', number: 4 },
  { id: 'seela', species: 'seahorse', palette: 'sea', number: 5 },
  { id: 'kesi', species: 'crab', palette: 'sand', number: 2 },
  { id: 'fig', species: 'starfish', palette: 'wood', number: 4 },
];
const STORY_BUDDIES: BuddyChoice[] = BUDDY_DEFS.map((d) => ({
  id: d.id,
  pebbling: pebblingFromResident(d),
  nameLine: `res.${d.id}`,
}));

function Building({ id }: { id: 'lighthouse' | 'east-bridge' | 'festival-stage' }) {
  return <BuildingArtView id={id} stage={1} />;
}

const STORY_EARN: Record<string, EarnInfo> = {
  'hat-captain': {
    picture: <EarnStars count={5} />,
    line: 'ui.avatar.locked.learn',
    vars: { count: 5 },
  },
  'hat-flower-crown': {
    picture: <Building id="east-bridge" />,
    line: 'ui.avatar.locked.build',
  },
  'hat-festival': {
    picture: <Building id="festival-stage" />,
    line: 'ui.avatar.locked.build',
  },
  'accessory-shell-necklace': {
    picture: <Building id="lighthouse" />,
    line: 'ui.avatar.locked.build',
  },
  'accessory-star-cape': {
    picture: <EarnStars count={15} />,
    line: 'ui.avatar.locked.learn',
    vars: { count: 15 },
  },
  'top-festival': {
    picture: <Building id="festival-stage" />,
    line: 'ui.avatar.locked.build',
  },
};
const LOCKED = new Set(Object.keys(STORY_EARN));

const LIGHT: AvatarSpec = {
  skinTone: 's02',
  faceShape: 'round',
  hairStyle: 'curly',
  hairColor: 'auburn',
  eyeShape: 'round',
  eyeColor: 'green',
  eyebrows: 'soft',
  glasses: null,
  freckles: true,
  beautyMark: false,
  top: 'stripes',
  topColor: 'sea',
  bottom: 'shorts',
  bottomColor: 'sand',
  shoes: 'sneakers',
  shoesColor: 'coral',
  hat: 'cap',
  accessory: 'bow',
  buddy: 'tuck',
};
const DEEP: AvatarSpec = {
  ...LIGHT,
  skinTone: 's11',
  hairStyle: 'bob',
  hairColor: 'black',
  eyeColor: 'dark-brown',
  freckles: false,
  top: 'hoodie',
  topColor: 'sunshine',
  bottom: 'skirt',
  bottomColor: 'navy',
  hat: null,
  accessory: null,
  buddy: 'wim',
};

const meta = {
  title: 'Patterns/Character creator',
  component: CharacterCreator,
  parameters: { ui: { stage: 'flush' } },
  args: {
    initial: LIGHT,
    locked: LOCKED,
    earn: STORY_EARN,
    buddies: STORY_BUDDIES,
    onDone: fn(),
    onHome: () => {},
    backdrop: <div className="absolute inset-0 bg-sea-light" />,
  },
} satisfies Meta<typeof CharacterCreator>;
export default meta;
type Story = StoryObj<typeof meta>;

const doll = (root: HTMLElement) => within(root).getByTestId('creator-doll');
const lookOf = (root: HTMLElement) =>
  JSON.parse(doll(root).getAttribute('data-look') ?? '{}') as AvatarSpec;

/** Hair, light skin: picture tabs as a tab list (arrow keys), tiles as a radio group, the doll in words. */
export const HairLight: Story = {
  args: { start: { tab: 'hair' } },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const tabs = c.getAllByRole('tab');
    await expect(tabs.map((t) => t.getAttribute('aria-label'))).toEqual([
      'You',
      'Hair',
      'Eyes',
      'Glasses and freckles',
      'Clothes',
      'Hats and more',
      'Your buddy',
    ]);
    await expect(c.getByRole('tab', { name: 'Hair' })).toHaveAttribute('aria-selected', 'true');
    // Every tab and tile is a picture: no visible words on them.
    for (const t of tabs) await expect(t.textContent?.trim()).toBe('');
    const styles = c.getByRole('radiogroup', { name: 'Hair style' });
    await expect(within(styles).getAllByRole('radio')).toHaveLength(16);
    await expect(within(styles).getByRole('radio', { name: 'Curly hair' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(doll(canvasElement)).toHaveAccessibleName(/Curly hair, auburn/);
    // A tap changes the doll in the same frame; its words follow.
    await userEvent.click(within(styles).getByRole('radio', { name: 'Braids' }));
    await expect(lookOf(canvasElement).hairStyle).toBe('braids');
    await expect(doll(canvasElement)).toHaveAccessibleName(/Braids, auburn/);
    // Arrow keys move along the tab list.
    c.getByRole('tab', { name: 'Hair' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(c.getByRole('tab', { name: 'Eyes' })).toHaveAttribute('aria-selected', 'true');
    await expect(c.getByRole('tab', { name: 'Eyes' })).toHaveFocus();
  },
};
export const HairDeep: Story = { args: { initial: DEEP, start: { tab: 'hair' } } };

/** A top and its colours: the dice change the outfit, never the child; undo walks back. */
export const TopColours: Story = {
  args: { start: { tab: 'clothes', page: 'top' }, random: seeded(3) },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const start = lookOf(canvasElement);
    const undo = c.getByTestId('creator-undo');
    await expect(undo).toBeDisabled();
    await userEvent.click(c.getByTestId('creator-dice'));
    const rolled = lookOf(canvasElement);
    await expect(rolled).not.toEqual(start);
    await expect(rolled.skinTone).toBe(start.skinTone);
    await expect(rolled.buddy).toBe(start.buddy);
    await userEvent.click(undo);
    await expect(lookOf(canvasElement)).toEqual(start);
    await expect(undo).toBeDisabled();
    // A group starts with its picture header; the locked shirt shows what earns it.
    await expect(canvasElement.querySelector('[data-group-head="top"]')).not.toBeNull();
    await expect(canvasElement.querySelector('[data-group-head="topColor"]')).not.toBeNull();
    const locked = canvasElement.querySelector('[data-option="top-festival"]') as HTMLElement;
    await expect(locked.querySelector('.ni-creator__earn')).not.toBeNull();
  },
};
export const TopColoursDeep: Story = {
  args: { initial: DEEP, start: { tab: 'clothes', page: 'top' } },
};

/** Hats: a locked hat says what earns it and is never chosen; a bow under a hat is told in a picture. */
export const HatsLockedAndHidden: Story = {
  args: { start: { tab: 'hats' } },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByTestId('creator-hidden')).toBeVisible();
    await expect(
      within(c.getByRole('radiogroup', { name: 'Extras' })).getByRole('radio', { name: 'Bow' }),
    ).toHaveAttribute('aria-checked', 'true');
    const captain = within(c.getByRole('radiogroup', { name: 'Hats' })).getByRole('radio', {
      name: /^Captain hat/,
    });
    await expect(captain).toHaveAttribute('aria-disabled', 'true');
    await expect(captain).toHaveAccessibleName('Captain hat. Not yet! Learn 5 things to get it.');
    const before = lookOf(canvasElement);
    await userEvent.click(captain);
    await expect(captain).toHaveAttribute('aria-checked', 'false');
    await expect(lookOf(canvasElement)).toEqual(before);
    // Taking the hat off brings the bow back: the note goes.
    await userEvent.click(
      within(c.getByRole('radiogroup', { name: 'Hats' })).getByRole('radio', { name: 'No hat' }),
    );
    await expect(c.queryByTestId('creator-hidden')).toBeNull();
  },
};
export const HatsDeep: Story = {
  args: { initial: { ...DEEP, hat: 'beanie', accessory: 'bow' }, start: { tab: 'hats' } },
};

/** The buddy: the starter Pebblings from the data, each with its number on a tag. */
export const Buddy: Story = {
  args: { initial: DEEP, start: { tab: 'buddy' } },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const row = c.getByRole('radiogroup', { name: 'Pick a buddy' });
    const buddies = within(row).getAllByRole('radio');
    await expect(buddies).toHaveLength(STORY_BUDDIES.length);
    await userEvent.click(buddies[0] as HTMLElement);
    await expect(lookOf(canvasElement).buddy).toBe('nib');
    await expect(c.getByTestId('creator-buddy')).toHaveAttribute('data-buddy', 'nib');
    // The keyboard (R1): arrows move the choice and the focus along the row, wrapping.
    (buddies[0] as HTMLElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(lookOf(canvasElement).buddy).toBe('tuck');
    await expect(row.querySelector('[data-option="tuck"]')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    await expect(lookOf(canvasElement).buddy).toBe('fig');
  },
};

/** Done (R1): during the cheer, Home cannot take the child away; the look is handed over once. */
export const DoneLocksHome: Story = {
  args: { start: { tab: 'hair' } },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Done!' }));
    await expect(c.getByRole('button', { name: 'Go home' })).toBeDisabled();
    await waitFor(() => expect(args.onDone).toHaveBeenCalledTimes(1), { timeout: 3000 });
  },
};

/** A failed save (R2): the creator stays open on the child's edits, and Done can be pressed again. */
export const SaveFails: Story = {
  args: { start: { tab: 'hair' }, onDone: fn(async () => false) },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    const styles = c.getByRole('radiogroup', { name: 'Hair style' });
    await userEvent.click(within(styles).getByRole('radio', { name: 'Braids' }));
    await userEvent.click(c.getByRole('button', { name: 'Done!' }));
    await waitFor(() => expect(args.onDone).toHaveBeenCalledTimes(1), { timeout: 3000 });
    await waitFor(() => expect(c.getByRole('button', { name: 'Go home' })).toBeEnabled());
    await expect(lookOf(canvasElement).hairStyle).toBe('braids');
    await userEvent.click(c.getByRole('button', { name: 'Done!' }));
    await waitFor(() => expect(args.onDone).toHaveBeenCalledTimes(2), { timeout: 3000 });
  },
};

/** Freckles and the beauty mark (R1): each tile shows only its own mark, even with both chosen. */
export const ExtrasBothMarks: Story = {
  args: { initial: { ...LIGHT, freckles: true, beautyMark: true }, start: { tab: 'extras' } },
  play: async ({ canvasElement }) => {
    const pics = Array.from(
      canvasElement.querySelectorAll<HTMLImageElement>(
        '[data-section="marks"] [role="checkbox"] img',
      ),
    ).map((img) => img.src);
    await expect(pics).toHaveLength(2);
    await expect(pics[0]).not.toBe(pics[1]);
  },
};

/** Reduced motion: the doll does not wave, bob or cheer. */
export const ReducedMotion: Story = {
  args: { start: { tab: 'hair' } },
  decorators: [
    (S) => (
      <div data-reduced-motion="true">
        <S />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const arm = canvasElement.querySelector('.ni-creator__doll .ni-av-arm-r') as Element;
    await expect(getComputedStyle(arm).animationName).toBe('none');
    const bob = canvasElement.querySelector('.ni-creator__doll .ni-av-bob') as Element;
    await expect(getComputedStyle(bob).animationName).toBe('none');
  },
};

/** A seeded generator in [0, 1) (mulberry32), so the dice story is the same every run. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

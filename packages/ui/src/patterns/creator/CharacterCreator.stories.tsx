import type { AvatarSpec } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { BuildingArtView } from '../../art/buildings/BuildingArt';
import { pebblingFromResident } from '../../art/characters/pebbling';import { StarIcon } from '../../primitives/icons';
import { type BuddyChoice, CharacterCreator, type EarnInfo } from './CharacterCreator';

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
export const STORY_BUDDIES: BuddyChoice[] = BUDDY_DEFS.map((d) => ({
  id: d.id,
  pebbling: pebblingFromResident(d),
  nameLine: `res.${d.id}`,
}));

function Building({ id }: { id: 'lighthouse' | 'east-bridge' | 'festival-stage' }) {
  return <BuildingArtView id={id} stage={1} />;
}

function Stars({ count }: { count: number }): ReactNode {
  return (
    <span className="ni-creator__stars">
      <StarIcon />
      <span>{count}</span>
    </span>
  );
}

export const STORY_EARN: Record<string, EarnInfo> = {
  'hat-captain': {
    picture: <Stars count={5} />,
    line: 'ui.avatar.locked.learn',
    vars: { count: 5 },
  },
  'hat-flower-crown': {
    picture: <Building id="east-bridge" />,
    line: 'ui.avatar.locked.build',
    vars: { building: 'the Bridge to East Beach' },
  },
  'hat-festival': {
    picture: <Building id="festival-stage" />,
    line: 'ui.avatar.locked.build',
    vars: { building: 'the Festival Stage' },
  },
  'accessory-shell-necklace': {
    picture: <Building id="lighthouse" />,
    line: 'ui.avatar.locked.build',
    vars: { building: 'the Lighthouse' },
  },
  'accessory-star-cape': {
    picture: <Stars count={15} />,
    line: 'ui.avatar.locked.learn',
    vars: { count: 15 },
  },
  'top-festival': {
    picture: <Building id="festival-stage" />,
    line: 'ui.avatar.locked.build',
    vars: { building: 'the Festival Stage' },
  },
};
const LOCKED = new Set(Object.keys(STORY_EARN));

export const LIGHT: AvatarSpec = {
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
export const DEEP: AvatarSpec = {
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
    onDone: () => {},
    onHome: () => {},
    backdrop: <div className="absolute inset-0 bg-sea-light" />,
  },
} satisfies Meta<typeof CharacterCreator>;
export default meta;
type Story = StoryObj<typeof meta>;

export const HairLight: Story = { args: { start: { tab: 'hair' } } };
export const HairDeep: Story = { args: { initial: DEEP, start: { tab: 'hair' } } };
export const TopColours: Story = { args: { start: { tab: 'clothes', page: 'top' } } };
export const TopColoursDeep: Story = {
  args: { initial: DEEP, start: { tab: 'clothes', page: 'top' } },
};
export const HatsLockedAndHidden: Story = { args: { start: { tab: 'hats' } } };
export const HatsDeep: Story = {
  args: { initial: { ...DEEP, hat: 'beanie', accessory: 'bow' }, start: { tab: 'hats' } },
};
export const Buddy: Story = { args: { initial: DEEP, start: { tab: 'buddy' } } };

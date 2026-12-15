import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { DecorSvg } from '../art/decor';
import { picturesOffRule } from '../test-support/pictureInk';
import { IconButton } from './IconButton';
import { ArrowIcon, BackIcon, CloseIcon } from './icons';

// #36: the kit's pictures on controls a five-year-old must read without a caption: a sheet's and a
// moment card's cross ("Go back"), the pager's Next and Back arrows, and the weekly card's star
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
        <IconButton label="ui.btn.close" icon={<CloseIcon />} data={{ 'data-picture': 'close' }} />
        <IconButton label="ui.build.prev" icon={<BackIcon />} data={{ 'data-picture': 'back' }} />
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

/** With captions (grade 1 up): 72 px buttons, pictures 36 px. */
export const WithCaptions: Story = {
  globals: { ageMode: 'g1-up', motion: 'reduced' },
  render: () => <Pictures />,
  play: async ({ canvasElement }) => {
    await expect(picturesOffRule(measured(canvasElement))).toEqual([]);
  },
};

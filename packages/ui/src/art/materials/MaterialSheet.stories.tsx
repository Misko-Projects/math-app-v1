import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { PALETTE } from '../../tokens/tokens';
import { MATERIAL_IDS, materialArt } from './index';

/**
 * Every material at every size the app draws it (felt slice 6): 12 and 16 px (build-sheet cells and
 * bundles), 22 (Storehouse bundles), 40 and 44 (request bubbles, the made row, the recap) and 56
 * (the Storehouse pile), on paper (bubbles and cards) and on sand (the Storehouse).
 */
const meta: Meta = {
  title: 'Art Gallery/Materials/Size sheet',
  parameters: { layout: 'fullscreen' },
};
export default meta;

const SIZES = [12, 16, 22, 40, 44, 56] as const;

function Sheet({ bg }: { bg: string }) {
  return (
    <div style={{ background: bg, padding: 12, display: 'grid', gap: 8 }}>
      {MATERIAL_IDS.map((id) => {
        const Icon = materialArt[id];
        return (
          <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span style={{ width: 64, font: '12px sans-serif', color: PALETTE.ink }}>{id}</span>
            {SIZES.map((s) => (
              <Icon key={s} size={s} />
            ))}
            {/* A request bubble's row: three of the same, as a count. */}
            <span style={{ display: 'flex', gap: 4, marginLeft: 12 }}>
              <Icon size={44} />
              <Icon size={44} />
              <Icon size={44} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

export const AllSizes: StoryObj = {
  render: () => (
    <div style={{ display: 'flex' }} data-reduced-motion="true">
      <Sheet bg={PALETTE.cloud} />
      <Sheet bg={PALETTE.sand} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('svg[data-material]').length).toBe(
      MATERIAL_IDS.length * (SIZES.length + 3) * 2,
    );
    // No contact-shadow oval under a felt material.
    await expect(canvasElement.querySelectorAll('svg[data-material] ellipse[opacity]').length).toBe(
      0,
    );
  },
};

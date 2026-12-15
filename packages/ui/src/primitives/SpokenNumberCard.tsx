import type { SpokenCard } from '@number-island/shared';
import { lazy, Suspense } from 'react';
import { useUiPreferences } from '../preferences/UiProvider';

// The card's code loads with the first item that has one, never at boot.
const SpokenCardView = lazy(() =>
  import('../widgets/kit/SpokenCardView').then((m) => ({ default: m.SpokenCardView })),
);

/**
 * K27 (#240): the numbers an item's prompt says, beside the speaker bubble, whenever the prompt's
 * words are not on screen. It follows the bubble's own switch (`textLabels`, 06 §5): with the
 * words shown, they carry the numerals and there is no card; without them, the card does. Only a
 * format without a picture slot has a card (K26 draws the others' numbers in the slot).
 */
export function SpokenNumberCard({ card }: { card: SpokenCard | undefined }) {
  const { textLabels } = useUiPreferences();
  if (!card || textLabels) return null;
  return (
    <Suspense fallback={null}>
      <SpokenCardView card={card} />
    </Suspense>
  );
}

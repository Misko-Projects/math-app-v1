// The request-complete parade (05 §4 rule 3): the lanterns the request lit, carried to the
// Storehouse. Decorative: the summary's buttons work throughout; under reduced motion the lanterns
// are shown in place.

import { useNarrationText } from '@number-island/ui';
import { Lantern } from './GroveScene';

export function GroveParade({ made }: { made: number }) {
  const label = useNarrationText()('ui.grove.parade', { n: made });
  return (
    <div
      role="img"
      aria-label={label}
      className="flex min-h-20 max-w-full flex-wrap items-center justify-center gap-4 motion-safe:animate-[ni-parade_1200ms_ease-out_1]"
      data-testid="grove-parade"
      data-made={made}
    >
      {Array.from({ length: made }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: lanterns have no identity beyond their place
        <span key={i} className="flex-none">
          <Lantern lit size={48} />
        </span>
      ))}
    </div>
  );
}

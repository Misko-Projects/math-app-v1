// The island behind Welcome, "Who is playing?" and the guide chooser: the felt Welcome island
// (packages/ui art/island/WelcomeIsland, Felt & Stitch slice 7), the same felt world as the home.
// viewBox 1600×1000, xMidYMax slice (the tablet 1280×800 and desktop 1440×900 aspect).

import { WelcomeIsland } from '@number-island/ui';

export function IslandScene({ className, title }: { className?: string; title: string }) {
  return <WelcomeIsland className={className} title={title} />;
}

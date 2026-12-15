// The Collection Book's chapter tabs (#36): ONE sign a chapter, a numeral a child already reads
// where the chapter is a number range: "10" (friends 0 to 10), "20" (11 to 20), "100" (the tens
// and the Hundred Whale); a clock for the part, clock and coin friends. The numerals are sewn as
// one thick navy cord (paths, so they draw the same in every engine). Drawn for the tab's picture
// box (about 1.4 : 1, 79 x 56 px with captions, 97 x 72 in kindergarten), filling it, centred.

import type { ChapterId } from './bookLayout';

const C = (c: string) => `var(--color-${c})`;

/** One digit's cord in a 14 x 34 cell whose top-left is (x, 7). */
function digit(d: string, x: number): string {
  const y = 7;
  if (d === '1') return `M${x + 2} ${y + 7}L${x + 9} ${y}V${y + 34}`;
  if (d === '2')
    return `M${x} ${y + 8}C${x} ${y + 1} ${x + 14} ${y - 1} ${x + 14} ${y + 9}C${x + 14} ${y + 17} ${x + 1} ${y + 25} ${x} ${y + 34}H${x + 15}`;
  return `M${x + 7} ${y}C${x + 16} ${y} ${x + 16} ${y + 34} ${x + 7} ${y + 34}C${x - 2} ${y + 34} ${x - 2} ${y} ${x + 7} ${y}Z`;
}

function Numeral({ n }: { n: string }) {
  const w = 14;
  const gap = n.length > 2 ? 5 : 7;
  const total = n.length * w + (n.length - 1) * gap;
  // A leading 1's cord stands right of its cell: the numeral moves left by what that leaves.
  const x0 = 33 - total / 2 - (n.startsWith('1') ? 0.9 : 0);
  return (
    <path
      d={[...n].map((d, i) => digit(d, x0 + i * (w + gap))).join('')}
      fill="none"
      stroke={C('sea-dark')}
      strokeWidth={6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function Clock() {
  return (
    <>
      <circle cx={33} cy={24} r={19} fill={C('cloud')} stroke={C('sea-dark')} strokeWidth={4} />
      <path
        d="M33 12v12l8 5"
        fill="none"
        stroke={C('sea-dark')}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={33} cy={24} r={3.5} fill={C('coral')} />
    </>
  );
}

const SIGN: Record<Exclude<ChapterId, 'special'>, string> = {
  small: '10',
  teens: '20',
  tens: '100',
};

export function ChapterIcon({ chapter, className }: { chapter: ChapterId; className?: string }) {
  return (
    <svg viewBox="0 0 66 48" className={className} aria-hidden="true" data-chapter-icon={chapter}>
      {chapter === 'special' ? <Clock /> : <Numeral n={SIGN[chapter]} />}
    </svg>
  );
}

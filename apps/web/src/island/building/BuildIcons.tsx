// The hammer of the Build button and of the construction step, and the Storehouse button's barn.
// In the island's own chunk: the build sheet is loaded when it opens.

const C = (c: string) => `var(--color-${c})`;

/**
 * One claw hammer at the usual pictogram angle (#36): a wood handle, a navy head with a flat face
 * and a curved claw, filling its box (86 %) and centred on it.
 */
export function HammerIcon({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
      <g transform="translate(20 28.3) rotate(45) scale(0.82) translate(-25 -26.5)">
        <rect
          x={20.5}
          y={14}
          width={8}
          height={34}
          rx={4}
          fill={C('wood')}
          stroke={C('wood-deep')}
          strokeWidth={3.5}
          paintOrder="stroke"
        />
        <path
          d="M7 5h9.5v4H28c7.5 0 12.6 3.4 15.5 9.6C38.7 16.4 33.4 15.6 28 16.4H16.5V20H7Z"
          fill={C('sea-deep')}
          stroke={C('sea-dark')}
          strokeWidth={3.5}
          strokeLinejoin="round"
          paintOrder="stroke"
        />
      </g>
    </svg>
  );
}

/**
 * The Storehouse button's picture (#36): the island's Storehouse as a child knows it, a red barn
 * under a blue roof with one cream door and its X brace (the building's own colours), drawn
 * whole at the button's size.
 */
export function StorehouseIcon({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="-2 -2 52 52" width={size} height={size} className={className} aria-hidden="true">
      <path d="M9 21v23h30V21L24 9.5Z" fill={C('coral-deep')} />
      <path
        d="M5 23 24 6.5 43 23"
        fill="none"
        stroke={C('sea-dark')}
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 23 24 6.5 43 23"
        fill="none"
        stroke={C('sea-deep')}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x={16} y={27} width={16} height={17} fill={C('paper')} />
      <path
        d="M19 30 29 41M29 30 19 41"
        stroke={C('coral-deep')}
        strokeWidth={3}
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * The ground a building needs, plot by plot (#357): one dashed square per plot, as the map marks
 * the plots a building may go on. Beside a building that has no place it says "this much room".
 */
export function FootprintIcon({ footprint }: { footprint: readonly [number, number] }) {
  const [w, h] = footprint;
  const side = 26;
  const [x0, y0] = [(84 - w * side) / 2, (64 - h * side) / 2];
  return (
    <svg viewBox="0 0 84 64" width={84} height={64} aria-hidden="true" data-footprint={`${w}x${h}`}>
      {Array.from({ length: w * h }, (_, i) => (
        <rect
          // biome-ignore lint/suspicious/noArrayIndexKey: plots in order
          key={i}
          x={x0 + (i % w) * side + 2}
          y={y0 + Math.floor(i / w) * side + 2}
          width={side - 4}
          height={side - 4}
          rx={5}
          fill={C('sand')}
          stroke={C('sea-dark')}
          strokeWidth={2.5}
          strokeDasharray="5 3.5"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

/**
 * A road stone still to come, with its number as a numeral a child reads (32 px): the next stone
 * on its button, and the road length a locked building waits for.
 */
export function StoneChip({ n }: { n: number }) {
  return (
    <span
      className="flex items-center justify-center rounded-full bg-sand font-display font-bold leading-none text-ink"
      style={{
        flex: 'none',
        width: 68,
        height: 68,
        fontSize: n < 1000 ? 32 : 26,
        outline: '3px dashed rgb(58 45 41 / 0.75)',
        outlineOffset: -3,
      }}
      data-stone-chip={n}
    >
      {n}
    </span>
  );
}

// The picture of moving a building (#358): the place it leaves, dashed as on the map, and the house
// at the arrow's other end. In a file of its own: only the Build sheet and its card draw it.
// The ink is centred in the box, and no line is under 2.5 px in a 36 px box (#36).

const C = (name: string) => `var(--color-${name})`;

export function MoveIcon() {
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg viewBox="0.4 -0.9 48 48" width="100%" height="100%" aria-hidden="true">
      <rect
        x={3}
        y={26}
        width={15}
        height={16}
        rx={3}
        fill={C('sand')}
        stroke={C('sea-dark')}
        strokeWidth={3.5}
        strokeDasharray="4 5.5"
        strokeLinecap="round"
      />
      <path
        d="M27 27v15h15V27l-7.5-7Z"
        fill={C('paper')}
        stroke={C('sea-dark')}
        strokeWidth={3.5}
        strokeLinejoin="round"
      />
      <path d="M24 28 34.5 18 45 28" {...line} stroke={C('coral-deep')} strokeWidth={5} />
      <path
        d="M10 20C12 9 20 5 28 8M28 8l-7-3.500M28 8l-5 6"
        {...line}
        stroke={C('sea-dark')}
        strokeWidth={4}
      />
    </svg>
  );
}

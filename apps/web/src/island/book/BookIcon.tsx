// The Collection Book's button on the home (#25): one open book seen from the front, two cream
// pages on a sage cover with a terracotta heart (our friends), drawn to fill its box (#36). In the
// home's own bundle (it is tiny); the book itself is lazy.

const C = (c: string) => `var(--color-${c})`;

export function BookIcon({ size = 56, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      data-book-icon=""
    >
      <g transform="translate(0 -1.85)">
        {/* the cover, under the pages */}
        <path
          d="M3 14v25c8-1.5 15-.5 21 3 6-3.5 13-4.5 21-3V14Z"
          fill={C('leaf-deep')}
          stroke={C('leaf-deep')}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        {/* the two pages, open at the fold */}
        <path
          d="M6.5 10v25c7-1 12.5 0 17.5 3V13c-5-3-10.5-4-17.5-3ZM41.5 10v25c-7-1-12.5 0-17.5 3V13c5-3 10.5-4 17.5-3Z"
          fill={C('cloud')}
          stroke={C('leaf-deep')}
          strokeWidth={3}
          strokeLinejoin="round"
          paintOrder="stroke"
        />
        <path
          d="M10 17c3.5-.3 7 .3 10 2M10 24c3.5-.3 7 .3 10 2"
          stroke={C('sand-deep')}
          strokeWidth={3}
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M33 31c-1-1-7-4.8-7-9a3.6 3.6 0 0 1 7-1.6 3.6 3.6 0 0 1 7 1.6c0 4.2-6 8-7 9Z"
          fill={C('coral')}
        />
      </g>
    </svg>
  );
}

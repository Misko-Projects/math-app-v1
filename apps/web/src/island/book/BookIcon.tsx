// The Collection Book's button on the home (#25): a felt book, its cover stitched round, with a
// little shell of pebbles on it. In the home's own bundle (it is tiny); the book itself is lazy.

export function BookIcon({ size = 56, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 56 56"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      data-book-icon=""
    >
      {/* the pages, cream, peeking out at the fore-edge */}
      <path
        d="M14 9h30a3 3 0 0 1 3 3v33a3 3 0 0 1-3 3H14Z"
        fill="#fffbf2"
        stroke="#bfa27a"
        strokeWidth={2}
      />
      <path d="M44 13v31" stroke="#dccba8" strokeWidth={1.5} />
      {/* the cover, leaf felt with its spine */}
      <rect
        x={8}
        y={7}
        width={34}
        height={42}
        rx={4}
        fill="#7f9c78"
        stroke="#4a6649"
        strokeWidth={2.5}
      />
      <path d="M15 7v42" stroke="#4a6649" strokeWidth={2.5} />
      <rect
        x={18.5}
        y={10.5}
        width={20}
        height={35}
        rx={2.5}
        fill="none"
        stroke="#fffbf2"
        strokeWidth={1.6}
        strokeDasharray="3 2.6"
        strokeLinecap="round"
      />
      {/* a little shell with three lit pebbles */}
      <ellipse
        cx={28.5}
        cy={29}
        rx={7.5}
        ry={6.5}
        fill="#e9ddc4"
        stroke="#bfa27a"
        strokeWidth={1.8}
      />
      <circle cx={25.2} cy={29} r={1.9} fill="#f2b84b" stroke="#b9821b" strokeWidth={0.9} />
      <circle cx={28.5} cy={29} r={1.9} fill="#f2b84b" stroke="#b9821b" strokeWidth={0.9} />
      <circle cx={31.8} cy={29} r={1.9} fill="#f2b84b" stroke="#b9821b" strokeWidth={0.9} />
    </svg>
  );
}

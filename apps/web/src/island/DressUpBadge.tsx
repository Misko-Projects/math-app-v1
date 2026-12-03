/**
 * The felt badge on the child's own avatar on the island home (look check: the way in must be
 * findable without reading): a round sunshine felt button with a running stitch and a little shirt
 * on a hanger, "dress up". Decorative: the button around it carries the name.
 */
export function DressUpBadge() {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      data-testid="dress-up-badge"
      className="pointer-events-none absolute -right-2 -bottom-2 size-8"
    >
      <circle cx="24" cy="24" r="21.5" fill="#f6d27a" stroke="#3f5e8a" strokeWidth="3" />
      <circle
        cx="24"
        cy="24"
        r="17"
        fill="none"
        stroke="#fff"
        strokeWidth="1.6"
        strokeDasharray="3.5 3"
        opacity="0.8"
      />
      <path
        d="M24 13.5c-1.8 0-3 1.2-3 2.6M24 16.2 13 22h22l-11-5.8"
        fill="none"
        stroke="#3f5e8a"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17 22.5h14l3.6 4-3.2 2.4-1.4-1.6V35H18v-7.7l-1.4 1.6-3.2-2.4 3.6-4Z"
        fill="#da614a"
        stroke="#8f3628"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

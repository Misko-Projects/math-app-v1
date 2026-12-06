// One mark per status (06 §3, §7: never colour alone): each a different shape, the words always
// beside it. Decorative (`aria-hidden`): the status is read from the words.

import type { MapStatus } from './words';

const COLOUR: Readonly<Record<MapStatus, string>> = {
  locked: 'text-pebble-deep',
  'on-hold': 'text-pebble-deep',
  ready: 'text-sea-deep',
  learning: 'text-sea-deep',
  practiced: 'text-leaf-deep',
  fluent: 'text-leaf-deep',
  mastered: 'text-sun-deep',
  'needs-review': 'text-wood-deep',
};

function Shape({ status }: { status: MapStatus }) {
  const line = {
    className: 'fill-none stroke-current',
    strokeWidth: 2.4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (status) {
    case 'locked':
      return (
        <>
          <path d="M8 11V8a4 4 0 0 1 8 0v3" {...line} />
          <rect x="5.5" y="11" width="13" height="9" rx="2" className="fill-current" />
        </>
      );
    case 'on-hold':
      return (
        <>
          <circle cx="12" cy="12" r="9" {...line} />
          <path d="M9.5 8.5v7M14.5 8.5v7" {...line} />
        </>
      );
    case 'ready':
      return <circle cx="12" cy="12" r="8.5" {...line} />;
    case 'learning':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" {...line} />
          <path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" className="fill-current" />
        </>
      );
    case 'practiced':
      return (
        <>
          <circle cx="12" cy="12" r="10" className="fill-current" />
          <path d="M7.5 12.5 10.5 15.5 16.5 8.5" {...line} className="fill-none stroke-paper" />
        </>
      );
    case 'fluent':
      return (
        <>
          <circle cx="12" cy="12" r="10" className="fill-current" />
          <path d="M13 5 8 13h4l-1 6 5-8h-4l1-6Z" className="fill-paper" />
        </>
      );
    case 'mastered':
      return (
        <path
          d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5-4.9-4.5 6.6-.8Z"
          className="fill-current stroke-ink"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      );
    case 'needs-review':
      return (
        <>
          <path d="M19 12a7 7 0 1 1-2.1-5" {...line} />
          <path d="M17.5 2.8v4.6h-4.6" {...line} />
        </>
      );
  }
}

export function StatusIcon({
  status,
  className = 'size-6',
}: {
  status: MapStatus;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${COLOUR[status]} ${className}`}
      aria-hidden="true"
      data-status={status}
    >
      <Shape status={status} />
    </svg>
  );
}

// A festival's floats in the shallows round the island (floats.ts places them): felt paper
// lanterns on little rafts for Lantern Night, drum lanterns for the Drum Dance, scallop shells
// with a pearl light for the Shell Parade. Unlit at the start, they light in pairs as the family's
// row fills, all lit at the end. Flat felt shapes, no outlines; drawn under everything built.

import { paint } from '@number-island/ui';
import type { Float, FloatKind, FloatSize } from './floats';

const COLORS = ['coral', 'sunshine', 'sea', 'sun'] as const;

export function FestivalFloats({
  floats,
  size,
  kind,
  lit,
}: {
  floats: readonly Float[];
  /** The floats' half size in scene units (floatSizeFor); the art is drawn at 24 × 22 and scaled. */
  size: FloatSize;
  kind: FloatKind;
  lit: ReadonlySet<number>;
}) {
  return (
    <g
      data-dress="floats"
      data-kind={kind}
      data-count={floats.length}
      data-lit={floats.filter((f) => lit.has(f.slot)).length}
      aria-hidden
    >
      {floats.map((f) => (
        <g
          key={f.slot}
          transform={`translate(${f.x} ${f.y}) scale(${(size.w / 24).toFixed(3)} ${(size.h / 22).toFixed(3)})`}
          data-float={f.slot}
          data-on={lit.has(f.slot) ? 'true' : 'false'}
        >
          <FloatArt
            kind={kind}
            color={COLORS[f.slot % COLORS.length] ?? 'coral'}
            on={lit.has(f.slot)}
          />
        </g>
      ))}
    </g>
  );
}

/** One float, centred on 0,0 inside ±24 × ±22, its glow included (scaled to its size). */
function FloatArt({
  kind,
  color,
  on,
}: {
  kind: FloatKind;
  color: (typeof COLORS)[number];
  on: boolean;
}) {
  return (
    <g>
      {/* The calm ring of water it rides in. */}
      <ellipse cx={0} cy={15} rx={22} ry={6} fill={paint('cloud')} opacity={0.45} />
      {on ? (
        <g data-glow="on">
          <circle
            className="motion-loop art-loop"
            style={{ animation: 'var(--animate-shimmer)' }}
            cx={0}
            cy={-3}
            r={21}
            fill={paint('sunshine-light')}
            opacity={0.45}
          />
          <circle cx={0} cy={-3} r={16} fill={paint('sunshine-light')} opacity={0.35} />
        </g>
      ) : null}
      {kind === 'shell' ? (
        <Shell color={color} on={on} />
      ) : (
        <Lantern drum={kind === 'drum'} color={color} on={on} />
      )}
    </g>
  );
}

function Lantern({ drum, color, on }: { drum: boolean; color: string; on: boolean }) {
  const rx = drum ? 13 : 10.5;
  const ry = drum ? 8.5 : 11.5;
  const cy = drum ? 0 : -3;
  return (
    <g>
      {/* The raft. */}
      <rect x={-15} y={9} width={30} height={7} rx={3.5} fill={paint('wood')} />
      <rect x={-1.75} y={cy + ry} width={3.5} height={10 - cy - ry} fill={paint('wood-deep')} />
      <ellipse cx={0} cy={cy} rx={rx} ry={ry} fill={paint(on ? 'sunshine' : (color as 'coral'))} />
      <rect x={-5} y={cy - ry - 2} width={10} height={4.5} rx={2} fill={paint('sea-dark')} />
      <rect x={-5} y={cy + ry - 2} width={10} height={4.5} rx={2} fill={paint('sea-dark')} />
    </g>
  );
}

function Shell({ color, on }: { color: string; on: boolean }) {
  // A scallop: a fan of five ribs from its hinge at the bottom.
  const ribs = [-56, -28, 0, 28, 56].map((deg) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return {
      x: Math.round(Math.cos(a) * 17 * 10) / 10,
      y: Math.round((12 + Math.sin(a) * 17) * 10) / 10,
    };
  });
  const fan = `M0 12L${ribs.map((p) => `${p.x} ${p.y}`).join('L')}Z`;
  return (
    <g>
      <path d={fan} fill={paint(on ? 'sand' : (color as 'coral'))} strokeLinejoin="round" />
      {ribs.slice(1, 4).map((p) => (
        <path
          key={p.x}
          d={`M0 10L${p.x * 0.8} ${12 + (p.y - 12) * 0.8}`}
          stroke={paint(on ? 'sun' : 'wood-deep')}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
      ))}
      {/* The pearl light it carries. */}
      <circle cx={0} cy={-6} r={4.5} fill={paint(on ? 'cloud' : 'sand')} />
    </g>
  );
}

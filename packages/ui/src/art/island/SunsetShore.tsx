import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { FeltGrainDefs, Stitch } from '../core/felt';
import { FeltPalm } from '../core/feltPalm';
import { paint } from '../core/paint';
import { Sea } from './Sea';
import { Sky } from './Sky';

/*
 * The wind-down sunset (felt slice 8): the island's own felt sky and sea in their sunset colours
 * (theme.css, `.ni-felt-scene[data-lighting="sunset"]`), a big felt sun (left of the recap cards, always on screen) setting behind the sea's
 * edge, and the far island with the felt palm on the horizon: the same pieces as the home and the
 * Welcome, so the day ends in the same world. No outlines, gradients or silhouettes. The sun sinks
 * once (its entrance; reduced motion shows it at rest) and nothing else moves.
 */

const W = 1600;
const H = 1000;
const HORIZON = 600;
const SUN_R = 112;

/**
 * Where the sun sets: about a quarter of the way across the part of the scene on screen. The scene is a
 * centred slice, so a landscape screen shows all 1600 units (the sun sits left of the recap
 * cards) and a portrait one only its middle (at 800 × 1280, units 487 to 1113): the sun moves in
 * with it and is always whole on screen.
 */
export function sunsetSunX(visibleWidth: number): number {
  const shown = Math.min(W, visibleWidth);
  return (W - shown) / 2 + shown * 0.24;
}

function SettingSun({ cx }: { cx: number }) {
  const cy = HORIZON;
  const r = SUN_R;
  const ring = r * 0.74;
  return (
    <g
      data-part="setting-sun"
      className="motion-entrance"
      style={{ animation: 'ni-sunset 4s ease-out both' }}
    >
      <circle cx={cx} cy={cy} r={r * 1.32} fill={paint('sunshine-light')} />
      <circle cx={cx} cy={cy} r={r} fill={paint('sun')} />
      <Stitch
        d={`M${cx - ring} ${cy}a${ring} ${ring} 0 1 0 ${ring * 2} 0a${ring} ${ring} 0 1 0 ${-ring * 2} 0`}
        color={paint('sunshine-light')}
      />
    </g>
  );
}

/** The far island on the horizon, right of the sun: a felt mound, its grass and one palm. */
function FarIsland() {
  return (
    <g data-part="far-island">
      <path
        d="M1060 606C1110 552 1230 530 1330 538C1390 544 1430 570 1446 606Z"
        fill={paint('sand')}
      />
      <path
        d="M1086 600C1130 560 1232 544 1322 550C1372 556 1404 576 1414 600Z"
        fill="var(--felt-grass)"
      />
      <Stitch d="M1120 590C1160 566 1236 556 1316 562" color="var(--felt-thread)" />
      <FeltPalm x={1236} y={556} h={96} />
    </g>
  );
}

export function SunsetShore({ className, title }: { className?: string; title: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const grain = `sunset-grain-${uid}`;
  // Scene units per CSS px, so stitches are the same thread at every viewport (core/felt).
  const svgRef = useRef<SVGSVGElement>(null);
  const [u, setU] = useState(0);
  const [shown, setShown] = useState(W);
  const measure = useCallback(() => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return;
    const px = Math.hypot(m.a, m.b);
    if (px <= 0) return;
    setU((prev) => (Math.abs(prev - 1 / px) > 1e-3 ? 1 / px : prev));
    const width = svg.getBoundingClientRect().width / px;
    setShown((prev) => (Math.abs(prev - width) > 1 ? width : prev));
  }, []);
  useLayoutEffect(() => {
    measure();
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [measure]);
  return (
    <svg
      ref={svgRef}
      className={className ? `ni-art ni-felt-scene ${className}` : 'ni-art ni-felt-scene'}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      role="img"
      aria-label={title}
      data-lighting="sunset"
      data-scene="sunset"
      style={{ ['--felt-u' as string]: u > 0 ? u.toFixed(3) : 1 }}
    >
      <defs>
        <FeltGrainDefs id={grain} />
      </defs>
      {/* The sky's own sun is parked out of sight: the setting sun is drawn below it. */}
      <Sky
        width={W}
        horizon={HORIZON}
        lighting="sunset"
        still
        sun={{ cx: -4000, cy: -4000, r: 1 }}
      />
      <SettingSun cx={sunsetSunX(shown)} />
      <Sea width={W} top={HORIZON} height={H - HORIZON} maskCalm={false} still grain={grain} />
      <FarIsland />
    </svg>
  );
}

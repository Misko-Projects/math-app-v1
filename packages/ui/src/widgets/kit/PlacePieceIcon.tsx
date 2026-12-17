import './place-piece.css';

/** A place a base-ten piece stands for. */
export type PiecePlace = 'ones' | 'tens' | 'hundreds' | 'thousands';

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/**
 * A small picture of a base-ten piece: base-ten-trade's column heads and goal chips, and in
 * kindergarten mode the place names it stands for (#36: order, puzzle-grid, the place chart). The
 * flat keeps its 10 × 10 grid, the rod its ten units; the thousands cube is the flat's grid on
 * three faces of a cube. Decorative: the caller keeps the place's name.
 */
export function PlacePieceIcon({ kind }: { kind: PiecePlace }) {
  if (kind === 'thousands') {
    // The front face a 26-unit square, the depth 10 units up and right.
    const s = 26 / 10;
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" className="ni-btt__icon">
        <path
          d="M2 12H28V38H2ZM2 12 12 2H38L28 12ZM28 12 38 2V28L28 38Z"
          className="ni-btt__icon-fill"
        />
        {range(9).map((i) => (
          <path
            key={i}
            d={`M${2 + i * s} 12V38M2 ${12 + i * s}H28M${2 + i * s} 12 ${12 + i * s} 2M${28 + i} ${12 - i}V${38 - i}`}
            className="ni-btt__icon-grid"
          />
        ))}
        <path
          d="M2 12H28V38H2ZM2 12 12 2H38L28 12ZM28 12 38 2V28L28 38Z"
          className="ni-btt__icon-edge"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'hundreds') {
    const lines = range(9).map((i) => 4 + i * 3.2);
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" className="ni-btt__icon">
        <rect x="4" y="4" width="32" height="32" rx="2" className="ni-btt__icon-fill" />
        {lines.map((p) => (
          <path key={p} d={`M${p} 4V36M4 ${p}H36`} className="ni-btt__icon-grid" />
        ))}
        <rect x="4" y="4" width="32" height="32" rx="2" className="ni-btt__icon-edge" />
      </svg>
    );
  }
  if (kind === 'tens') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" className="ni-btt__icon">
        <rect x="16" y="2" width="8" height="36" rx="1.5" className="ni-btt__icon-fill" />
        {range(9).map((i) => (
          <path key={i} d={`M16 ${2 + i * 3.6}H24`} className="ni-btt__icon-grid" />
        ))}
        <rect x="16" y="2" width="8" height="36" rx="1.5" className="ni-btt__icon-edge" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" className="ni-btt__icon">
      <rect x="13" y="13" width="14" height="14" rx="2" className="ni-btt__icon-fill" />
      <rect x="13" y="13" width="14" height="14" rx="2" className="ni-btt__icon-edge" />
    </svg>
  );
}

import { useNarrationText } from '../../preferences/UiProvider';
import { pictureProps } from './a11y';
import {
  type AreaModelSpec,
  BARE_CARD_X,
  BARE_CARD_Y,
  groupAll,
  layoutAreaModel,
  layoutSplitAreaModel,
  SPLIT_PAD,
} from './areaModel';
import './area-model.css';

/**
 * An `area-model` stimulus (MUL.23, #17 slice 6f), laid out by `layoutAreaModel`: a felt
 * rectangle to scale, its top and left sides labelled with length and unit, the area inside in
 * square units, the unknown a "?". Static: one picture named by `label` (`describeAreaModel`).
 * With no unit (#234, GEO.04.t4) the sides are bare 48 px numerals (columns over, rows beside)
 * and the area a "?" alone: still no grid, so there is nothing to count.
 */
export function AreaModelView({
  spec,
  label,
  maxWidth = 520,
  maxHeight = 300,
}: {
  spec: AreaModelSpec;
  label?: string;
  maxWidth?: number;
  maxHeight?: number;
}) {
  const t = useNarrationText();
  if (spec.split) {
    return <SplitAreaModel spec={spec} label={label} maxWidth={maxWidth} maxHeight={maxHeight} />;
  }
  const bare = spec.unit === 'none';
  // A bare model grows into its box (#234), so it leaves room for the stimulus card around it.
  const l = bare
    ? layoutAreaModel(spec, maxWidth - BARE_CARD_X, maxHeight - BARE_CARD_Y)
    : layoutAreaModel(spec, maxWidth, maxHeight);
  // The numeral at 48 px, its unit word beside it at 32 (#238).
  const side = (s: 'w' | 'h') =>
    spec.unknown === s ? (
      '?'
    ) : bare ? (
      String(spec[s])
    ) : (
      <span>
        {spec[s]}
        <span className="ni-am__unit"> {t(`ui.widget.am.unit.${spec.unit}`)}</span>
      </span>
    );
  const area = spec.unknown === 'area' ? '?' : String(spec.w * spec.h);
  return (
    <div
      className="ni-am"
      data-bare={bare ? 'true' : undefined}
      {...pictureProps(label)}
      style={{ width: l.w, height: l.h }}
    >
      <span
        className="ni-am__side"
        data-side="w"
        data-unknown={spec.unknown === 'w' ? 'true' : undefined}
        style={{ left: l.rect.x, top: 0, width: l.rect.w, height: l.rect.y }}
      >
        {side('w')}
      </span>
      <span
        className="ni-am__side"
        data-side="h"
        data-unknown={spec.unknown === 'h' ? 'true' : undefined}
        style={{ left: 0, top: l.rect.y, width: l.rect.x - (bare ? 16 : 8), height: l.rect.h }}
      >
        {side('h')}
      </span>
      <div
        className="ni-am__rect"
        style={{ left: l.rect.x, top: l.rect.y, width: l.rect.w, height: l.rect.h }}
      >
        <span className="ni-am__area" data-unknown={spec.unknown === 'area' ? 'true' : undefined}>
          {area}
        </span>
        {bare ? null : <span className="ni-am__sq">{t(`ui.widget.am.sq.${spec.unit}`)}</span>}
      </div>
    </div>
  );
}

/**
 * The split area model (#17 slice 7b: MUL.19, MUL.20), laid out by `layoutSplitAreaModel`: the
 * side down labelled once on the left, each part's value over it, a stitched seam between parts.
 * To scale (`scale: 'true'`) the top edge carries a stitched tick every unit, so it reads as a
 * measured picture; the schematic one stays plain felt. A product is written inside a part only
 * when `written` names it (hint pictures); the part a hint is about (`asked`) shows "?".
 */
function SplitAreaModel({
  spec,
  label,
  maxWidth,
  maxHeight,
}: {
  spec: AreaModelSpec;
  label?: string;
  maxWidth: number;
  maxHeight: number;
}) {
  const l = layoutSplitAreaModel(spec, maxWidth, maxHeight);
  const split = spec.split as NonNullable<AreaModelSpec['split']>;
  const written = new Set(split.written ?? []);
  const toScale = split.scale === 'true';
  return (
    <div
      className="ni-am"
      data-split={split.scale}
      {...pictureProps(label)}
      style={{ width: l.w, height: l.h }}
    >
      <span
        className="ni-am__side"
        data-side="h"
        style={{ left: 0, top: l.rect.y, width: l.rect.x - SPLIT_PAD, height: l.rect.h }}
      >
        {groupAll(spec.h)}
      </span>
      {l.parts.map((p, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: parts are positional
          key={`top-${i}`}
          className="ni-am__side"
          data-side="w"
          data-part={i}
          style={{ left: l.rect.x + p.x, top: 0, width: p.w, height: l.rect.y }}
        >
          {groupAll(split.parts[i] as number)}
        </span>
      ))}
      <div
        className="ni-am__rect ni-am__rect--split"
        data-ticks={toScale ? 'true' : undefined}
        style={{
          left: l.rect.x,
          top: l.rect.y,
          width: l.rect.w,
          height: l.rect.h,
          ...(toScale ? { ['--am-unit' as string]: `${l.k}px` } : {}),
        }}
      >
        {l.parts.map((p, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: parts are positional
            key={`part-${i}`}
            className="ni-am__part"
            data-part={i}
            data-first={i === 0 ? 'true' : undefined}
            data-asked={split.asked === i ? 'true' : undefined}
            style={{ left: p.x, width: p.w }}
          >
            {written.has(i)
              ? groupAll((split.parts[i] as number) * spec.h)
              : split.asked === i
                ? '?'
                : null}
          </span>
        ))}
      </div>
    </div>
  );
}

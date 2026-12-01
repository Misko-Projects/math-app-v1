import { useNarrationText } from '../../preferences/UiProvider';
import { pictureProps } from './a11y';
import { type AreaModelSpec, layoutAreaModel } from './areaModel';
import './area-model.css';

/**
 * An `area-model` stimulus (MUL.23, #17 slice 6f), laid out by `layoutAreaModel`: a felt
 * rectangle to scale, its top and left sides labelled with length and unit, the area inside in
 * square units, the unknown a "?". Static: one picture named by `label` (`describeAreaModel`).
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
  const l = layoutAreaModel(spec, maxWidth, maxHeight);
  const unit = t(`ui.widget.am.unit.${spec.unit}`);
  const side = (s: 'w' | 'h') => (spec.unknown === s ? '?' : `${spec[s]} ${unit}`);
  const area = spec.unknown === 'area' ? '?' : String(spec.w * spec.h);
  return (
    <div className="ni-am" {...pictureProps(label)} style={{ width: l.w, height: l.h }}>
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
        style={{ left: 0, top: l.rect.y, width: l.rect.x - 8, height: l.rect.h }}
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
        <span className="ni-am__sq">{t(`ui.widget.am.sq.${spec.unit}`)}</span>
      </div>
    </div>
  );
}

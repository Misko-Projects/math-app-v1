import type { PlacePart } from '@number-island/shared';
import { useNarrationText, useUiPreferences } from '../../preferences/UiProvider';
import { pictureProps } from './a11y';

type Text = (key: string, vars?: Record<string, string | number>) => string;

/** The words of one part, the clip its prompt slot plays: "3 tens", "1 one" (`word.<place>-<n>`). */
export const placePartWords = (t: Text, p: PlacePart): string => t(`word.${p.place}-${p.count}`);

/**
 * What a screen reader says for the picture: the prompt's own words, "3 tens and 13 ones" or
 * "3 hundreds, 0 tens and 5 ones".
 */
export function describePlaceParts(t: Text, parts: readonly PlacePart[]): string {
  const words = parts.map((p) => placePartWords(t, p));
  const last = words.pop();
  if (last === undefined) return '';
  return words.length === 0 ? last : `${words.join(', ')} ${t('ui.widget.and')} ${last}`;
}

/** One piece's size in px: the kit's base-ten unit edge for this picture. */
const UNIT = 12;
const PIECE = {
  hundreds: { w: UNIT * 10, h: UNIT * 10, cls: 'ni-baseten__block ni-baseten__block--flat' },
  tens: { w: UNIT, h: UNIT * 10, cls: 'ni-baseten__block ni-baseten__block--rod' },
  ones: { w: UNIT, h: UNIT, cls: 'ni-baseten__unit' },
} as const;

/**
 * A number given as its places (`place-parts`, Refs #36): per part a large numeral beside one of
 * `BaseTenView`'s felt pieces (flat, rod or unit cube), drawn to the same scale, so "13 [cube]"
 * reads as thirteen ones. One piece per part, never the quantity. Text mode adds the part's words
 * under it; kindergarten mode shows only numerals and pieces (nothing depends on reading).
 */
export function PlacePartsView({ parts, label }: { parts: readonly PlacePart[]; label?: string }) {
  const t = useNarrationText();
  const { textLabels } = useUiPreferences();
  const described = describePlaceParts(t, parts);
  return (
    <div className="ni-place-parts" {...pictureProps(label ? `${label}: ${described}` : described)}>
      {parts.map((p) => {
        const piece = PIECE[p.place];
        return (
          <span key={p.place} className="ni-place-parts__part" data-place={p.place}>
            <span className="ni-place-parts__row">
              <span className="ni-place-parts__numeral">{p.count}</span>
              <span
                className={`ni-place-parts__piece ${piece.cls}`}
                style={
                  p.place === 'ones'
                    ? { width: piece.w, height: piece.h }
                    : {
                        width: piece.w,
                        height: piece.h,
                        // BaseTenView's unit lines: two layers every unit, then the felt grain.
                        backgroundSize: `${UNIT}px ${UNIT}px, ${UNIT}px ${UNIT}px, var(--felt-grain-size)`,
                      }
                }
              />
            </span>
            {textLabels ? (
              <span className="ni-place-parts__words">{placePartWords(t, p)}</span>
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

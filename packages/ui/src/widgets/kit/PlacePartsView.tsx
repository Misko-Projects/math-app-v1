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

/**
 * Each piece in px, drawn to fit beside a 72 px numeral, not to scale (as the mat's place icons):
 * to scale, a unit cube beside "15" read as a full stop. The flat keeps its 10 × 10 grid and the
 * rod its ten units; the base-ten picture to scale is the level-3 hint.
 */
const PIECE = {
  hundreds: { w: 100, h: 100, cols: 10, rows: 10, cls: 'ni-baseten__block--flat' },
  tens: { w: 20, h: 100, cols: 1, rows: 10, cls: 'ni-baseten__block--rod' },
  ones: { w: 30, h: 30, cols: 1, rows: 1, cls: '' },
} as const;

/** kit.css: the 72 px numeral (line height 0.8), a digit about 0.56 em of Baloo 2 800. */
const NUMERAL = { h: 72 * 0.8, digit: 72 * 0.56 };
/** kit.css gaps: between parts, numeral to piece, row to words; the words' 24 px line (1.2). */
const GAP = { part: 40, piece: 12, words: 6, wordsH: 24 * 1.2 };

/**
 * The picture's natural size in px, from its parts (#238): each part a numeral beside its piece,
 * the parts in one row; the words row under them counted, so text mode fits too.
 */
export function placePartsSize(parts: readonly PlacePart[]): { w: number; h: number } {
  const widths = parts.map(
    (p) => String(p.count).length * NUMERAL.digit + GAP.piece + PIECE[p.place].w,
  );
  const tallest = Math.max(NUMERAL.h, ...parts.map((p) => PIECE[p.place].h));
  return {
    w: Math.ceil(widths.reduce((a, b) => a + b, 0) + GAP.part * Math.max(0, parts.length - 1)),
    h: Math.ceil(tallest + GAP.words + GAP.wordsH),
  };
}

/**
 * A number given as its places (`place-parts`, Refs #36): per part a large numeral beside one of
 * `BaseTenView`'s felt pieces (flat, rod or unit cube), so "13 [cube]" reads as thirteen ones.
 * One piece per part, never the quantity. Text mode adds the part's words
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
                className={
                  p.place === 'ones'
                    ? 'ni-place-parts__piece ni-baseten__unit'
                    : `ni-place-parts__piece ni-baseten__block ${piece.cls}`
                }
                style={
                  p.place === 'ones'
                    ? { width: piece.w, height: piece.h }
                    : {
                        width: piece.w,
                        height: piece.h,
                        // BaseTenView's unit lines: a layer across and a layer down, one line per
                        // unit, then the felt grain.
                        backgroundSize: `${piece.w / piece.cols}px ${piece.h / piece.rows}px, ${piece.w / piece.cols}px ${piece.h / piece.rows}px, var(--felt-grain-size)`,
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

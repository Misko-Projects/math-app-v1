/**
 * The ink allowlist (Felt & Stitch slice 11): every place in child-facing code that may still draw a
 * border, outline, ring or stroke in ink, each with its one-line reason. Anything else in ink is
 * furniture and fails `inkFurniture.test.ts`: move it onto a felt recipe (tag, card, key, button,
 * choice tile, entry box) or a same-hue edge. Entries are per file and CSS selector, or per file and
 * component; never a whole file or directory. The parent area and the Audio Lab are not scanned
 * (inkFiles.ts says why).
 */

export type InkCategory =
  | 'maths'
  | 'state-ring'
  | 'control-glyph'
  | 'picture-detail'
  | 'next-slice';

export interface InkAllowed {
  /** Repository-relative path. */
  file: string;
  /** The CSS selector (as written, whitespace collapsed) or the component / function name. */
  where: string;
  category: InkCategory;
  /** Why ink is right here, in one line. */
  reason: string;
}

/** Ink outlines in pictures left for a later slice: none. The guard fails if this count goes up. */
export const NEXT_SLICE_MAX = 0;

export const INK_ALLOWLIST: readonly InkAllowed[] = [
  // ---------- Maths marks: plain ink, sharp, at their size. Numerals, signs, ticks, axes, grid and cut lines, a number line's pins, bar-model braces and parts, base-ten pieces, arrows of counting, and the "empty" dashed state of a cell or box.
  {
    file: 'apps/web/src/island/building/BuildIcons.tsx',
    where: 'StoneChip',
    category: 'maths',
    reason: 'a stone the child has not made yet: the dashed empty state',
  },
  {
    file: 'apps/web/src/island/building/BuildSheet.tsx',
    where: 'Unit',
    category: 'maths',
    reason: 'a material the child does not have yet: the dashed empty state',
  },
  {
    file: 'packages/ui/src/art/characters/slots.tsx',
    where: 'ClockFace',
    category: 'maths',
    reason: "the clock on a character's slot: ticks and hands read as a time",
  },
  {
    file: 'packages/ui/src/art/island/NumberedRoad.tsx',
    where: 'Bead',
    category: 'maths',
    reason: "the numbered road's numerals, plaques, beads and lines: a child reads them",
  },
  {
    file: 'packages/ui/src/art/island/NumberedRoad.tsx',
    where: 'Signpost',
    category: 'maths',
    reason: "the numbered road's numerals, plaques, beads and lines: a child reads them",
  },
  {
    file: 'packages/ui/src/art/island/NumberedRoad.tsx',
    where: 'Stone',
    category: 'maths',
    reason: "the numbered road's numerals, plaques, beads and lines: a child reads them",
  },
  {
    file: 'packages/ui/src/art/island/RoadStone.tsx',
    where: 'RoadStoneMark',
    category: 'maths',
    reason: "the numbered road's numerals, plaques, beads and lines: a child reads them",
  },
  {
    file: 'packages/ui/src/widgets/area-tiles/area-tiles.css',
    where: '.ni-atw__cursor',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/area-tiles/area-tiles.css',
    where: '.ni-atw__cursordash',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/area-tiles/area-tiles.css',
    where: '.ni-atw__outline',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/area-tiles/area-tiles.css',
    where: '.ni-atw__split',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/area-tiles/area-tiles.css',
    where: '.ni-atw__wholeline',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/area-tiles/icons.tsx',
    where: 'FillRowIcon',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/area-tiles/icons.tsx',
    where: 'LineAcrossIcon',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/area-tiles/icons.tsx',
    where: 'LineDownIcon',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/area-tiles/icons.tsx',
    where: 'SplitIcon',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/array-build/icons.tsx',
    where: 'LineMoveIcon',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/balance/balance.css',
    where: '.ni-bal__tile--box[data-empty="true"]',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/bar-graph-build/bar-graph-build.css',
    where: '.ni-bgb__stamp[data-half="true"]',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-trade/base-ten-trade.css',
    where: '.ni-btt__box[data-empty="true"]',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-trade/base-ten-trade.css',
    where: '.ni-btt__icon-arrow',
    category: 'maths',
    reason: 'base-ten pieces and their trade arrows',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-trade/base-ten-trade.css',
    where:
      '[data-tier="pictorial"] .ni-btt__icon-grid, [data-tier="pictorial"] .ni-btt__icon-edge, [data-tier="pictorial"] .ni-btt__icon-piece',
    category: 'maths',
    reason: 'base-ten pieces and their trade arrows',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-trade/base-ten-trade.css',
    where: '[data-tier="pictorial"] .ni-btt__piece',
    category: 'maths',
    reason: 'base-ten pieces and their trade arrows',
  },
  {
    file: 'packages/ui/src/widgets/clock-set/clock-set.css',
    where: '.ni-cset__icon-hour',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/clock-set/clock-set.css',
    where: '.ni-cset__icon-pin',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/compare-length/compare-length.css',
    where: '.ni-clen__line',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/compare-length/compare-length.css',
    where: '.ni-clen__slot',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/compare-length/compare-length.css',
    where: '.ni-clen__tick-base, .ni-clen__tick',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/compare/compare.css',
    where: '.ni-cmp__line line',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/compare/compare.css',
    where: '.ni-cmp__pad',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/compare/CompareWidget.tsx',
    where: 'Glyph',
    category: 'maths',
    reason: 'relation, plus / minus signs and arrows that show a direction of counting',
  },
  {
    file: 'packages/ui/src/widgets/equal-groups/art.tsx',
    where: 'ContainerArt',
    category: 'maths',
    reason: 'an empty group: its dashed outline is the "nothing here yet" state',
  },
  {
    file: 'packages/ui/src/widgets/expanded-form/expanded-form.css',
    where: '.ni-efw__ghost',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/expanded-form/expanded-form.css',
    where: '.ni-efw__pad--build',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/fraction-cut/fraction-cut.css',
    where: '.ni-fcut__blade',
    category: 'maths',
    reason: 'cut lines and parts of a fraction, the grid of parts and its arrows',
  },
  {
    file: 'packages/ui/src/widgets/fraction-cut/fraction-cut.css',
    where: '.ni-fcut__slit',
    category: 'maths',
    reason: 'cut lines and parts of a fraction, the grid of parts and its arrows',
  },
  {
    file: 'packages/ui/src/widgets/fraction-line/fraction-line.css',
    where: '.ni-fline__bar',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/fraction-line/fraction-line.css',
    where: '.ni-fline__flag line',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/fraction-line/fraction-line.css',
    where: '.ni-fline__tick',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/bar-model.css',
    where: '.ni-bar__brace',
    category: 'maths',
    reason: 'bar-model pieces, braces and part lines; the fraction bar; the expression blank',
  },
  {
    file: 'packages/ui/src/widgets/kit/bar-model.css',
    where: '.ni-bar__piece',
    category: 'maths',
    reason: 'bar-model pieces, braces and part lines; the fraction bar; the expression blank',
  },
  {
    file: 'packages/ui/src/widgets/kit/box-entry.css',
    where: '.ni-boxentry__box',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/kit/chart.css',
    where: '.ni-chart__axis',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/chart.css',
    where: '.ni-chart__read',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/chart.css',
    where: '.ni-chart__stroke',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/chart.css',
    where: '.ni-chart__symbol[data-bare="true"][data-part]',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/chart.css',
    where: '.ni-chart__symbol[data-part]',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/chart.css',
    where: '.ni-chart__tick',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/chart.css',
    where: '.ni-chart__x',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/clock.css',
    where: '.ni-clock__five',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/ClockLens.tsx',
    where: 'ClockLens',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/ClockView.tsx',
    where: 'ClockFace',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/fraction.css',
    where: '.ni-fentry__box[data-empty="true"]',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/kit/fraction.css',
    where: '.ni-fraction__cut',
    category: 'maths',
    reason: 'cut lines and parts of a fraction, the grid of parts and its arrows',
  },
  {
    file: 'packages/ui/src/widgets/kit/gauge.css',
    where: '.ni-gauge__glass',
    category: 'maths',
    reason: 'rulers, lengths, gauges, wires and leader lines: measured or counted',
  },
  {
    file: 'packages/ui/src/widgets/kit/gauge.css',
    where: '.ni-gauge__tick',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/gauge.css',
    where: '.ni-gauge__tube',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/kit/GridPartsView.tsx',
    where: 'GridPartsView',
    category: 'maths',
    reason: 'cut lines and parts of a fraction, the grid of parts and its arrows',
  },
  {
    file: 'packages/ui/src/widgets/kit/gridWork.tsx',
    where: 'PadArrowIcon',
    category: 'maths',
    reason: 'cut lines and parts of a fraction, the grid of parts and its arrows',
  },
  {
    file: 'packages/ui/src/widgets/kit/kit.css',
    where: '.ni-expr__blank',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/kit/kit.css',
    where: '.ni-expr__frac > span:first-child',
    category: 'maths',
    reason: 'bar-model pieces, braces and part lines; the fraction bar; the expression blank',
  },
  {
    file: 'packages/ui/src/widgets/kit/kit.css',
    where: '.ni-numberline__tick',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/kit.css',
    where: '.ni-rekenrek__wire',
    category: 'maths',
    reason: 'rulers, lengths, gauges, wires and leader lines: measured or counted',
  },
  {
    file: 'packages/ui/src/widgets/kit/length.css',
    where: '.ni-len__bark',
    category: 'maths',
    reason: 'rulers, lengths, gauges, wires and leader lines: measured or counted',
  },
  {
    file: 'packages/ui/src/widgets/kit/length.css',
    where: '.ni-ruler__tick',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/kit/length.css',
    where: '.ni-string__cord',
    category: 'maths',
    reason: 'rulers, lengths, gauges, wires and leader lines: measured or counted',
  },
  {
    file: 'packages/ui/src/widgets/kit/length.css',
    where: '.ni-string__end',
    category: 'maths',
    reason: 'rulers, lengths, gauges, wires and leader lines: measured or counted',
  },
  {
    file: 'packages/ui/src/widgets/kit/money.css',
    where: '.ni-money__zone[data-zone="tray"] > .ni-money__pad',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/kit/shapes.css',
    where:
      '.ni-shape [data-highlight="true"] .ni-shape__fill, .ni-shape [data-highlight="true"] .ni-shape__open',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/kit/shapes.css',
    where: '.ni-shape__badge',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/kit/shapes.css',
    where: '.ni-shape__corner',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/kit/shapes.css',
    where: '.ni-shape__equator',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/kit/shapes.css',
    where: '.ni-shape__hash',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/kit/shapes.css',
    where: '.ni-shape__hidden',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/kit/shapes.css',
    where: '.ni-shape__right',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/kit/shapes.css',
    where: '.ni-shape__side-mark',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/kit/Stepper.tsx',
    where: 'PlusMinus',
    category: 'maths',
    reason: 'relation, plus / minus signs and arrows that show a direction of counting',
  },
  {
    file: 'packages/ui/src/widgets/make-change/make-change.css',
    where: '.ni-mchange__axis',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/make-change/make-change.css',
    where: '.ni-mchange__leader',
    category: 'maths',
    reason: 'rulers, lengths, gauges, wires and leader lines: measured or counted',
  },
  {
    file: 'packages/ui/src/widgets/make-change/make-change.css',
    where: '.ni-mchange__tick',
    category: 'maths',
    reason: 'ticks, axes, clock faces and hands: read as numbers',
  },
  {
    file: 'packages/ui/src/widgets/make-set/make-set.css',
    where: '.ni-mset__pile[data-kind="away"]',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/measure-length/measure-length.css',
    where: '.ni-mlen__start',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/measure-length/measure-length.css',
    where: '.ni-mlen__start-mark',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/measure-length/measure-length.css',
    where: '.ni-mlen__start-mark::after',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/number-line-jump/number-line-jump.css',
    where: '.ni-nlj__dialicon',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/number-line-jump/NumberLineJumpWidget.tsx',
    where: 'HopArrow',
    category: 'maths',
    reason: 'relation, plus / minus signs and arrows that show a direction of counting',
  },
  {
    file: 'packages/ui/src/widgets/number-line-place/number-line-place.css',
    where: '.ni-nlp__bench circle',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/number-line-place/number-line-place.css',
    where: '.ni-nlp__bench line',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/number-line-place/number-line-place.css',
    where: '.ni-nlp__benchmark line',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/number-line-place/number-line-place.css',
    where: '.ni-nlp__flag[data-orient="v"] .ni-nlp__pin',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/number-line-place/number-line-place.css',
    where: '.ni-nlp__pin',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/number-line-place/number-line-place.css',
    where: '.ni-nlp__tube',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/number-line-place/number-line-place.css',
    where: '.ni-nlp__zoom line',
    category: 'maths',
    reason: "a number line's pins, benchmarks, zoom and flags",
  },
  {
    file: 'packages/ui/src/widgets/pattern-extend/pattern-extend.css',
    where: '.ni-pattern__blank',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/pattern-extend/pattern-extend.css',
    where: '.ni-pattern__tcell.ni-pattern__blank[data-empty="true"]',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/pattern-extend/PatternExtendWidget.tsx',
    where: 'PatternExtendWidget',
    category: 'maths',
    reason: "the rule's jump arrow: a direction of counting",
  },
  {
    file: 'packages/ui/src/widgets/perimeter-walk/perimeter-walk.css',
    where: '.ni-pwalk__grip-link polyline',
    category: 'maths',
    reason: 'rulers, lengths, gauges, wires and leader lines: measured or counted',
  },
  {
    file: 'packages/ui/src/widgets/perimeter-walk/perimeter-walk.css',
    where: '.ni-pwalk__ref-rect',
    category: 'maths',
    reason: 'rulers, lengths, gauges, wires and leader lines: measured or counted',
  },
  {
    file: 'packages/ui/src/widgets/perimeter-walk/perimeter-walk.css',
    where: '.ni-pwalk__ref-squares line',
    category: 'maths',
    reason: 'rulers, lengths, gauges, wires and leader lines: measured or counted',
  },
  {
    file: 'packages/ui/src/widgets/perimeter-walk/perimeter-walk.css',
    where: '.ni-pwalk__yours',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/puzzle-grid/puzzle-grid.css',
    where: '.ni-pz__arrow',
    category: 'maths',
    reason: 'relation, plus / minus signs and arrows that show a direction of counting',
  },
  {
    file: 'packages/ui/src/widgets/puzzle-grid/puzzle-grid.css',
    where: '.ni-pz__cell[data-kind="empty"]',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/puzzle-grid/puzzle-grid.css',
    where: '.ni-pz__outline-edge',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/shape-compose/shape-compose.css',
    where: '.ni-scomp__outline',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/shape-compose/shape-compose.css',
    where: '.ni-scomp__scene[data-tier="pictorial"] .ni-scomp__shadow',
    category: 'maths',
    reason:
      'shape sides, corners, marks, outlines and cut / gap lines (geometry read by the child)',
  },
  {
    file: 'packages/ui/src/widgets/shape-compose/shape-compose.css',
    where: '.ni-scomp__start',
    category: 'maths',
    reason: 'the empty / open dashed state: "something goes here" (or a dashed half / start line)',
  },
  {
    file: 'packages/ui/src/widgets/story-problem/story-problem.css',
    where: '.ni-story__bar',
    category: 'maths',
    reason: 'bar-model pieces, braces and part lines; the fraction bar; the expression blank',
  },
  {
    file: 'packages/ui/src/widgets/story-problem/story-problem.css',
    where: '.ni-story__counters[data-frames="true"] .ni-story__place',
    category: 'maths',
    reason: 'bar-model pieces, braces and part lines; the fraction bar; the expression blank',
  },
  {
    file: 'packages/ui/src/widgets/story-problem/story-problem.css',
    where: '.ni-story__part + .ni-story__part',
    category: 'maths',
    reason: 'bar-model pieces, braces and part lines; the fraction bar; the expression blank',
  },
  {
    file: 'packages/ui/src/widgets/story-problem/StoryProblemWidget.tsx',
    where: 'BoardIcon',
    category: 'maths',
    reason: 'relation, plus / minus signs and arrows that show a direction of counting',
  },
  // ---------- State rings: the app's focus ring and picked ring (and their local copies), the guide's counting marks, drop-target and disabled states. Ink because they must read on every surface (>= 3:1) and never by colour alone.
  {
    file: 'apps/web/src/app/picker/PicturePad.tsx',
    where: 'PicturePad',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'apps/web/src/app/picker/ProfilePicker.tsx',
    where: 'ProfileCard',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'apps/web/src/app/WelcomePage.tsx',
    where: 'ChoiceCard',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'apps/web/src/island/building/BuildSheet.tsx',
    where: 'Card',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'apps/web/src/island/building/PlotTargets.tsx',
    where: 'PlotTargets',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'apps/web/src/island/decorate/DecorTray.tsx',
    where: 'DecorTray',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'apps/web/src/island/IslandHub.tsx',
    where: 'IslandHub',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'apps/web/src/island/naming/NameSheet.tsx',
    where: 'NameSheet',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'apps/web/src/styles.css',
    where: ':focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/styles/primitives.css',
    where: '.ni-btn:focus-visible, .ni-btn[data-preview="focus"]',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/styles/primitives.css',
    where: '.ni-btn[aria-pressed="true"], .ni-btn[aria-pressed="true"]:active:not(:disabled)',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/styles/primitives.css',
    where: '.ni-guide-card:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/styles/primitives.css',
    where:
      '.ni-iconbtn[aria-pressed="true"]:focus-visible, .ni-iconbtn[aria-pressed="true"][data-preview="focus"]',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/styles/primitives.css',
    where: '.ni-root :focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/styles/primitives.css',
    where: '[data-place-item][data-selected="true"]',
    category: 'state-ring',
    reason: 'picked up: the app picked ring',
  },
  {
    file: 'packages/ui/src/styles/primitives.css',
    where: '[data-place-item][data-selected="true"]:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-build/base-ten-build.css',
    where: '.ni-btb__board:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-build/base-ten-build.css',
    where: '.ni-btb__exact:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-build/base-ten-build.css',
    where: '.ni-btb__piece:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-build/base-ten-build.css',
    where: '.ni-btb__piece[data-counted="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/base-ten-build/base-ten-build.css',
    where: '.ni-btb__pile:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-build/base-ten-build.css',
    where: '.ni-btb__traypad:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-trade/base-ten-trade.css',
    where: '.ni-btt__grab[data-selected="true"] > .ni-btt__piece',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/clock-set/clock-set.css',
    where: '.ni-cset__handbtn[data-selected="true"]',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/coin-count/coin-count.css',
    where: '.ni-ccount__piece[data-marked="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/compare-length/compare-length.css',
    where: '.ni-clen__obj:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/compare-length/compare-length.css',
    where: '.ni-clen__ring--picked',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/compare/compare.css',
    where: '.ni-cmp__obj[aria-pressed="true"]',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/compare/compare.css',
    where: '.ni-cmp__obj[aria-pressed="true"]:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/compare/compare.css',
    where: '.ni-cmp__sym[data-chosen="true"]',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/equal-groups/equal-groups.css',
    where: '.ni-egw__pad:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/equal-groups/equal-groups.css',
    where: '.ni-egw__sprite[data-flash="true"], .ni-egw__group--flash',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/equal-groups/equal-groups.css',
    where: '.ni-egw__supplypad:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/equal-share/equal-share.css',
    where:
      '[data-flash="true"].ni-esw__item, .ni-esw__rec[data-flash="true"] > .ni-esw__zone, .ni-esw__basket[data-flash="true"], .ni-esw__nest[data-flash="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/expanded-form/expanded-form.css',
    where: '.ni-efw__nd[data-ringed="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/fraction-cut/fraction-cut.css',
    where: '.ni-fcut__knife[aria-pressed="true"]',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/fraction-cut/fraction-cut.css',
    where: '.ni-fcut__part:focus-visible, .ni-fcut__part[data-armed="true"]',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/hundred-chart/hundred-chart.css',
    where: '.ni-hc__cell[data-active="true"]',
    category: 'state-ring',
    reason: 'the chart cell the child is on / started from / picked',
  },
  {
    file: 'packages/ui/src/widgets/hundred-chart/hundred-chart.css',
    where: '.ni-hc__cell[data-selected="true"]',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/hundred-chart/hundred-chart.css',
    where: '.ni-hc__cell[data-selected="true"]:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/hundred-chart/hundred-chart.css',
    where: '.ni-hc__cell[data-start="true"]',
    category: 'state-ring',
    reason: 'the chart cell the child is on / started from / picked',
  },
  {
    file: 'packages/ui/src/widgets/hundred-chart/hundred-chart.css',
    where: '.ni-hc__chart[data-cells="type"] .ni-hc__cell[data-active="true"]',
    category: 'state-ring',
    reason: 'the chart cell the child is on / started from / picked',
  },
  {
    file: 'packages/ui/src/widgets/hundred-chart/hundred-chart.css',
    where: '.ni-hc__chart[data-cells="type"] .ni-hc__cell[data-start="true"]',
    category: 'state-ring',
    reason: 'the chart cell the child is on / started from / picked',
  },
  {
    file: 'packages/ui/src/widgets/hundred-chart/hundred-chart.css',
    where: '.ni-hc__markicon',
    category: 'state-ring',
    reason: 'the picture of the mark a picked cell wears (the picked ring itself)',
  },
  {
    file: 'packages/ui/src/widgets/hundred-chart/hundred-chart.css',
    where: '.ni-hc__step:disabled, .ni-hc__mark:disabled',
    category: 'state-ring',
    reason: 'disabled: the app unlifted piece (dashed ink-soft edge, >= 3:1)',
  },
  {
    file: 'packages/ui/src/widgets/kit/box-entry.css',
    where: '.ni-boxentry__box--active',
    category: 'state-ring',
    reason:
      'the expression box being typed into: its ink ring is the shared box-entry active state',
  },
  {
    file: 'packages/ui/src/widgets/kit/fraction.css',
    where: '.ni-fentry__key:disabled',
    category: 'state-ring',
    reason: 'disabled: the app unlifted piece (dashed ink-soft edge, >= 3:1)',
  },
  {
    file: 'packages/ui/src/widgets/kit/kit.css',
    where: '.ni-objects__item[data-marked="true"]::before',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/kit/kit.css',
    where: '.ni-pad__key:disabled',
    category: 'state-ring',
    reason: 'disabled: the app unlifted piece (dashed ink-soft edge, >= 3:1)',
  },
  {
    file: 'packages/ui/src/widgets/kit/kit.css',
    where: '.ni-pick[data-selected="true"]',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/measure-length/measure-length.css',
    where: '.ni-mlen__laid[data-marked="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/measure-length/measure-length.css',
    where: '.ni-mlen__ruler:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/measure-length/measure-length.css',
    where: '.ni-mlen__undo:disabled',
    category: 'state-ring',
    reason: 'disabled: the app unlifted piece (dashed ink-soft edge, >= 3:1)',
  },
  {
    file: 'packages/ui/src/widgets/number-bond/number-bond.css',
    where: '.ni-bondw__badge:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/number-bond/number-bond.css',
    where: '.ni-bondw__circle:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/number-bond/number-bond.css',
    where: '.ni-bondw__counter:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/number-bond/number-bond.css',
    where: '.ni-bondw__grab:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/number-line-jump/number-line-jump.css',
    where: '.ni-nlj__sign[aria-pressed="true"]',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/number-line-jump/number-line-jump.css',
    where: '.ni-nlj__stone[data-here="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/number-line-place/number-line-place.css',
    where: '.ni-nlp__marker.ni-draggable[data-selected="true"]',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/number-line-place/number-line-place.css',
    where: '.ni-nlp__sign-toggle[aria-pressed="true"]',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/order/order.css',
    where:
      '.ni-ord__pad.ni-drop-target:focus-visible, .ni-ord__pad.ni-drop-target[data-armed="true"]:focus',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/pattern-extend/pattern-extend.css',
    where: '.ni-pattern__cell[data-core]',
    category: 'state-ring',
    reason: 'the pattern core / the cell about to be placed (state marks kept by slice 10)',
  },
  {
    file: 'packages/ui/src/widgets/pattern-extend/pattern-extend.css',
    where: '.ni-pattern__cell[data-pending="true"]',
    category: 'state-ring',
    reason: 'the pattern core / the cell about to be placed (state marks kept by slice 10)',
  },
  {
    file: 'packages/ui/src/widgets/perimeter-walk/perimeter-walk.css',
    where: '.ni-pwalk__grid-board:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/perimeter-walk/perimeter-walk.css',
    where: '.ni-pwalk__label--walked',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/puzzle-grid/puzzle-grid.css',
    where: '.ni-pz .ni-pz__card[data-spent="true"]',
    category: 'state-ring',
    reason: 'disabled: the app unlifted piece (dashed ink-soft edge, >= 3:1)',
  },
  {
    file: 'packages/ui/src/widgets/puzzle-grid/puzzle-grid.css',
    where: '.ni-pz__cell[data-current="true"]',
    category: 'state-ring',
    reason: 'the puzzle cell being filled',
  },
  {
    file: 'packages/ui/src/widgets/rekenrek/rekenrek.css',
    where: '.ni-rk__bead[data-lit="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/rekenrek/rekenrek.css',
    where: '.ni-rk__row:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/shape-compose/shape-compose.css',
    where: '.ni-scomp .ni-scomp__undo:disabled, .ni-scomp .ni-scomp__rotate:disabled',
    category: 'state-ring',
    reason: 'disabled: the app unlifted piece (dashed ink-soft edge, >= 3:1)',
  },
  {
    file: 'packages/ui/src/widgets/shape-compose/shape-compose.css',
    where: '.ni-scomp__piece[data-marked="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/shape-sort/shape-sort.css',
    where: '.ni-ssort__card--lit',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/shape-sort/shape-sort.css',
    where: '.ni-ssort__card:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  {
    file: 'packages/ui/src/widgets/shape-sort/shape-sort.css',
    where: '.ni-ssort__card[aria-pressed="true"]',
    category: 'state-ring',
    reason: 'picked / on: the app picked look (an ink ring, not colour alone)',
  },
  {
    file: 'packages/ui/src/widgets/story-problem/story-problem.css',
    where: '.ni-story__line[data-marked="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/tap-count/tap-count.css',
    where: '.ni-tapc__dot[data-latest="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/tap-count/tap-count.css',
    where: '.ni-tapc__obj[data-ringed="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/tenframe-fill/tenframe-fill.css',
    where: '.ni-tf [data-counting="true"]',
    category: 'state-ring',
    reason: "the guide's counting / showing mark on what it counts (a demo or look-again state)",
  },
  {
    file: 'packages/ui/src/widgets/tenframe-fill/tenframe-fill.css',
    where: '.ni-tf__pad.ni-drop-target[data-armed="true"]',
    category: 'state-ring',
    reason: 'drop target armed / under the finger: the drop-target state ring',
  },
  {
    file: 'packages/ui/src/widgets/tenframe-fill/tenframe-fill.css',
    where: '.ni-tf__pad.ni-drop-target[data-over="true"]',
    category: 'state-ring',
    reason: 'drop target armed / under the finger: the drop-target state ring',
  },
  {
    file: 'packages/ui/src/widgets/tenframe-fill/tenframe-fill.css',
    where:
      '.ni-tf__shade:focus-visible, .ni-tf__placed:focus-visible, .ni-tf__counter:focus-visible, .ni-tf__mini:focus-visible',
    category: 'state-ring',
    reason: 'keyboard focus: the app focus ring (4 px ink, clear of the control)',
  },
  // ---------- Control glyphs: the drawn sign on a control, ink because it is read like a letter; the control around it is felt. Never an ink outline around a filled shape.
  {
    file: 'apps/web/src/workshops/play/PlayScreen.tsx',
    where: 'LookAgainIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/primitives/icons.tsx',
    where: 'ArrowIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/primitives/icons.tsx',
    where: 'BackIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/primitives/icons.tsx',
    where: 'CheckIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/primitives/icons.tsx',
    where: 'CloseIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/primitives/icons.tsx',
    where: 'LightbulbIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/balance/art.tsx',
    where: 'PanButtonIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/bar-graph-build/BarGraphBuildWidget.tsx',
    where: 'MarkIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/bar-graph-build/BarGraphBuildWidget.tsx',
    where: 'TakeBackIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-build/BaseTenBuildWidget.tsx',
    where: 'ReturnIcon',
    category: 'control-glyph',
    reason: 'the arrow on the put-back control',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-build/pieces.tsx',
    where: 'TradeIcon',
    category: 'control-glyph',
    reason: 'the arrows on the trade control',
  },
  {
    file: 'packages/ui/src/widgets/compare/CompareWidget.tsx',
    where: 'Thumb',
    category: 'control-glyph',
    reason: 'the thumb on a yes / no choice, read like a letter',
  },
  {
    file: 'packages/ui/src/widgets/equal-share/art.tsx',
    where: 'AskEachIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/equal-share/art.tsx',
    where: 'AskEvenOddIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/equal-share/art.tsx',
    where: 'AskFairIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/equal-share/art.tsx',
    where: 'BasketIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/equal-share/art.tsx',
    where: 'EvenIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/equal-share/art.tsx',
    where: 'GoRoundIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/equal-share/art.tsx',
    where: 'OddIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/equal-share/art.tsx',
    where: 'PebblingIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/equal-share/art.tsx',
    where: 'UnequalIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/measure-length/MeasureLengthWidget.tsx',
    where: 'UndoIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/number-line-jump/NumberLineJumpWidget.tsx',
    where: 'UndoIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/perimeter-walk/PerimeterWalkWidget.tsx',
    where: 'Stepper',
    category: 'control-glyph',
    reason: "the grip's direction arrows (its ring is navy)",
  },
  {
    file: 'packages/ui/src/widgets/shape-compose/FillOutline.tsx',
    where: 'TurnIcon',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  {
    file: 'packages/ui/src/widgets/shape-compose/shared.tsx',
    where: 'UndoButton',
    category: 'control-glyph',
    reason: 'the drawn sign on a control, read like a letter; the control around it is felt',
  },
  // ---------- Picture detail: a small ink mark INSIDE a felt picture that the felt look itself uses (a bead eye, a sewn mouth, a seam, a string, a pole). Never an ink outline around a filled shape.
  {
    file: 'apps/web/src/app/picker/ChildAvatar.tsx',
    where: 'ChildAvatar',
    category: 'picture-detail',
    reason: "the hair's own colour darkened (35% toward ink): a same-hue edge, not an ink line",
  },
  {
    file: 'packages/ui/src/art/characters/parts.tsx',
    where: 'Smile',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
  {
    file: 'packages/ui/src/art/characters/species.tsx',
    where: 'Seal',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
  {
    file: 'packages/ui/src/art/characters/species.tsx',
    where: 'Turtle',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
  {
    file: 'packages/ui/src/art/island/RoadStone.tsx',
    where: 'TenFlag',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
  {
    file: 'packages/ui/src/art/materials/MaterialIcons.tsx',
    where: 'BeamIcon',
    category: 'picture-detail',
    reason: 'the grain lines inside the beam picture',
  },
  {
    file: 'packages/ui/src/art/materials/MaterialIcons.tsx',
    where: 'TicketIcon',
    category: 'picture-detail',
    reason: 'a seam line inside the ticket picture',
  },
  {
    file: 'packages/ui/src/widgets/balance/art.tsx',
    where: 'ChoiceArt',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
  {
    file: 'packages/ui/src/widgets/base-ten-trade/BaseTenTradeWidget.tsx',
    where: 'NestArt',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
  {
    file: 'packages/ui/src/widgets/compare-length/CompareLengthWidget.tsx',
    where: 'SpoolIcon',
    category: 'picture-detail',
    reason: 'the thread wound on the spool',
  },
  {
    file: 'packages/ui/src/widgets/dot-flash/DotFlashWidget.tsx',
    where: 'ClosedEye',
    category: 'picture-detail',
    reason: 'the sleeping eye sewn on the cover cloth',
  },
  {
    file: 'packages/ui/src/widgets/equal-groups/art.tsx',
    where: 'BucketArt',
    category: 'picture-detail',
    reason: "the bucket's handle",
  },
  {
    file: 'packages/ui/src/widgets/equal-share/art.tsx',
    where: 'Shares',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
  {
    file: 'packages/ui/src/widgets/kit/sprites.tsx',
    where: 'balloon',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
  {
    file: 'packages/ui/src/widgets/kit/sprites.tsx',
    where: 'fishingRod',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
  {
    file: 'packages/ui/src/widgets/kit/sprites.tsx',
    where: 'kite',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
  {
    file: 'packages/ui/src/widgets/order/OrderWidget.tsx',
    where: 'PinIcon',
    category: 'picture-detail',
    reason: "the push pin's point (its head has a same-hue edge)",
  },
  {
    file: 'packages/ui/src/widgets/pattern-extend/PatternExtendWidget.tsx',
    where: 'MachineArt',
    category: 'picture-detail',
    reason: "the pattern machine's arrow and seams (kept by slice 10)",
  },
  {
    file: 'packages/ui/src/widgets/puzzle-grid/art.tsx',
    where: 'PieceArt',
    category: 'picture-detail',
    reason: 'a small ink mark inside a felt picture: an eye, mouth, seam, string or pole',
  },
];

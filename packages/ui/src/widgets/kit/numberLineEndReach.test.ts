// A line's end reach (#17, PV.22.t2's "1,000,000"): the axis and a widget's frame reach 24 px past
// an end tick, unless that tick's numeral would pass the frame by more than
// END_NUMERAL_OVERHANG_LIMIT; then both make room for it. Shipped lines (overhangs up to 20 px) draw
// exactly as before.

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  END_NUMERAL_AIR,
  END_NUMERAL_OVERHANG_LIMIT,
  LINE_END_INSET,
  lineEndReach,
  lineEndReachForWidth,
  NumberLineView,
  numeralDrawnWidth,
} from './NumberLineView';

const TODAY = { arrow: LINE_END_INSET, frame: LINE_END_INSET };
/** A numeral this wide passes the frame by exactly the limit. */
const AT_LIMIT = 2 * (LINE_END_INSET + END_NUMERAL_OVERHANG_LIMIT);

describe('lineEndReach', () => {
  it('keeps 24 px under and at the limit, and makes room just over it', () => {
    expect(lineEndReachForWidth(0)).toEqual(TODAY);
    expect(lineEndReachForWidth(AT_LIMIT - 2)).toEqual(TODAY);
    expect(lineEndReachForWidth(AT_LIMIT)).toEqual(TODAY);
    const over = lineEndReachForWidth(AT_LIMIT + 2);
    // The numeral's edge sits END_NUMERAL_AIR inside the frame, and so does the end cap's tip
    // (6 px past the axis end).
    expect(over.frame).toBe((AT_LIMIT + 2) / 2 + END_NUMERAL_AIR);
    expect(over.arrow + 6 + END_NUMERAL_AIR).toBe(over.frame);
  });

  it('leaves every end numeral of a shipped line as it is, and makes room for 1,000,000', () => {
    // The widest shipped end numerals (0 … 1000, 0 … 100, −10 … 10, 250 … 450).
    for (const n of ['1000', '100', '−10', '450', '105']) expect(lineEndReach(n), n).toEqual(TODAY);
    expect(lineEndReach(null)).toEqual(TODAY);
    const million = lineEndReach('1,000,000');
    expect(million.frame - numeralDrawnWidth('1,000,000') / 2).toBe(END_NUMERAL_AIR);
    expect(million.arrow).toBeGreaterThan(LINE_END_INSET);
  });
});

describe('NumberLineView endReach, each end', () => {
  const axis = (endReach?: readonly [number, number]) => {
    const html = renderToStaticMarkup(
      createElement(NumberLineView, {
        min: 0,
        max: 10,
        ticksEvery: 1,
        labelsEvery: 5,
        width: 600,
        pad: 100,
        ...(endReach ? { endReach } : {}),
      }),
    );
    const m = /class="ni-numberline__axis" x1="([\d.]+)" x2="([\d.]+)"/.exec(html);
    if (!m) throw new Error('no axis');
    return [Number(m[1]), Number(m[2])];
  };

  it('draws the axis 24 px past each end tick by default, as before', () => {
    expect(axis()).toEqual([100 - 24, 600 - 100 + 24]);
  });

  it('reaches further at whichever end is given more room', () => {
    expect(axis([80, LINE_END_INSET])).toEqual([100 - 80, 600 - 100 + 24]);
    expect(axis([LINE_END_INSET, 80])).toEqual([100 - 24, 600 - 100 + 80]);
  });
});

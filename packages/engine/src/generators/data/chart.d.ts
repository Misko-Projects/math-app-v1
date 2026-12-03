import type { GeneratorDef } from '../types';
/** The most pictures (a half counts as one) or axis steps a scaled category draws (K02 s6c). */
export declare const SCALED_UNITS_MAX = 10;
/**
 * The most gridline steps a scaled bar reaches (K02 s6c): eight, so the axis tops out at eight
 * steps (labels every second line) and gridlines stay at least 22 px apart at 960 × 600; nine or
 * ten steps would round the axis up to ten, about 20 px apart.
 */
export declare const SCALED_BAR_STEPS_MAX = 8;
/**
 * A bar the child builds at a scale reaches at most six steps: the build board is shorter than the
 * read board (its supply and data take room), and eight steps draw gridlines 21.6 px apart there.
 */
export declare const SCALED_BUILD_BAR_STEPS_MAX = 6;
export declare const dataChart: GeneratorDef;
//# sourceMappingURL=chart.d.ts.map
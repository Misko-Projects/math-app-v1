// Generator registry (03 §5.3): one line per generator, so parallel PRs rarely conflict.
// E01 registers the five reference generators; K01 adds every other K–1 generator, K02 the rest.

import type { GeneratorId } from '@number-island/shared';
import { addsubFacts } from './addsub/facts';
import { addsubThree } from './addsub/three';
import { algBalance } from './alg/balance';
import { algFunction } from './alg/function';
import { bondParts } from './bond/parts';
import { compareNumbers } from './compare/numbers';
import { compareSets } from './compare/sets';
import { countOrdinal } from './count/ordinal';
import { countSequence } from './count/sequence';
import { countSet } from './count/set';
import { dataChart } from './data/chart';
import { dataLineplot } from './data/lineplot';
import { dataSort } from './data/sort';
import { decPlace } from './dec/place';
import { divShare } from './div/share';
import { equalityEq } from './equality/eq';
import { estimateQuantity } from './estimate/quantity';
import { fracCompare } from './frac/compare';
import { fracEquiv } from './frac/equiv';
import { fracLine } from './frac/line';
import { fracPartition } from './frac/partition';
import { fracShares } from './frac/shares';
import { geoCompose } from './geo/compose';
import { geoDraw } from './geo/draw';
import { geoIdentify } from './geo/identify';
import { geoPartition } from './geo/partition';
import { geoPosition } from './geo/position';
import { mdaAddSub } from './mda/addsub';
import { meaArea } from './mea/area';
import { meaLength } from './mea/length';
import { meaMassVolume } from './mea/massvolume';
import { meaPerimeter } from './mea/perimeter';
import { moneyCoins } from './money/coins';
import { mulFacts } from './mul/facts';
import { mulGroups } from './mul/groups';
import { mulMultidigit } from './mul/multidigit';
import { mulTens } from './mul/tens';
import { numberlinePlace } from './numberline/place';
import { parityEvenOdd } from './parity/evenodd';
import { patternGrow } from './pattern/grow';
import { patternRepeat } from './pattern/repeat';
import { puzzleGrid } from './puzzle/grid';
import { pvEstimate } from './pv/estimate';
import { pvNumber } from './pv/number';
import { pvRegroup } from './pv/regroup';
import { pvRound } from './pv/round';
import { pvTenMore } from './pv/tenmore';
import { storyAddsub } from './story/addsub';
import { storyMuldiv } from './story/muldiv';
import { storyTwostep } from './story/twostep';
import { subitizeFlash } from './subitize/flash';
import { timeClock } from './time/clock';
import { timeElapsed } from './time/elapsed';
import { timeSequence } from './time/sequence';
import type { GeneratorDef } from './types';

/** Found by `pnpm bundle-size` to prove this module is not in the initial JS (02 §6a, #95). */
export const GENERATORS_CHUNK_MARK = 'number-island:item-core/generators';

const GENERATORS: GeneratorDef[] = [
  countSet,
  countSequence,
  subitizeFlash,
  bondParts,
  addsubFacts,
  geoIdentify,
  geoCompose,
  geoPosition,
  geoDraw,
  meaArea,
  meaLength,
  meaMassVolume,
  meaPerimeter,
  countOrdinal,
  pvNumber,
  compareSets,
  compareNumbers,
  numberlinePlace,
  estimateQuantity,
  divShare, // K01 sharing and fractions (MUL.12, FRA.07)
  fracPartition, // K01 fractions (FRA.01, FRA.07)
  fracCompare, // K01 fractions (FRA.08)
  fracLine, // K02 fractions on the number line (FRA.04, FRA.10–12)
  fracEquiv, // K02 (#17) slice 5c: equivalent fractions (FRA.05, FRA.17)
  timeClock, // K01 time
  moneyCoins, // K02 money (MON.01, MON.02, MON.04–MON.06, MON.08)
  timeSequence, // K01 time
  timeElapsed, // K02 slice 6b time (TIM.06, TIM.07)
  dataSort, // K01 data (DAT.01, DAT.10)
  dataChart, // K01 data (DAT.02, DAT.09); K02 builds and questions (DAT.04, DAT.05)
  dataLineplot, // K02 line plots (DAT.03, planned: no shipped template yet)
  patternRepeat, // K01 patterns (ALG.01, ALG.04)
  patternGrow, // K01 patterns (ALG.02)
  algFunction, // K02 (#17) slice 4c-2: input–output machines (ALG.09)
  algBalance, // K02 (#17) slice 6h: balance riddles with two kinds of things (PUZ.05)
  fracShares, // K02 (#17) slice 4c-2: equal shares that look different (FRA.16)
  puzzleGrid, // K01 puzzles (PUZ.01, PUZ.02, CPS.06)
  // K01 (#11): place value and two-digit addition and subtraction
  pvRegroup,
  pvTenMore,
  pvRound, // K02 (#17) rounding (PV.08, PV.18, CMP.12)
  pvEstimate, // K02 (#17) slice 2b: estimate by rounding (PV.19)
  mdaAddSub,
  equalityEq,
  storyAddsub,
  storyTwostep, // K02 (#17) slice 4d: two-step stories (MDA.19; × and ÷ for MDA.20, slice 6f)
  storyMuldiv, // K02 (#17) slice 6f: measurement and area stories with × and ÷ (MUL.23)
  addsubThree,
  // K02 (#17) slice 3a: equal groups, arrays, even and odd, rectangles in rows and columns
  mulFacts,
  mulGroups,
  mulMultidigit, // K02 (#17) slice 7b: many digits times one digit (MUL.19, MUL.20)
  decPlace, // K02 (#17) slice 7c: tenths and hundredths (DEC.01–DEC.03)
  mulTens,
  parityEvenOdd,
  geoPartition,
];

const BY_ID = new Map<GeneratorId, GeneratorDef>(GENERATORS.map((g) => [g.id, g]));
if (BY_ID.size !== GENERATORS.length) throw new Error('duplicate generator id in the registry');

export const registry = {
  get(id: GeneratorId): GeneratorDef | undefined {
    return BY_ID.get(id);
  },
  ids(): GeneratorId[] {
    return [...BY_ID.keys()].sort();
  },
  all(): GeneratorDef[] {
    return [...GENERATORS];
  },
};

export type { BuildContext, GeneratorDef, GeneratorOutput, ParamDecl } from './types';
export { GenerationError } from './types';

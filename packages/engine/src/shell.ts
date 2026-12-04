// @number-island/engine/shell: what an app needs at startup (02 §6a, #95): the skill graph, the
// event folds, the learner model, the seeded RNG and the engine parameters. It imports no
// generator, state checker, misconception rule or format model, so a bundler keeps those out of
// the initial JS. Everything here is also exported by the full entry, `@number-island/engine`.
//
// The learner model needs the item core (`item-core.ts`): load the full entry, for example with
// `await import('@number-island/engine')`, before folding learner state or building a model.

export * from './folds';
export {
  type ItemCore,
  ItemCoreNotLoadedError,
  itemCoreLoaded,
} from './item-core';
export * from './learner';
// A number-line item's answer from its widget alone (a workshop shows how close an answer came,
// #28 W4): a pure function of the config; `line.ts` imports only types, no generator.
export { numberLineAnswer } from './generators/numberline/line';
export { DAY_MS, type EngineParams, PARAMS } from './params';
export { createRng, fnv1a32, type Rng } from './rng';
export * from './signals';

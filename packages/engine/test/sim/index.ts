// The parts of the simulated-learner harness (04 §8) that the island benchmark (`apps/web/benchmark`)
// shares: the synthetic child, the simulated time costs and the choice count its guesses need.
// Test support, exported as `@number-island/engine/sim`; the app never imports it.

export { choiceOptions } from '../../src/testing/properties';
export { choiceCount } from './content';
export {
  createLearner,
  type LearnerProfile,
  PROFILES,
  type ProbeItem,
  type SimLearner,
} from './learner';
export { TIMING } from './runner';

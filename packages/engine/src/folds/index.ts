// 02 §4.3 projections: island, inventory, collection and weekly goals (the learner fold is in
// ../learner). Each has `initX`, the incremental `applyXEvent` and the full `foldX`; folding the
// events one by one in ts/id order equals the full fold.

export {
  applyCollectionEvent,
  type EngineCollectionState,
  foldCollection,
  initCollection,
} from './collection';
export { FESTIVAL_ITEMS } from './festival';
export {
  applyGoalsEvent,
  DEFAULT_WEEKLY_GOAL,
  type EngineWeeklyGoalState,
  foldGoals,
  type GoalSettings,
  type GoalShell,
  initGoals,
  weekMet,
} from './goals';
export { applyInventoryEvent, foldInventory, initInventory, makersFor } from './inventory';
export {
  applyIslandEvent,
  type DisplacedPlacement,
  displacedPlacements,
  type EngineIslandState,
  foldIsland,
  initIsland,
  islandFacts,
} from './island';
export { type UnappliedMove, unappliedMoves } from './moves';
export {
  compareEvents,
  comparePositions,
  eventTime,
  isEvent,
  positionOf,
  sameId,
  sortEvents,
} from './order';
export {
  actorOf,
  childKey,
  countedGiftOpenings,
  tombstonedChildren,
  withoutDeletedChildren,
} from './tombstones';
export { evaluateUnlock, type UnlockFacts } from './unlock';

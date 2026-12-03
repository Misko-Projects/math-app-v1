import type { SortRule } from '@number-island/shared';
import type { StateChecker } from './types';
type Props = Readonly<Record<string, unknown>>;
/** 03 §5.5 SortRule over a card's flat props (`shape`, ShapeProps fields, object props). */
export declare function ruleMatches(rule: SortRule, props: Props): boolean;
export declare const sortByRule: StateChecker;
export {};
//# sourceMappingURL=sort.byRule.d.ts.map
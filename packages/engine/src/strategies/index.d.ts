import type { GeneratedItem, ResponseValue, StrategyId } from '@number-island/shared';
import type { ProcessMeta } from '../misconceptions/rules';
/**
 * Desirable strategies a correct response shows (03 §5.7), in `STRATEGY_IDS` order; [] for an
 * incorrect response or a skip. Pure and deterministic. The TaskRunner may replace
 * `fb.correct.*` with `fb.praise.<name>` for the first one.
 */
export declare function detectStrategies(item: GeneratedItem, r: ResponseValue, meta: ProcessMeta): StrategyId[];
//# sourceMappingURL=index.d.ts.map
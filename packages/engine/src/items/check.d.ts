import type { AnswerSpec, CheckResult, GeneratedItem, MisconceptionId, NarrationKey, ResponseValue } from '@number-island/shared';
import { type ProcessMeta } from '../misconceptions';
/** Whether the response kind is the one the answer expects (03 §5.1 compatibility). */
export declare function compatible(answer: AnswerSpec, r: ResponseValue): boolean;
/** 03 §5.7 `matches` by answer kind. */
export declare function matches(answer: AnswerSpec, r: ResponseValue): boolean;
/**
 * The retry line of a wrong answer that no misconception explains: `fb.<format>.retry`, except
 * that an order item's line fits its order (PR #84 review). A descending order finds the biggest
 * first (`fb.order.retry-desc`), and some generators have their own line.
 */
export declare function retryFeedback(item: GeneratedItem): NarrationKey;
/**
 * The retry line for this response: a design rectangle that is the one to make a different one
 * from, turned (or not), gets "turning it does not make a new rectangle" (MEA.14; #17 slice 6a),
 * never a misconception; every other wrong answer gets the item's retry line.
 */
export declare function retryFeedbackFor(item: GeneratedItem, r: ResponseValue): NarrationKey;
export declare function checkResponse(item: GeneratedItem, r: ResponseValue): CheckResult;
/**
 * Process misconceptions (02 §5.2, 03 §5.7): rules that read the interaction trace and latency.
 * They may tag a correct response. The runner merges these with checkResponse's ids.
 */
export declare function detectProcessMisconceptions(item: GeneratedItem, r: ResponseValue, meta: ProcessMeta): MisconceptionId[];
//# sourceMappingURL=check.d.ts.map
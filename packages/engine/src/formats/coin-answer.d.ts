import type { AnswerSpec, WidgetConfigOf } from '@number-island/shared';
type PayConfig = WidgetConfigOf<'coin-pay'>;
type ChangeConfig = WidgetConfigOf<'make-change'>;
type CoinConfig = PayConfig | ChangeConfig;
/** The answer a coin item's config implies: the one its item must carry. */
export declare function coinAnswerSpec(c: CoinConfig): Extract<AnswerSpec, {
    kind: 'state';
}>;
/**
 * What is wrong with a coin item's answer, as messages (none when it is the answer its config
 * implies): the checker, the amount, the purse (never left out, never another one) and the ways
 * found must all be the config's, so the widget and Check judge a tray alike.
 */
export declare function coinAnswerIssues(c: CoinConfig, answer: AnswerSpec): string[];
export {};
//# sourceMappingURL=coin-answer.d.ts.map
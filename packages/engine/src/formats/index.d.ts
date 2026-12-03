import type { AnswerSpec, ItemFormat, WidgetConfig } from '@number-island/shared';
import type { FormatModel, FormatState } from './types';
export declare function formatModel<F extends ItemFormat>(format: F): FormatModel<F, FormatState<F>> | undefined;
export declare function formatModels(): ItemFormat[];
/** 03 §5.4 `FORMAT_FEATURES[format][feature].weight`. Formats without a model have none yet. */
export declare function formatFeatures(format: ItemFormat): Record<string, {
    weight: number;
    doc: string;
}>;
/** Raw format feature values for a built widget (empty for formats without a model). */
export declare function formatFeatureValues(widget: WidgetConfig, answer: AnswerSpec): Record<string, number>;
export type { FormatModel, FormatState } from './types';
export { UnsupportedOpError } from './types';
//# sourceMappingURL=index.d.ts.map
export type StoryFamily = 'add-to' | 'take-from' | 'put-together' | 'compare';
export interface StoryContext {
    /** The noun of add-to stories. */
    addItem: string;
    /** The noun of take-from stories. */
    takeItem: string;
    /** Put-together stories count `item` in two or three colours; compare stories compare `item` and `other`. */
    item: string;
    other: string;
    /** The SituationType families the context supports (a subset of its contexts.yaml situations). */
    families: readonly StoryFamily[];
    /** A measured context: its amounts are lengths or money in a `unit`, not things to count. */
    measure?: StoryMeasure;
}
export type StoryMeasure = 'length' | 'money' | 'mass' | 'volume';
export declare const STORY_CONTEXTS: Readonly<Record<string, StoryContext>>;
export declare const STORY_CONTEXT_IDS: string[];
/** The units a measured context tells its amounts in (`unit` param; narration unit.<id>.*). */
export declare const MEASURE_UNITS: Readonly<Record<StoryMeasure, readonly string[]>>;
/**
 * The situations a mass or volume story tells (K02 s6c, MEA.19): one step, every line true for
 * every draw. Length and money stories tell every add-to, take-from, put-together and compare one.
 */
export declare const MASS_VOLUME_SITUATIONS: readonly string[];
//# sourceMappingURL=contexts.d.ts.map
/**
 * One marker per item-core registry (generators, state checkers, misconception rules). Each is
 * declared in its registry's module, so it is emitted in the chunk that holds the registry;
 * `pnpm bundle-size` fails when one of them is in the initial JS.
 */
export declare const ITEM_CORE_MARKS: readonly string[];
//# sourceMappingURL=install.d.ts.map
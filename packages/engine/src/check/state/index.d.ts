import type { StateCheckerId } from '@number-island/shared';
import type { StateChecker } from './types';
/** Found by `pnpm bundle-size` to prove this module is not in the initial JS (02 §6a, #95). */
export declare const CHECKERS_CHUNK_MARK = "number-island:item-core/state-checkers";
export declare function stateChecker(id: StateCheckerId): StateChecker | undefined;
export type { StateChecker } from './types';
//# sourceMappingURL=index.d.ts.map
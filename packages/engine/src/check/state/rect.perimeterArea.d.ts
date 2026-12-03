import { type StateChecker } from './types';
export interface RectSize {
    w: number;
    h: number;
}
/** Whether two rectangles are the same up to turning. */
export declare const sameRect: (a: RectSize, b: RectSize) => boolean;
export declare function meetsPerimeterArea(target: Readonly<Record<string, unknown>>, rect: RectSize): boolean;
export declare const rectPerimeterArea: StateChecker;
//# sourceMappingURL=rect.perimeterArea.d.ts.map
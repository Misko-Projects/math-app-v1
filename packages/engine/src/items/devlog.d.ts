export type DevEvent = {
    event: 'difficulty.miss';
    templateId: string;
    seed: number;
    target: number;
    difficulty: number;
} | {
    event: 'response.incompatible';
    templateId: string;
    answerKind: string;
    responseKind: string;
};
export declare function setDevLogger(fn: ((e: DevEvent) => void) | null): void;
export declare function devLog(e: DevEvent): void;
//# sourceMappingURL=devlog.d.ts.map
import type { AnyEventEnvelope, EventEnvelope, EventType } from '@number-island/shared';
/**
 * The time a fold uses for an event: its `ts`, which the server bounds (08 §4 clamps a `ts` more
 * than 24 h ahead to its receive time). `clientTs` is never trusted for ordering: a device can set
 * it, and the clamp exists to bound clock skew.
 */
export declare const eventTime: (e: Pick<AnyEventEnvelope, "ts">) => number;
export declare function compareEvents(a: Pick<AnyEventEnvelope, 'ts' | 'id'>, b: Pick<AnyEventEnvelope, 'ts' | 'id'>): number;
/**
 * A sorted copy with each event id kept once. Copies of one event differ in `ts` when the server
 * clamped it (08 §4); the server's copy (the one with `clientTs`) is kept, then the earliest `ts`
 * (then the smaller JSON), so the choice never depends on input order.
 */
export declare function sortEvents<E extends AnyEventEnvelope>(events: readonly E[]): E[];
/** Ids are compared case-insensitively (08 §4: the UUID grammar accepts either case). */
export declare const sameId: (a: string | null, b: string | null) => boolean;
/** Narrows an envelope of any type (known or opaque) to a known event type. */
export declare function isEvent<T extends EventType>(e: AnyEventEnvelope, type: T): e is AnyEventEnvelope & EventEnvelope<T>;
//# sourceMappingURL=order.d.ts.map
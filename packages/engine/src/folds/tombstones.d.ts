import type { AnyEventEnvelope } from '@number-island/shared';
export declare const childKey: (childId: string) => string;
/** The lower-case ids of every child with a tombstone in the events. */
export declare function tombstonedChildren(events: readonly AnyEventEnvelope[]): Set<string>;
/** The events with every event of a tombstoned child removed (the tombstones stay). */
export declare function withoutDeletedChildren<E extends AnyEventEnvelope>(events: readonly E[]): E[];
/** True when the event's child was tombstoned earlier in the fold. */
export declare const fromDeletedChild: (deleted: readonly string[] | undefined, e: AnyEventEnvelope) => boolean;
//# sourceMappingURL=tombstones.d.ts.map
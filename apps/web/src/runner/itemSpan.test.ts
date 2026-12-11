import { describe, expect, it } from 'vitest';
import { createItemSpan, FEEDBACK_GRACE_MS } from './itemSpan';

function harness() {
  let now = 0;
  const recorded: number[] = [];
  const timers: { at: number; fn: () => void; live: boolean }[] = [];
  const span = createItemSpan({
    now: () => now,
    record: (ms) => recorded.push(ms),
    schedule: (fn, ms) => {
      const t = { at: now + ms, fn, live: true };
      timers.push(t);
      return () => {
        t.live = false;
      };
    },
  });
  const advance = async (ms: number) => {
    await Promise.resolve();
    await Promise.resolve();
    now += ms;
    for (const t of timers) {
      if (t.live && t.at <= now) {
        t.live = false;
        t.fn();
      }
    }
  };
  return { span, recorded, advance };
}

describe('the item span (04 §7a, #34)', () => {
  it('runs from the prompt to Next: prompt, answer, checking and feedback are all math', async () => {
    const h = harness();
    h.span.start(); // the prompt starts
    await h.advance(5_000); // prompt, then answering
    h.span.start(); // a later start while running changes nothing
    await h.advance(3_000);
    h.span.end(); // Next
    expect(h.recorded).toEqual([8_000]);
  });

  it('ends 1.5 s after the feedback line when Next does not come (a child left the tablet)', async () => {
    const h = harness();
    h.span.start();
    await h.advance(6_000);
    let said: () => void = () => {};
    h.span.endAfter(new Promise<void>((r) => (said = r)));
    await h.advance(2_000); // the praise line
    said();
    await h.advance(FEEDBACK_GRACE_MS);
    expect(h.recorded).toEqual([8_000 + FEEDBACK_GRACE_MS]);
    await h.advance(120_000); // the child is away
    h.span.end(); // Next, much later: nothing more
    expect(h.recorded).toEqual([8_000 + FEEDBACK_GRACE_MS]);
  });

  it('Next before the grace is over ends it at Next, once', async () => {
    const h = harness();
    h.span.start();
    h.span.endAfter(Promise.resolve());
    await h.advance(700);
    h.span.end();
    await h.advance(FEEDBACK_GRACE_MS);
    expect(h.recorded).toEqual([700]);
  });

  it('a lesson step that follows keeps the span running (no Next between steps)', async () => {
    const h = harness();
    h.span.start();
    h.span.endAfter(Promise.resolve());
    await h.advance(500);
    h.span.start(); // the next step shows: still math
    await h.advance(FEEDBACK_GRACE_MS * 3);
    expect(h.recorded).toEqual([]);
    h.span.end();
    expect(h.recorded).toEqual([500 + FEEDBACK_GRACE_MS * 3]);
  });

  it('records nothing when it never started, or after dispose', async () => {
    const h = harness();
    h.span.end();
    h.span.start();
    await h.advance(1_000);
    h.span.dispose();
    h.span.end();
    expect(h.recorded).toEqual([]);
  });
});

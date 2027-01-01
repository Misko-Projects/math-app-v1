import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearDiagnostics, installErrorCapture, readDiagnostics } from './diagnostics';

const NOTICE = 'ResizeObserver loop completed with undelivered notifications.';

describe('installErrorCapture (08 §8)', () => {
  let uninstall = () => {};
  beforeEach(() => {
    clearDiagnostics();
    uninstall = installErrorCapture();
  });
  afterEach(() => {
    uninstall();
    clearDiagnostics();
  });
  const fire = (init: ErrorEventInit) => window.dispatchEvent(new ErrorEvent('error', init));
  const messages = () => readDiagnostics().map((e) => `${e.source}: ${e.message}`);

  it('leaves out the browser’s resize notice, which is no error (#363)', () => {
    fire({ message: NOTICE });
    expect(messages()).toEqual([]);
  });

  it('records every other error as before, the notice’s near misses too', () => {
    const others = [
      'Script error.',
      '',
      'ResizeObserver loop limit exceeded',
      NOTICE.slice(0, -1),
      `Uncaught Error: ${NOTICE}`,
    ];
    for (const message of others) fire({ message });
    // A real error of our own with the notice's words still counts: something threw it.
    fire({ message: NOTICE, error: new Error(NOTICE) });
    fire({ message: 'Uncaught TypeError: x', error: new TypeError('x') });
    expect(messages()).toEqual([
      ...others.map((m) => `window.error: ${m}`),
      `window.error: Error: ${NOTICE}`,
      'window.error: TypeError: x',
    ]);
  });
});

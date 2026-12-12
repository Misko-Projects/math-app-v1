// Check stays off until the answer changes (#34): the host's lock reaches every "check" button,
// and input in the widget that is not on Check is reported so the screen can lift it.
import type { WidgetConfig } from '@number-island/shared';
import {
  CHECK_CLASS,
  CheckLockContext,
  WidgetHost,
  type WidgetProps,
  type WidgetRegistry,
} from '@number-island/ui';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useContext } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

/** A stand-in widget: a piece to move and a Check that honours the lock. */
function Probe(_: WidgetProps) {
  const locked = useContext(CheckLockContext);
  return (
    <div>
      <button type="button">piece</button>
      <button type="button" className={CHECK_CLASS} disabled={locked}>
        check
      </button>
    </div>
  );
}

const registry = {
  'tap-count': () => Promise.resolve({ default: Probe }),
} as unknown as WidgetRegistry;
const config = { format: 'tap-count' } as unknown as WidgetConfig;

function host(checkLocked: boolean, onAnswerInput = vi.fn()) {
  const view = render(
    <WidgetHost
      config={config}
      tier="concrete"
      registry={registry}
      onResponse={() => {}}
      checkLocked={checkLocked}
      onAnswerInput={onAnswerInput}
    />,
  );
  return { view, onAnswerInput };
}

describe('WidgetHost: the check lock (#34)', () => {
  it('holds Check off while locked, and lets it be otherwise', async () => {
    const locked = host(true);
    expect(((await locked.view.findByText('check')) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    const open = host(false);
    expect(((await open.view.findByText('check')) as HTMLButtonElement).disabled).toBe(false);
  });

  it('reports input on the widget, but not on Check, Enter or Tab', async () => {
    const { view, onAnswerInput } = host(true);
    const check = await view.findByText('check');
    fireEvent.pointerDown(check);
    fireEvent.keyDown(view.getByText('piece'), { key: 'Enter' });
    fireEvent.keyDown(view.getByText('piece'), { key: 'Tab' });
    expect(onAnswerInput).not.toHaveBeenCalled();
    fireEvent.pointerDown(view.getByText('piece'));
    fireEvent.keyDown(view.getByText('piece'), { key: 'ArrowRight' });
    expect(onAnswerInput).toHaveBeenCalledTimes(2);
  });

  it('reports a click alone (a switch or screen reader activates with no pointer press)', async () => {
    const { view, onAnswerInput } = host(false);
    fireEvent.click(await view.findByText('check'));
    expect(onAnswerInput).not.toHaveBeenCalled();
    fireEvent.click(view.getByText('piece'));
    expect(onAnswerInput).toHaveBeenCalledTimes(1);
  });

  it('reports a key typed with nothing focused (a pad hears it from the page), not Enter', async () => {
    const { view, onAnswerInput } = host(true);
    await view.findByText('piece');
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onAnswerInput).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: '1' });
    expect(onAnswerInput).toHaveBeenCalledTimes(1);
    // A key on a control outside the widget is not the widget's input.
    const outside = document.createElement('button');
    document.body.append(outside);
    fireEvent.keyDown(outside, { key: '1' });
    outside.remove();
    expect(onAnswerInput).toHaveBeenCalledTimes(1);
    view.unmount();
    fireEvent.keyDown(document.body, { key: '2' });
    expect(onAnswerInput).toHaveBeenCalledTimes(1);
  });

  it('reports input while unlocked too (a story stops at the first input)', async () => {
    const { view, onAnswerInput } = host(false);
    fireEvent.pointerDown(await view.findByText('piece'));
    expect(onAnswerInput).toHaveBeenCalledTimes(1);
  });
});

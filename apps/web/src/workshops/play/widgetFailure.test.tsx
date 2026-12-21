// A widget whose file can't be loaded (#302): after an update the page reloads itself (the route's
// error screen decides), so the host hands the failure on instead of keeping the placeholder.
import type { WidgetConfig } from '@number-island/shared';
import { WidgetHost, type WidgetRegistry } from '@number-island/ui';
import { cleanup, render, screen } from '@testing-library/react';
import { Component, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const GONE = new TypeError('Failed to fetch dynamically imported module: /assets/Tap-1.js');
const config = { format: 'tap-count' } as unknown as WidgetConfig;
const registryOf = (load: () => Promise<unknown>) =>
  ({ 'tap-count': load }) as unknown as WidgetRegistry;

/** The route's error screen. */
class Page extends Component<{ children: ReactNode }, { error: unknown }> {
  override state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  override render() {
    return this.state.error ? <p>page: {String(this.state.error)}</p> : this.props.children;
  }
}

const host = (registry: WidgetRegistry, itemKey: number, raises?: (e: unknown) => boolean) => (
  <Page>
    <WidgetHost
      config={config}
      tier="concrete"
      registry={registry}
      itemKey={itemKey}
      onResponse={() => {}}
      {...(raises ? { raises } : {})}
    />
  </Page>
);
const placeholder = () => document.querySelector('.ni-placeholder');

describe('WidgetHost: a widget that fails to load (#302)', () => {
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('hands the failure to the page when the page takes it', async () => {
    const raises = vi.fn(() => true);
    render(
      host(
        registryOf(() => Promise.reject(GONE)),
        1,
        raises,
      ),
    );
    expect(await screen.findByText(`page: ${GONE}`)).toBeTruthy();
    expect(raises).toHaveBeenCalledWith(GONE);
  });

  it('shows the placeholder when the page does not, and keeps to it', async () => {
    let online = false;
    const raises = () => online;
    const registry = registryOf(() => Promise.reject(GONE));
    const view = render(host(registry, 1, raises));
    await vi.waitFor(() => expect(placeholder()).not.toBeNull());
    // Back online with the placeholder up: it never turns into a reload under the child's hand.
    online = true;
    view.rerender(host(registry, 1, raises));
    expect(placeholder()).not.toBeNull();
    expect(screen.queryByText(/^page:/)).toBeNull();
  });

  it('asks the page again for the next item, back online', async () => {
    let online = false;
    const raises = () => online;
    const registry = registryOf(() => Promise.reject(GONE));
    const view = render(host(registry, 1, raises));
    await vi.waitFor(() => expect(placeholder()).not.toBeNull());
    online = true;
    view.rerender(host(registry, 2, raises));
    expect(await screen.findByText(`page: ${GONE}`)).toBeTruthy();
  });
});

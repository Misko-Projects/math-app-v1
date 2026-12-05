import { defaultChildSettings, settingsKey } from '@number-island/shared';
import { useUiPreferences } from '@number-island/ui';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CHILD_K, profile } from '@/data/store.test-support';
import { AppProviders, ChildUi } from './AppServices';
import type { AppServices } from './boot/boot';
import { testDevice } from './boot/boot.test-support';

// 02 §5.8 speakOnTap reaches the child's screens from the stored setting; off by default (the
// owner's decision of 2026-12-04), off until the setting has loaded, and off with no child.

const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
});

function Probe() {
  const { speakOnTap } = useUiPreferences();
  return <p data-testid="probe" data-speak={String(speakOnTap)} />;
}

async function setup() {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const app = await device.boot();
  booted.push(app);
  await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Mia'), createdAt: 1 });
  return app;
}

const speaks = () => screen.getByTestId('probe').getAttribute('data-speak');

describe('ChildUi speakOnTap', () => {
  it('an existing child with no stored settings document is quiet, from the first render', async () => {
    const app = await setup();
    // An existing family: the app writes no child settings document, so none is stored.
    await expect(app.store.allSettings()).resolves.not.toContainEqual(
      expect.objectContaining({ key: settingsKey(CHILD_K) }),
    );
    await expect(app.store.childSettings(CHILD_K)).resolves.toMatchObject({ speakOnTap: false });
    render(
      <AppProviders services={app}>
        <ChildUi ageMode="k" childId={CHILD_K}>
          <Probe />
        </ChildUi>
      </AppProviders>,
    );
    expect(speaks()).toBe('false');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(speaks()).toBe('false');
  });

  it("follows the child's stored setting live when a parent turns it on", async () => {
    const app = await setup();
    render(
      <AppProviders services={app}>
        <ChildUi ageMode="g1-up" childId={CHILD_K}>
          <Probe />
        </ChildUi>
      </AppProviders>,
    );
    expect(speaks()).toBe('false');
    await act(async () => {
      await app.store.putSettings({
        key: settingsKey(CHILD_K),
        value: { ...defaultChildSettings('K'), speakOnTap: true },
      });
    });
    await waitFor(() => expect(speaks()).toBe('true'));
  });

  it('is off with no child (the picker) and outside a child route', async () => {
    const app = await setup();
    render(
      <AppProviders services={app}>
        <Probe />
        <ChildUi ageMode="k">
          <Probe />
        </ChildUi>
      </AppProviders>,
    );
    for (const p of screen.getAllByTestId('probe'))
      expect(p.getAttribute('data-speak')).toBe('false');
  });
});

import { defaultChildSettings, settingsKey } from '@number-island/shared';
import { useUiPreferences } from '@number-island/ui';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import { AppProviders, ChildUi } from './AppServices';
import type { AppServices } from './boot/boot';
import { testDevice } from './boot/boot.test-support';

// 02 §5.8 speakOnTap reaches the child's screens from the stored setting; off by default (the
// owner's decision of 2026-12-04), off until the setting has loaded, and off with no child.

const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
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

// 06 §7 motor settings (#270): each child's tap-only mode and snap distance reach the child's
// screens from that child's own stored settings, never a sibling's, and follow a profile switch.
function MotorProbe() {
  const { tapOnly, snapRadiusPx } = useUiPreferences();
  return <p data-testid="motor" data-tap-only={String(tapOnly)} data-snap={snapRadiusPx} />;
}

describe('ChildUi motor settings', () => {
  const motor = () => {
    const p = screen.getByTestId('motor');
    return { tapOnly: p.getAttribute('data-tap-only'), snap: Number(p.getAttribute('data-snap')) };
  };

  async function family() {
    const app = await setup();
    await app.store.putProfile({ ...profile(CHILD_G2, '2', 'Ben'), createdAt: 2 });
    await app.store.putSettings({
      key: settingsKey(CHILD_K),
      value: { ...defaultChildSettings('K'), tapOnly: true },
    });
    await app.store.putSettings({
      key: settingsKey(CHILD_G2),
      value: { ...defaultChildSettings('2'), snapRadiusPx: 96 },
    });
    return app;
  }

  it('applies each child’s own values, switching A, B, A, B', async () => {
    const app = await family();
    const view = (id: string) => (
      <AppProviders services={app}>
        <ChildUi ageMode="g1-up" childId={id}>
          <MotorProbe />
        </ChildUi>
      </AppProviders>
    );
    const { rerender } = render(view(CHILD_K));
    for (const id of [CHILD_K, CHILD_G2, CHILD_K, CHILD_G2]) {
      rerender(view(id));
      const want = id === CHILD_K ? { tapOnly: 'true', snap: 48 } : { tapOnly: 'false', snap: 96 };
      await waitFor(() => expect(motor()).toEqual(want));
    }
  });

  it('settles on the defaults (dragging on, 48 px) with no stored document', async () => {
    const app = await setup();
    render(
      <AppProviders services={app}>
        <ChildUi ageMode="k" childId={CHILD_K}>
          <MotorProbe />
        </ChildUi>
      </AppProviders>,
    );
    await waitFor(() => expect(motor()).toEqual({ tapOnly: 'false', snap: 48 }));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(motor()).toEqual({ tapOnly: 'false', snap: 48 });
  });

  it('lets no drag begin while a child’s settings are still being read', async () => {
    const app = await family();
    const read = app.store.childSettings.bind(app.store);
    let release = () => {};
    const held = new Promise<void>((r) => {
      release = r;
    });
    vi.spyOn(app.store, 'childSettings').mockImplementation(async (id) => {
      await held;
      return read(id);
    });
    const view = (id: string) => (
      <AppProviders services={app}>
        <ChildUi ageMode="g1-up" childId={id}>
          <MotorProbe />
        </ChildUi>
      </AppProviders>
    );
    // Ben drags (96 px) once his settings are known; until then nothing can start a drag.
    const { rerender } = render(view(CHILD_G2));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(motor()).toEqual({ tapOnly: 'true', snap: 48 });
    release();
    await waitFor(() => expect(motor()).toEqual({ tapOnly: 'false', snap: 96 }));
    // A switch reads the next child afresh: tap-only until then, never Ben's values.
    let release2 = () => {};
    const held2 = new Promise<void>((r) => {
      release2 = r;
    });
    vi.spyOn(app.store, 'childSettings').mockImplementation(async (id) => {
      await held2;
      return read(id);
    });
    rerender(view(CHILD_K));
    expect(motor()).toEqual({ tapOnly: 'true', snap: 48 });
    release2();
    await waitFor(() => expect(motor()).toEqual({ tapOnly: 'true', snap: 48 }));
  });

  it('takes a synced document live, and repairs an out-of-range radius without breaking play', async () => {
    const app = await family();
    render(
      <AppProviders services={app}>
        <ChildUi ageMode="g1-up" childId={CHILD_G2}>
          <MotorProbe />
        </ChildUi>
      </AppProviders>,
    );
    await waitFor(() => expect(motor()).toEqual({ tapOnly: 'false', snap: 96 }));
    const synced = (snapRadiusPx: number, tapOnly: boolean, updatedAt: number) => ({
      key: settingsKey(CHILD_G2),
      value: { ...defaultChildSettings('2'), snapRadiusPx, tapOnly },
      updatedAt,
    });
    const t = Date.now() + 60_000;
    // Another device chose 72 px: it arrives by sync and applies.
    await act(async () => {
      await app.store.mergeSettings([synced(72, false, t)], { source: 'server' });
    });
    await waitFor(() => expect(motor()).toEqual({ tapOnly: 'false', snap: 72 }));
    // A radius the contract allows (positive) but the control never offers is held to the range.
    await act(async () => {
      await app.store.mergeSettings([synced(5000, true, t + 1)], { source: 'server' });
    });
    await waitFor(() => expect(motor()).toEqual({ tapOnly: 'true', snap: 120 }));
    await act(async () => {
      await app.store.mergeSettings([synced(0.5, false, t + 2)], { source: 'server' });
    });
    await waitFor(() => expect(motor()).toEqual({ tapOnly: 'false', snap: 24 }));
    // An invalid radius is refused by the contract: the stored value stays.
    await act(async () => {
      await app.store.mergeSettings([synced(-4, true, t + 3)], { source: 'server' });
    });
    await expect(app.store.childSettings(CHILD_G2)).resolves.toMatchObject({ snapRadiusPx: 0.5 });
    expect(motor()).toEqual({ tapOnly: 'false', snap: 24 });
  });
});

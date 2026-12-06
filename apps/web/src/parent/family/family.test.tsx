import type { DeviceInfo } from '@number-island/shared';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { SERVER_DEVICE, SERVER_FAMILY, TOKEN, testDevice } from '@/app/boot/boot.test-support';
import { backupToJson, exportBackup } from '@/data/backup';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import { ApiError, type ParentApi } from '../api';
import { createParentGate } from '../gate';
import { ParentContextForTests } from '../ParentContext';
import { syncErrorLine } from '../ParentHome';
import { BackupPanel, refusal, restoredLine } from './Backup';
import { DEVICE_WORDS, DevicesPanel } from './Devices';
import { offlineLine, readOfflineFacts } from './offline';

const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
});

const KITCHEN = '019a0000-0000-7000-8000-00000000d0d2';
const DAY = 86_400_000;

async function renderPanel(element: React.ReactNode, api: Partial<ParentApi>, paired = true) {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const app = await device.boot();
  booted.push(app);
  if (paired)
    await app.sync.adopt({ familyId: SERVER_FAMILY, deviceId: SERVER_DEVICE, deviceToken: TOKEN });
  await app.store.putProfile(profile(CHILD_K, 'K', 'Ada'));
  await app.store.putProfile(profile(CHILD_G2, '2', 'Ben'));
  const full = api as ParentApi;
  const router = createMemoryRouter([{ path: '/', element }], { initialEntries: ['/'] });
  render(
    <AppProviders services={app}>
      <ParentContextForTests api={full} gate={createParentGate({ store: app.store, api: full })}>
        <RouterProvider router={router} />
      </ParentContextForTests>
    </AppProviders>,
  );
  return app;
}

const devices = (now: number): DeviceInfo[] => [
  {
    id: SERVER_DEVICE,
    name: 'Living room iPad',
    createdAt: now - 40 * DAY,
    lastSeenAt: now,
    revokedAt: null,
  },
  {
    id: KITCHEN,
    name: 'Kitchen tablet',
    createdAt: now - 30 * DAY,
    lastSeenAt: null,
    revokedAt: null,
  },
  {
    id: '019a0000-0000-7000-8000-00000000d0d3',
    name: 'Old phone',
    createdAt: 1,
    lastSeenAt: 2,
    revokedAt: now - DAY,
  },
];

describe('Your devices', () => {
  it('lists them: this device tagged with its own sentence and no Remove; removed ones on one line', async () => {
    const now = Date.now();
    await renderPanel(<DevicesPanel />, { listDevices: vi.fn(async () => devices(now)) });
    const list = await screen.findByRole('list', { name: 'Paired devices' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0] as HTMLElement).getByText('This device')).toBeTruthy();
    expect(within(rows[0] as HTMLElement).getByText(DEVICE_WORDS.thisOne)).toBeTruthy();
    expect(within(rows[0] as HTMLElement).queryByRole('button')).toBeNull();
    expect(
      within(rows[1] as HTMLElement).getByRole('button', { name: 'Remove Kitchen tablet' }),
    ).toBeTruthy();
    expect(screen.getByText(/^Removed: Old phone \(/)).toBeTruthy();
  });

  it('Remove asks first: the dialog opens on Cancel, Escape returns to Remove; confirming revokes and reloads', async () => {
    const now = Date.now();
    const listDevices = vi.fn(async () => devices(now));
    const revokeDevice = vi.fn(async () => {});
    await renderPanel(<DevicesPanel />, { listDevices, revokeDevice });
    const remove = await screen.findByRole('button', { name: 'Remove Kitchen tablet' });
    fireEvent.click(remove);
    const dialog = screen.getByRole('dialog', { name: 'Remove Kitchen tablet from your family?' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBe(document.activeElement);
    for (const line of DEVICE_WORDS.removeLines)
      expect(within(dialog).getByText(line)).toBeTruthy();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(remove);
    expect(revokeDevice).not.toHaveBeenCalled();
    fireEvent.click(remove);
    fireEvent.click(screen.getByRole('button', { name: 'Remove device' }));
    await waitFor(() => expect(revokeDevice).toHaveBeenCalledWith(KITCHEN));
    await waitFor(() => expect(listDevices).toHaveBeenCalledTimes(2));
  });

  it('offline, an ended parent session, and an unpaired device each say so', async () => {
    await renderPanel(<DevicesPanel />, {
      listDevices: vi.fn(async () => {
        throw new ApiError('network', 0, 'down');
      }),
    });
    expect(await screen.findByText(DEVICE_WORDS.offline)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    cleanup();
    await renderPanel(<DevicesPanel />, {
      listDevices: vi.fn(async () => {
        throw new ApiError('unauthorized', 401, 'Parent sign-in required.');
      }),
    });
    expect(await screen.findByText(DEVICE_WORDS.signedOut)).toBeTruthy();
    cleanup();
    const listDevices = vi.fn(async () => []);
    await renderPanel(<DevicesPanel />, { listDevices }, false);
    expect(await screen.findByText(DEVICE_WORDS.unpaired)).toBeTruthy();
    expect(listDevices).not.toHaveBeenCalled();
  });
});

describe('Backup', () => {
  const pick = (text: string) =>
    fireEvent.change(screen.getByTestId('backup-file'), {
      target: { files: [new File([text], 'backup.json', { type: 'application/json' })] },
    });

  it('a file that is not a backup is refused before any write, and the store is unchanged', async () => {
    const app = await renderPanel(<BackupPanel />, {});
    const snapshot = async () => ({
      events: await app.store.db.events.toArray(),
      profiles: await app.store.allProfiles(),
      settings: await app.store.allSettings(),
    });
    const before = await snapshot();
    expect(before.profiles).toHaveLength(2);
    pick('{"hello": 1}');
    expect(
      await screen.findByText('This file isn’t a Number Island backup. Nothing was changed.'),
    ).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    pick('not json at all');
    expect(
      await screen.findByText('This backup file is damaged. Nothing was changed.'),
    ).toBeTruthy();
    expect(await snapshot()).toEqual(before);
  });

  it('a backup asks first, then reports what it added in plain words', async () => {
    const app = await renderPanel(<BackupPanel />, {});
    const file = await exportBackup(app.store);
    pick(backupToJson(file));
    const dialog = await screen.findByRole('dialog', { name: 'Restore this backup?' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBe(document.activeElement);
    expect(
      within(dialog).getByText(/^Made on .*, with Ada and Ben and \d+ records? of play\.$/),
    ).toBeTruthy();
    expect(within(dialog).getByText('A restore can’t be undone.')).toBeTruthy();
    expect(within(dialog).getByText(/^Nothing on this device is deleted\./)).toBeTruthy();
    expect(within(dialog).queryByText(/different family/)).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    expect(
      await screen.findByText(
        'Everything in this file is already on this device. Nothing changed.',
      ),
    ).toBeTruthy();
    // Another family's file says it moves into this family.
    pick(backupToJson({ ...file, familyId: '019a0000-0000-7000-8000-00000000f0f0' }));
    expect(
      await screen.findByText(
        'This file comes from a different family. Restoring adds its children and their play to this family.',
      ),
    ).toBeTruthy();
  });

  it('a file that deletes a child still on this device says so before anything is written (#23 review)', async () => {
    const app = await renderPanel(<BackupPanel />, {});
    await app.store.append(
      'session.started',
      { sessionId: 's1', budgetMinutes: 10, trigger: 'child' },
      { childId: CHILD_K },
    );
    const file = await exportBackup(app.store);
    const template = file.events[0];
    if (!template) throw new Error('no event to copy');
    // Ben was deleted from the family on another device: the file carries his tombstone.
    const tomb = {
      ...template,
      id: `${template.id.slice(0, -4)}ffff`,
      type: 'child.deleted',
      // Server-authored, as every tombstone in a backup must be (08 §3).
      deviceId: file.familyId,
      childId: null,
      payload: { childId: CHILD_G2 },
    };
    const before = await app.store.db.events.toArray();
    pick(backupToJson({ ...file, events: [...file.events, tomb] } as typeof file));
    const dialog = await screen.findByRole('dialog', { name: 'Restore this backup?' });
    expect(
      within(dialog).getByText(
        'Ben was deleted from the family on another device. Restoring deletes that child from this device too, with all that child’s play here.',
      ),
    ).toBeTruthy();
    expect(within(dialog).getByText(/^Nothing else on this device is deleted\./)).toBeTruthy();
    expect(within(dialog).queryByText(/^Nothing on this device is deleted/)).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(await app.store.db.events.toArray()).toEqual(before);
    expect((await app.store.allProfiles()).map((p) => p.name).sort()).toEqual(['Ada', 'Ben']);
  });

  it('the words of a result and of a refusal', () => {
    expect(
      restoredLine({
        events: { added: 1200, replaced: 0, dropped: 0, invalid: 0 },
        profiles: 2,
        settings: 1,
        rehomed: false,
      }),
    ).toBe(
      'Backup restored: 1,200 new records of play, 2 children added or updated and 1 settings page updated.',
    );
    expect(refusal(new Error('x'))).toBe('This backup file is damaged. Nothing was changed.');
  });
});

describe('Ready for offline', () => {
  const manifest = { clips: { 'a.one': { file: 'a.ogg' }, 'b.two': { file: 'b.ogg' } } };
  it('reads the worker and the clip cache, and says what is missing', async () => {
    const facts = await readOfflineFacts({
      controlled: () => true,
      fetchManifest: async () => manifest,
      cachedPaths: async () => ['/audio/a.ogg', '/audio/other.ogg'],
    });
    expect(facts).toEqual({ appSaved: true, clips: { saved: 1, wanted: 2 } });
    expect(offlineLine(facts)).toBe(
      'Not ready to play offline yet: 1 of 2 voice clips are saved. Keep it online and open the game again to finish.',
    );
    expect(offlineLine({ appSaved: true, clips: { saved: 2, wanted: 2 } })).toBe(
      'Ready to play offline: the game and all its voice clips are saved on this device.',
    );
    expect(offlineLine({ appSaved: false, clips: { saved: 2, wanted: 2 } })).toMatch(
      /^Not ready to play offline yet: the game isn’t saved on this device\./,
    );
    const broken = await readOfflineFacts({
      controlled: () => true,
      fetchManifest: async () => {
        throw new Error('offline');
      },
      cachedPaths: async () => [],
    });
    expect(offlineLine(broken)).toBe(
      'The game is saved on this device. Couldn’t check its voice clips right now.',
    );
  });
});

describe('the sync note on This device, in plain words', () => {
  it('a network failure, a removed device, anything else', () => {
    expect(syncErrorLine('start: network: Failed to fetch')).toBe(
      'The last sync didn’t finish because this device couldn’t reach the server. It retries on its own.',
    );
    expect(syncErrorLine('interval: offline')).toMatch(/couldn’t reach the server/);
    expect(syncErrorLine('manual: device not accepted (device_revoked)')).toBe(
      'This device was removed from the family. Pair it again with a code.',
    );
    expect(syncErrorLine('start: HTTP 500')).toBe(
      'The last sync didn’t finish. It retries on its own. The diagnostics page has the details.',
    );
  });
});

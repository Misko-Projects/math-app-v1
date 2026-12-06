import type { ChildId } from '@number-island/shared';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { CHILD_G2, CHILD_K, FAMILY, profile } from '@/data/store.test-support';
import { ParentGifts } from './ParentGifts';

// The Gifts page with a real store (#23, #25 slice 4): one confirm writes one event, however fast
// it is tapped; the dialog says what will happen; a set milestone can be removed.

const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
});

async function renderGifts() {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const app = await device.boot();
  booted.push(app);
  await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Ada'), createdAt: 1 });
  await app.store.putProfile({ ...profile(CHILD_G2, '2', 'Ben'), createdAt: 2 });
  await app.store.append(
    'skill.override',
    { skillId: 'CNT.01', to: 'mastered' },
    { childId: CHILD_K as ChildId },
  );
  const router = createMemoryRouter([{ path: '/parent/gifts', element: <ParentGifts /> }], {
    initialEntries: ['/parent/gifts'],
  });
  render(
    <AppProviders services={app}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  await screen.findByTestId('gift-leave');
  return app;
}

const ofType = async (
  app: AppServices,
  type: 'gift.left' | 'milestone.defined' | 'milestone.removed',
) => app.store.eventsOfType([type]);

describe('<ParentGifts>', () => {
  it('leaving a gift: the dialog says it cannot be taken back; a double tap writes one gift.left', async () => {
    const app = await renderGifts();
    const leave = screen.getByTestId('gift-leave') as HTMLButtonElement;
    fireEvent.click(screen.getByRole('radio', { name: /No decoration/ }));
    expect(leave.disabled).toBe(true);
    fireEvent.change(screen.getByTestId('gift-message'), { target: { value: '  Well done!  ' } });
    expect(screen.getByText('14 of 140')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Everyone' }));
    fireEvent.click(leave);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Leave this gift for everyone?')).toBeTruthy();
    expect(within(dialog).getByText('Message: “Well done!”')).toBeTruthy();
    expect(within(dialog).getByText('A gift cannot be taken back once it is left.')).toBeTruthy();
    const confirm = within(dialog).getByRole('button', { name: 'Leave the gift' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const written = await ofType(app, 'gift.left');
    expect(written).toHaveLength(1);
    expect(written[0]?.payload).toMatchObject({
      toChildId: null,
      decorId: null,
      message: 'Well done!',
    });
    expect(written[0]?.childId).toBeNull();
    const row = await screen.findByTestId('gift-row');
    expect(row.textContent).toContain('For everyone');
    expect(within(row).getByTestId('gift-state').textContent).toBe('Waiting');
  });

  it('cancelling writes nothing', async () => {
    const app = await renderGifts();
    fireEvent.change(screen.getByTestId('gift-message'), { target: { value: 'Hi' } });
    fireEvent.click(screen.getByTestId('gift-leave'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await ofType(app, 'gift.left')).toHaveLength(0);
  });

  it('a milestone is set once, then removed once', async () => {
    const app = await renderGifts();
    fireEvent.change(screen.getByTestId('milestone-treat'), {
      target: { value: 'Pancake breakfast' },
    });
    fireEvent.click(screen.getByTestId('milestone-set'));
    let dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Set this milestone?')).toBeTruthy();
    const set = within(dialog).getByRole('button', { name: 'Set the milestone' });
    fireEvent.click(set);
    fireEvent.click(set);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await ofType(app, 'milestone.defined')).toHaveLength(1);
    const row = await screen.findByTestId('milestone-row');
    expect(within(row).getByText(/Pancake breakfast/)).toBeTruthy();

    fireEvent.click(within(row).getByRole('button', { name: 'Remove' }));
    dialog = await screen.findByRole('dialog');
    const remove = within(dialog).getByRole('button', { name: 'Remove' });
    fireEvent.click(remove);
    fireEvent.click(remove);
    await waitFor(() => expect(screen.queryByTestId('milestone-row')).toBeNull());
    expect(await ofType(app, 'milestone.removed')).toHaveLength(1);
  });

  it('a gift for a child removed while the dialog is open is not left', async () => {
    const app = await renderGifts();
    fireEvent.click(screen.getByRole('radio', { name: 'Ben' }));
    fireEvent.change(screen.getByTestId('gift-message'), { target: { value: 'Hi Ben' } });
    fireEvent.click(screen.getByTestId('gift-leave'));
    const dialog = await screen.findByRole('dialog');
    await app.store.ingest(
      [
        {
          id: '019c0000-0000-7000-8000-0000000000bb',
          familyId: FAMILY,
          childId: null,
          deviceId: FAMILY,
          ts: app.store.now() + 1000,
          type: 'child.deleted',
          v: 1,
          payload: { childId: CHILD_G2 },
          contentVersion: 'server',
        } as never,
      ],
      { source: 'server' },
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Leave the gift' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await ofType(app, 'gift.left')).toHaveLength(0);
    expect(
      screen.getByText('That child was removed, so the gift was not left.', {
        selector: '[role=status]',
      }),
    ).toBeTruthy();
  });

  it('a change to a milestone reached meanwhile is not written', async () => {
    const app = await renderGifts();
    fireEvent.change(screen.getByTestId('milestone-treat'), { target: { value: 'Zoo' } });
    fireEvent.click(screen.getByTestId('milestone-set'));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Set the milestone' }),
    );
    const row = await screen.findByTestId('milestone-row');
    fireEvent.click(within(row).getByRole('button', { name: 'Change' }));
    fireEvent.change(screen.getByTestId('milestone-treat'), { target: { value: 'Aquarium' } });
    fireEvent.click(screen.getByTestId('milestone-set'));
    const dialog = await screen.findByRole('dialog');
    const [defined] = await ofType(app, 'milestone.defined');
    const milestoneId =
      (defined?.payload as { milestoneId: string } | undefined)?.milestoneId ?? '';
    // Another tablet reached it meanwhile.
    await app.store.append('milestone.reached', { milestoneId }, { childId: null });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save the change' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await ofType(app, 'milestone.defined')).toHaveLength(1);
    expect((await app.store.island()).milestones[milestoneId]?.label).toBe('Zoo');
  });
});

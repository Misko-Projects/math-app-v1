import type { ChildId } from '@number-island/shared';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { CHILD_K, profile } from '@/data/store.test-support';
import { ParentSkills } from './ParentSkills';
import { StatusIcon } from './StatusIcon';
import { STATUS_WORDS } from './words';

// The Skills section with a real store: a skill's page, the confirmation dialog (focus, Tab,
// Escape, the confirm is never the default) and the one event it writes.

const booted: AppServices[] = [];
let restore = () => {};
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
});

async function renderSkill(path: string) {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const app = await device.boot();
  booted.push(app);
  await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Mia'), createdAt: 1 });
  // One earlier mark, so the child has a learner projection.
  await app.store.append(
    'skill.override',
    { skillId: 'CNT.01', to: 'mastered' },
    { childId: CHILD_K as ChildId },
  );
  const router = createMemoryRouter([{ path: '/parent/skills/*', element: <ParentSkills /> }], {
    initialEntries: [path],
  });
  render(
    <AppProviders services={app}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return app;
}

const overrides = async (app: AppServices) =>
  (await app.store.childEvents(CHILD_K as ChildId)).filter((e) => e.type === 'skill.override');

describe('<ParentSkills> a skill’s page', () => {
  it('asks before marking: focus on Cancel, Tab stays inside, Escape returns to the button', async () => {
    const app = await renderSkill('/parent/skills/CNT/CNT.02');
    const mark = await screen.findByRole('button', { name: 'Mark as learned' });
    mark.focus();
    fireEvent.click(mark);
    const dialog = await screen.findByRole('dialog');
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    const confirm = within(dialog).getByRole('button', { name: 'Mark as learned' });
    expect(document.activeElement).toBe(cancel);
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(within(dialog).getByText(/bring it back for a quick check from tomorrow/)).toBeTruthy();
    // Tab from the last button wraps to the first; Shift+Tab from the first wraps to the last.
    confirm.focus();
    fireEvent.keyDown(confirm, { key: 'Tab' });
    expect(document.activeElement).toBe(cancel);
    fireEvent.keyDown(cancel, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(confirm);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(mark);
    expect(await overrides(app)).toHaveLength(1);
  });

  it('confirming writes exactly one skill.override and the page says "set by you"', async () => {
    const app = await renderSkill('/parent/skills/CNT/CNT.02');
    fireEvent.click(await screen.findByRole('button', { name: 'Mark as learned' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark as learned' }));
    await waitFor(async () => expect(await overrides(app)).toHaveLength(2));
    const written = (await overrides(app)).at(-1);
    expect(written?.payload).toEqual({ skillId: 'CNT.02', to: 'mastered' });
    // This skill's status, and CNT.01 (marked before) in its "Needs first" list.
    await waitFor(() => expect(screen.getAllByText('Learned (set by you)')).toHaveLength(2));
    expect(await screen.findByText(/^Marked as learned by you on /)).toBeTruthy();
    expect(screen.getByText('Marked as learned.')).toBeTruthy();
    // A learned skill offers only "Start again".
    expect(screen.queryByRole('button', { name: 'Mark as learned' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Start again' })).toBeTruthy();
    // The button that opened the dialog is gone: keyboard focus is on what happened, in the page.
    expect(document.activeElement).toBe(screen.getByText('Marked as learned.'));
    expect(document.activeElement?.isConnected).toBe(true);
  });

  it('an untouched skill offers no "Start again"', async () => {
    await renderSkill('/parent/skills/CNT/CNT.02');
    await screen.findByRole('button', { name: 'Mark as learned' });
    expect(screen.queryByRole('button', { name: 'Start again' })).toBeNull();
  });
});

describe('<StatusIcon>', () => {
  it('draws a different shape for every status', () => {
    const shapes = Object.keys(STATUS_WORDS).map((status) => {
      const { container, unmount } = render(<StatusIcon status={status as never} />);
      const svg = container.querySelector('svg');
      const html = svg?.innerHTML ?? '';
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      unmount();
      return html.replace(/class="[^"]*"/g, '');
    });
    expect(new Set(shapes).size).toBe(shapes.length);
  });
});

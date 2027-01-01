import type { ChildId } from '@number-island/shared';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, Link, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { CHILD_G2, CHILD_K, profile } from '@/data/store.test-support';
import { ParentSkills } from './ParentSkills';
import { StatusIcon } from './StatusIcon';
import { STATUS_WORDS } from './words';

// The Skills section with a real store: a skill's page, the confirmation dialog (focus, Tab,
// Escape, the confirm is never the default) and the one event it writes.

const booted: AppServices[] = [];
let loads = 0;
let restore = () => {};
afterEach(() => {
  cleanup();
  for (const s of booted.splice(0)) s.dispose();
  restore();
  vi.restoreAllMocks();
});

async function renderSkill(path: string, sibling = false) {
  const device = testDevice();
  restore = device.enableLiveQueries();
  const app = await device.boot();
  booted.push(app);
  await app.store.putProfile({ ...profile(CHILD_K, 'K', 'Mia'), createdAt: 1 });
  if (sibling) {
    await app.store.putProfile({ ...profile(CHILD_G2, '2', 'Theo'), createdAt: 2 });
    await app.store.append(
      'skill.override',
      { skillId: 'CNT.01', to: 'mastered' },
      { childId: CHILD_G2 as ChildId },
    );
  }
  // One earlier mark, so the child has a learner projection.
  await app.store.append(
    'skill.override',
    { skillId: 'CNT.01', to: 'mastered' },
    { childId: CHILD_K as ChildId },
  );
  const router = createMemoryRouter(
    [
      {
        path: '/parent/skills/*',
        element: (
          <>
            <header>
              {/* Two links to one page, as the parent area's header has. */}
              <Link to="/parent/other">Home</Link>
              <Link to="/parent/other">Other page</Link>
            </header>
            <main>
              <ParentSkills />
            </main>
          </>
        ),
      },
      { path: '/parent/other', element: <h2>Another page</h2> },
    ],
    {
      // Every test is a page load of its own: its first history entry is no other test's.
      initialEntries: [{ pathname: path, key: `load-${++loads}` }],
    },
  );
  render(
    <AppProviders services={app}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return Object.assign(app, { router });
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

  it('what was said about one skill does not follow to the next skill’s page', async () => {
    await renderSkill('/parent/skills/CNT/CNT.02');
    fireEvent.click(await screen.findByRole('button', { name: 'Mark as learned' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark as learned' }));
    await screen.findByText('Marked as learned.');
    const path = screen.getByRole('list', { name: /^The path/ });
    fireEvent.click(await within(path).findByRole('link', { name: /^The last number counted/ }));
    await screen.findByRole('heading', { level: 2, name: /^The last number counted/ });
    expect(screen.queryByText('Marked as learned.')).toBeNull();
  });

  it('an untouched skill offers no "Start again"', async () => {
    await renderSkill('/parent/skills/CNT/CNT.02');
    await screen.findByRole('button', { name: 'Mark as learned' });
    expect(screen.queryByRole('button', { name: 'Start again' })).toBeNull();
  });
});

describe('<ParentSkills> the path, and coming back to the list', () => {
  /** jsdom lays nothing out: the scroll position is a number, and `place` says where links are. */
  function page(place = () => ({ top: 100, bottom: 150 }), bar = () => 60) {
    let y = 0;
    vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => y);
    vi.spyOn(window, 'scrollTo').mockImplementation(((_x: number, to: number) => {
      y = to;
    }) as typeof window.scrollTo);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return (this.tagName === 'HEADER' ? { top: bar() - 60, bottom: bar() } : place()) as DOMRect;
    });
    return {
      scroll: (to: number) => {
        y = to;
      },
      at: () => y,
    };
  }
  const link = (name: RegExp) => screen.findByRole('link', { name });
  const focused = () => document.activeElement?.getAttribute('href');

  it('for a skill that waits: the next step, then this skill, each named once', async () => {
    await renderSkill('/parent/skills/CNT/CNT.03');
    const path = await screen.findByRole('list', { name: /^The path/ });
    expect(
      within(path)
        .getAllByRole('heading')
        .map((h) => h.textContent),
    ).toEqual(['Next step', 'This skill']);
    // CNT.01 is marked as learned: CNT.02 is what CNT.03 waits for, and can be practised.
    expect(
      within(path)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href')),
    ).toEqual(['/parent/skills/CNT/CNT.02']);
    expect(
      screen.getByText(/It waits until Mia can do the skill it still needs first\.$/),
    ).toBeTruthy();
    expect(
      screen.getByText(/^Try this together, away from the tablet \(Counting\):$/),
    ).toBeTruthy();
  });

  it('Back, the page’s own or the browser’s, returns to the same place in the list', async () => {
    const window_ = page();
    const { router } = await renderSkill('/parent/skills/CNT');
    window_.scroll(640);
    fireEvent.click(await link(/^Count and make sets to 20/));
    await screen.findByRole('heading', { name: 'Last tries counted' });
    expect(window_.at(), 'a skill opens at its top').toBe(0);
    fireEvent.click(await link(/^Back to Counting$/));
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    expect(window_.at()).toBe(640);
    expect(focused()).toBe('/parent/skills/CNT/CNT.06');

    window_.scroll(300);
    fireEvent.click(await link(/^Make a set of N objects/));
    await screen.findByRole('heading', { name: 'Last tries counted' });
    await router.navigate(-1);
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    expect(window_.at()).toBe(300);
    expect(focused()).toBe('/parent/skills/CNT/CNT.04');
  });

  it('after another skill, in another area, Back still leads to the list the visit started from', async () => {
    const window_ = page();
    const { router } = await renderSkill('/parent/skills/CMP');
    window_.scroll(210);
    fireEvent.click(await link(/^Compare two groups up to 10/));
    window_.scroll(900);
    fireEvent.click(await link(/^The last number counted tells how many.*Not ready yet$/));
    await screen.findByRole('heading', { level: 2, name: /^The last number counted/ });
    expect(window_.at()).toBe(0);
    // The browser's Back: the first skill's page, where it was left.
    await router.navigate(-1);
    await screen.findByRole('heading', { level: 2, name: /^Compare two groups/ });
    expect(window_.at()).toBe(900);
    expect(focused()).toBe('/parent/skills/CNT/CNT.03');
    await router.navigate(1);
    await screen.findByRole('heading', { level: 2, name: /^The last number counted/ });
    fireEvent.click(await link(/^Back to Comparing, ordering and the number line$/));
    await screen.findByRole('heading', { level: 2, name: /^Comparing/ });
    expect(window_.at()).toBe(210);
    expect(focused()).toBe('/parent/skills/CMP/CMP.01');
  });

  it('a skill named twice on a page: focus returns to the one that was opened', async () => {
    page();
    const { router } = await renderSkill('/parent/skills/CNT/CNT.03');
    const twice = () =>
      screen
        .getAllByRole('link')
        .filter((a) => a.getAttribute('href') === '/parent/skills/CNT/CNT.02');
    await screen.findByRole('heading', { name: 'Last tries counted' });
    for (const n of [0, 1]) {
      expect(twice()).toHaveLength(2);
      fireEvent.click(twice()[n] as HTMLElement);
      await screen.findByRole('heading', { level: 2, name: /^Count up to 10 objects/ });
      await router.navigate(-1);
      await screen.findByRole('heading', { level: 2, name: /^The last number counted/ });
      expect(document.activeElement).toBe(twice()[n]);
    }
  });

  /** The links to CNT.02 on CNT.03's page: in its path, and in its "Needs first" list. */
  const inPath = () =>
    within(screen.getByRole('list', { name: /^The path/ })).queryByRole('link', {
      name: /^Count up to 10 objects/,
    });
  const inLists = () => {
    const lists = screen.getByRole('heading', { name: 'Before and after' }).closest('section');
    return within(lists as HTMLElement).getByRole('link', { name: /^Count up to 10 objects/ });
  };

  it('focus returns to the link that was opened when another to the same skill has appeared above it', async () => {
    page();
    const app = await renderSkill('/parent/skills/CNT/CNT.03');
    await app.store.append(
      'skill.override',
      { skillId: 'CNT.02', to: 'mastered' },
      { childId: CHILD_K as ChildId },
    );
    // CNT.02 is learned: only the lists name it.
    await waitFor(() => expect(inPath()).toBeNull());
    fireEvent.click(inLists());
    await screen.findByRole('heading', { level: 2, name: /^Count up to 10 objects/ });
    fireEvent.click(screen.getByRole('button', { name: 'Start again' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Start again' }),
    );
    await screen.findByText('Started again.');
    await app.router.navigate(-1);
    await screen.findByRole('heading', { level: 2, name: /^The last number counted/ });
    await waitFor(() => expect(inPath()).toBeTruthy());
    expect(document.activeElement).toBe(inLists());
  });

  it('the last link that led away counts: the page’s Back link, or one of the parent area', async () => {
    const window_ = page();
    const { router } = await renderSkill('/parent/skills/CNT');
    fireEvent.click(await link(/^The last number counted/));
    await screen.findByRole('heading', { level: 2, name: /^The last number counted/ });
    window_.scroll(900);
    fireEvent.click(inLists());
    await screen.findByRole('heading', { level: 2, name: /^Count up to 10 objects/ });
    await router.navigate(-1);
    await screen.findByRole('heading', { level: 2, name: /^The last number counted/ });
    expect(window_.at()).toBe(900);
    // Now by its Back link, from higher up.
    window_.scroll(40);
    fireEvent.click(await link(/^Back to Counting$/));
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    await router.navigate(-1);
    await screen.findByRole('heading', { level: 2, name: /^The last number counted/ });
    expect(window_.at()).toBe(40);
    expect(document.activeElement).toBe(await link(/^Back to Counting$/));
    // And by a link of the parent area around the section.
    window_.scroll(15);
    fireEvent.click(await link(/^Other page$/));
    await screen.findByRole('heading', { name: 'Another page' });
    window_.scroll(0);
    await router.navigate(-1);
    await screen.findByRole('heading', { level: 2, name: /^The last number counted/ });
    expect(window_.at()).toBe(15);
    expect(document.activeElement).toBe(await link(/^Other page$/));
  });

  it('a link opened the moment the page shows counts too', async () => {
    const window_ = page();
    // Runs as soon as the row is in the document, before React's effects that wait for the paint.
    const opened = new Promise<void>((done) => {
      new MutationObserver((_, observer) => {
        const row = document.querySelector<HTMLElement>('a[href="/parent/skills/CNT/CNT.06"]');
        if (!row) return;
        observer.disconnect();
        window_.scroll(640);
        row.click();
        done();
      }).observe(document.body, { childList: true, subtree: true });
    });
    await renderSkill('/parent/skills/CNT');
    await opened;
    fireEvent.click(await link(/^Back to Counting$/));
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    expect(window_.at()).toBe(640);
    expect(focused()).toBe('/parent/skills/CNT/CNT.06');
  });

  it('a link opened in another tab leaves this tab’s place alone', async () => {
    const window_ = page();
    const { router } = await renderSkill('/parent/skills/CNT');
    window_.scroll(640);
    fireEvent.click(await link(/^Count and make sets to 20/));
    await screen.findByRole('heading', { name: 'Last tries counted' });
    await router.navigate(-1);
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    window_.scroll(100);
    const other = await link(/^Make a set of N objects/);
    for (const key of ['ctrlKey', 'metaKey', 'shiftKey'] as const)
      fireEvent.click(other, { [key]: true });
    await router.navigate(1);
    await screen.findByRole('heading', { name: 'Last tries counted' });
    fireEvent.click(await link(/^Back to Counting$/));
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    expect(window_.at()).toBe(640);
    expect(focused()).toBe('/parent/skills/CNT/CNT.06');
  });

  it('scrolls to the opened link only when its middle does not show any more', async () => {
    let at = { top: 100, bottom: 150 };
    let bar = 60;
    page(
      () => at,
      () => bar,
    );
    const reveal = vi.fn();
    Element.prototype.scrollIntoView = reveal;
    await renderSkill('/parent/skills/CNT');
    const visit = async () => {
      fireEvent.click(await link(/^Count and make sets to 20/));
      fireEvent.click(await link(/^Back to Counting$/));
      await screen.findByRole('heading', { level: 2, name: 'Counting' });
      await new Promise((r) => requestAnimationFrame(r));
      return reveal.mock.calls.length;
    };
    expect(await visit()).toBe(0);
    // Partly behind the header (its lower edge is at 60), or partly below the window: still there.
    at = { top: 40, bottom: 90 };
    expect(await visit()).toBe(0);
    at = { top: window.innerHeight - 30, bottom: window.innerHeight + 20 };
    expect(await visit()).toBe(0);
    // Only an edge of it shows, or nothing.
    at = { top: 20, bottom: 70 };
    expect(await visit()).toBe(1);
    at = { top: window.innerHeight - 10, bottom: window.innerHeight + 40 };
    expect(await visit()).toBe(2);
    at = { top: -200, bottom: -150 };
    expect(await visit()).toBe(3);
    // The header has scrolled away with the page, far above the link.
    bar = -500;
    expect(await visit()).toBe(4);
    at = { top: -20, bottom: 30 };
    expect(await visit()).toBe(4);
  });

  it('a link in the header itself is not behind the header', async () => {
    page(
      () => ({ top: 10, bottom: 54 }),
      () => 60,
    );
    const reveal = vi.fn();
    Element.prototype.scrollIntoView = reveal;
    const { router } = await renderSkill('/parent/skills/CNT');
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    fireEvent.click(await link(/^Other page$/));
    await screen.findByRole('heading', { name: 'Another page' });
    await router.navigate(-1);
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    expect(document.activeElement).toBe(await link(/^Other page$/));
    await new Promise((r) => requestAnimationFrame(r));
    expect(reveal).not.toHaveBeenCalled();
  });

  it('a skill opened some other way leads back to its own area, from the top', async () => {
    const window_ = page();
    await renderSkill('/parent/skills/CNT/CNT.06');
    fireEvent.click(await link(/^Back to Counting$/));
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    expect(window_.at()).toBe(0);
    expect(focused()).toBeNull();
  });

  it('takes the place once: choosing another child afterwards moves neither focus nor scroll', async () => {
    const window_ = page();
    await renderSkill('/parent/skills/CNT', true);
    window_.scroll(640);
    fireEvent.click(await link(/^Count and make sets to 20/));
    fireEvent.click(await link(/^Back to Counting$/));
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    expect(window_.at()).toBe(640);
    window_.scroll(20);
    const theo = screen.getByRole('radio', { name: 'Theo' });
    theo.focus();
    fireEvent.click(theo);
    await screen.findByText(/^Reading Theo/);
    await screen.findByRole('heading', { level: 2, name: 'Counting' });
    expect(window_.at()).toBe(20);
    expect(document.activeElement).toBe(theo);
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

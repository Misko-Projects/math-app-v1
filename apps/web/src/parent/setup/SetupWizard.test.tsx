import { AI_HELPER_NAME, type HealthResponse } from '@number-island/shared';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/AppServices';
import type { AppServices } from '@/app/boot/boot';
import { testDevice } from '@/app/boot/boot.test-support';
import { ApiError, type ParentApi } from '../api';
import { createParentGate } from '../gate';
import { ParentContextForTests } from '../ParentContext';
import { WHAT_IS_SENT } from '../settings/AiHelp';
import type { AiChoices, NewChild } from './family';
import { AiStep, ChildrenStep, DeviceStep, SetupWizard } from './SetupWizard';

afterEach(cleanup);

const kid = (id: string, name: string): NewChild => ({
  id,
  name,
  birthYear: 2019,
  grade: 'K',
  advanced: false,
});

function Children({ initial }: { initial: NewChild[] }) {
  const [kids, setKids] = useState(initial);
  return (
    <>
      <ChildrenStep kids={kids} setKids={setKids} onBack={() => {}} onNext={() => {}} />
      <output data-testid="kids">{kids.map((k) => k.name).join(',')}</output>
    </>
  );
}

describe('Setup Wizard: children', () => {
  it('keeps the open edit on its child when an earlier child is removed', () => {
    render(<Children initial={[kid('a', 'Mia'), kid('b', 'Leo')]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Leo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Mia' }));
    const name = screen.getByLabelText('First name or nickname') as HTMLInputElement;
    expect(name.value).toBe('Leo');
    fireEvent.change(name, { target: { value: 'Leonardo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByTestId('kids').textContent).toBe('Leonardo');
  });

  it('sets no limit on children: Add another child stays after eight', () => {
    const eight = Array.from({ length: 8 }, (_, i) => kid(`k${i}`, `Kid ${i}`));
    render(<Children initial={eight} />);
    fireEvent.click(screen.getByRole('button', { name: '+ Add another child' }));
    fireEvent.change(screen.getByLabelText('First name or nickname'), {
      target: { value: 'Nina' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add child' }));
    expect(screen.getByTestId('kids').textContent?.split(',')).toHaveLength(9);
    expect(screen.getByRole('button', { name: '+ Add another child' })).toBeTruthy();
  });
});

describe('Setup Wizard: this device', () => {
  it('when the server already has a family, joining is the way on', async () => {
    const onCreate = vi.fn(async () => ({
      text: 'This server already has a family. Join it with a code from a parent device, or with the parent passphrase.',
      closed: true,
    }));
    const router = createMemoryRouter([
      {
        path: '/',
        element: <DeviceStep onBack={() => {}} onCreate={onCreate} serverDone={false} />,
      },
      { path: '/join', element: <p>join page</p> },
    ]);
    render(<RouterProvider router={router} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create our island' }));
    });
    expect(screen.getByText(/This server already has a family/)).toBeTruthy();
    const create = screen.getByRole('button', { name: 'Create our island' }) as HTMLButtonElement;
    expect(create.disabled).toBe(true);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Join your family' }));
    });
    expect(router.state.location.pathname).toBe('/join');
    expect(onCreate).toHaveBeenCalledTimes(1);
  });
});

describe('Setup Wizard: a family on the server already', () => {
  const booted: AppServices[] = [];
  let restore = () => {};
  afterEach(() => {
    for (const s of booted.splice(0)) s.dispose();
    restore();
  });

  /** Fills the family and children steps, then taps Create our island once per `setup` answer. */
  async function runWizard(setup: ParentApi['setup']) {
    const device = testDevice();
    restore = device.enableLiveQueries();
    const app = await device.boot();
    booted.push(app);
    const login = vi.fn(async () => ({ expiresAt: 1 }));
    const api = {
      setup,
      login,
      logout: vi.fn(async () => {}),
      pairStart: vi.fn(),
      pairComplete: vi.fn(),
      pin: vi.fn(),
      health: vi.fn(),
    } as unknown as ParentApi;
    const gate = createParentGate({ store: app.store, api });
    const router = createMemoryRouter(
      [
        { path: '/setup', element: <SetupWizard /> },
        { path: '/join', element: <p>join page</p> },
        { path: '/parent', element: <p>parent area</p> },
      ],
      { initialEntries: ['/setup'] },
    );
    render(
      <AppProviders services={app}>
        <ParentContextForTests api={api} gate={gate}>
          <RouterProvider router={router} />
        </ParentContextForTests>
      </AppProviders>,
    );
    const type = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await screen.findByLabelText('Family name');
    type('Family name', 'Rivera');
    type('Parent passphrase', 'correct horse battery');
    type('Passphrase again', 'correct horse battery');
    type('Parent PIN', '2468');
    type('PIN again', '2468');
    fireEvent.click(screen.getByRole('button', { name: 'Next: children' }));
    type('First name or nickname', 'Mia');
    fireEvent.click(screen.getByRole('button', { name: 'Add child' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next: this device' }));
    const create = async () => {
      await act(async () => {
        fireEvent.click(await screen.findByRole('button', { name: 'Create our island' }));
      });
    };
    return { app, gate, login, create };
  }

  it('an existing family is never signed into or written to: the parent joins it instead', async () => {
    const { app, gate, login, create } = await runWizard(
      vi.fn(async () => {
        throw new ApiError('setup_closed', 409, 'closed');
      }),
    );
    await create();
    expect(await screen.findByText(/This server already has a family/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Join your family' })).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
    expect(gate.isUnlocked()).toBe(false);
    expect((await app.store.device()).deviceToken).toBeUndefined();
    expect(await app.store.allProfiles()).toEqual([]);
    expect((await app.store.allSettings()).some((s) => s.key === 'family')).toBe(false);
  });

  it('after an answer that may have been lost, says the island may be made, and to join it', async () => {
    const setup = vi
      .fn()
      .mockRejectedValueOnce(new ApiError('network', 0, 'offline'))
      .mockRejectedValue(new ApiError('setup_closed', 409, 'closed'));
    const { app, login, create } = await runWizard(setup);
    await create();
    expect(await screen.findByText(/Can’t reach your Number Island server/)).toBeTruthy();
    await create();
    expect(await screen.findByText(/Your island may have been made a moment ago/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Join your family' })).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
    expect(await app.store.allProfiles()).toEqual([]);
  });
});

describe('Setup Wizard: AI helpers', () => {
  it('saves a feature as off when the server turns out to have no key for it', async () => {
    let answer: (h: HealthResponse) => void = () => {};
    const api = {
      health: vi.fn(
        () =>
          new Promise<HealthResponse>((r) => {
            answer = r;
          }),
      ),
    } as unknown as ParentApi;
    const saved: AiChoices[] = [];
    render(
      <ParentContextForTests api={api}>
        <AiStep onDone={async (c) => void saved.push(c)} />
      </ParentContextForTests>,
    );
    // While the keys are still being checked, the switches wait…
    const first = screen.getAllByRole('switch')[0] as HTMLButtonElement;
    expect(first.disabled).toBe(true);
    fireEvent.click(first);
    // …then the server reports no key for it, and its switch stays locked Off.
    await act(async () => {
      answer({
        ok: true,
        version: '0',
        contentVersion: 'dev',
        ai: { feedback: false, vision: false, summary: false },
      });
    });
    // One control for every row: three switches, all Off, each locked with its reason.
    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(3);
    for (const sw of switches) {
      expect(sw.getAttribute('aria-checked')).toBe('false');
      expect(sw.getAttribute('aria-disabled')).toBe('true');
    }
    fireEvent.click(switches[0] as HTMLElement);
    expect(switches[0]?.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Save and finish' }));
    await act(async () => {});
    expect(saved).toEqual([{ feedback: false, parentSummary: false, avatarPhoto: false }]);
  });

  it('a failed save says so and can be tried again, with the same choices', async () => {
    const api = {
      health: vi.fn(async () => ({
        ok: true,
        version: '0',
        contentVersion: 'dev',
        ai: { feedback: true, vision: false, summary: false },
      })),
      aiConsent: vi.fn(async () => {}),
    } as unknown as ParentApi;
    const tries: AiChoices[] = [];
    const onDone = vi.fn(async (c: AiChoices) => {
      tries.push(c);
      if (tries.length === 1) throw new Error('QuotaExceededError');
    });
    render(
      <ParentContextForTests api={api}>
        <AiStep onDone={onDone} />
      </ParentContextForTests>,
    );
    const save = await screen.findByRole('button', { name: 'Save and finish' });
    fireEvent.click(screen.getAllByRole('switch')[0] as HTMLElement);
    await act(async () => {
      fireEvent.click(save);
    });
    expect(
      screen.getByText('Those choices didn’t save on this device. Please try again.'),
    ).toBeTruthy();
    const again = screen.getByRole('button', { name: 'Save and finish' }) as HTMLButtonElement;
    expect(again.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(again);
    });
    expect(tries).toEqual([
      { feedback: true, parentSummary: false, avatarPhoto: false },
      { feedback: true, parentSummary: false, avatarPhoto: false },
    ]);
  });

  const allKeys: HealthResponse = {
    ok: true,
    version: '0',
    contentVersion: 'dev',
    ai: { feedback: true, vision: true, summary: true },
    aiModels: { feedback: 'gpt-4o-mini', vision: null, summary: null },
    aiBudget: { monthlyUsd: 10, left: true },
  };

  it('posts the consent the parent chose before saving the switches, and says what is sent and where', async () => {
    const order: string[] = [];
    const consent: AiChoices[] = [];
    const api = {
      health: vi.fn(async () => allKeys),
      aiConsent: vi.fn(async (c: AiChoices) => {
        order.push('consent');
        consent.push(c);
      }),
    } as unknown as ParentApi;
    const saved: AiChoices[] = [];
    render(
      <ParentContextForTests api={api}>
        <AiStep
          onDone={async (c) => {
            order.push('save');
            saved.push(c);
          }}
        />
      </ParentContextForTests>,
    );
    const save = await screen.findByRole('button', { name: 'Save and finish' });
    const hints = screen.getByRole('switch', {
      name: new RegExp(`Hints from ${AI_HELPER_NAME}`),
    });
    expect(hints.textContent).toBe('');
    const row = hints.closest('li') as HTMLElement;
    expect(row.textContent).toContain(WHAT_IS_SENT);
    expect(row.textContent).toContain('It goes to OpenAI, model gpt-4o-mini.');
    expect(row.textContent).toContain('$10 a month for your whole family');
    fireEvent.click(hints);
    // The weekly summary too: posted as the parent chose it.
    fireEvent.click(screen.getAllByRole('switch')[1] as HTMLElement);
    await act(async () => {
      fireEvent.click(save);
    });
    const chosen = { feedback: true, parentSummary: true, avatarPhoto: false };
    expect(consent).toEqual([chosen]);
    expect(saved).toEqual([chosen]);
    expect(order).toEqual(['consent', 'save']);
  });

  it('when this month’s budget is used up, the hints are not offered and are saved off', async () => {
    const aiConsent = vi.fn(async () => {});
    const api = {
      health: vi.fn(async () => ({ ...allKeys, aiBudget: { monthlyUsd: 10, left: false } })),
      aiConsent,
    } as unknown as ParentApi;
    const saved: AiChoices[] = [];
    render(
      <ParentContextForTests api={api}>
        <AiStep onDone={async (c) => void saved.push(c)} />
      </ParentContextForTests>,
    );
    const save = await screen.findByRole('button', { name: 'Save and finish' });
    // Shown locked Off with the reason, for the hints and the weekly summary alike.
    const hints = screen.getByRole('switch', { name: new RegExp(`Hints from ${AI_HELPER_NAME}`) });
    expect(hints.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(hints);
    expect(hints.getAttribute('aria-checked')).toBe('false');
    expect(screen.getAllByText(/This month’s AI budget of \$10 is used up\./)).toHaveLength(3);
    expect(screen.queryByText(/It goes to OpenAI/)).toBeNull();
    await act(async () => {
      fireEvent.click(save);
    });
    expect(aiConsent).not.toHaveBeenCalled();
    expect(saved).toEqual([{ feedback: false, parentSummary: false, avatarPhoto: false }]);
  });

  it('the photo row is a real switch: on, it posts its consent and saves the family switch', async () => {
    const aiConsent = vi.fn(async () => {});
    const api = { health: vi.fn(async () => allKeys), aiConsent } as unknown as ParentApi;
    const saved: AiChoices[] = [];
    render(
      <ParentContextForTests api={api}>
        <AiStep onDone={async (c) => void saved.push(c)} />
      </ParentContextForTests>,
    );
    const save = await screen.findByRole('button', { name: 'Save and finish' });
    const photo = screen.getByRole('switch', { name: /^Make a look from a photo/ });
    expect(photo.getAttribute('aria-disabled')).not.toBe('true');
    expect(screen.getByText(/One photo, made smaller|one photo, made smaller/)).toBeTruthy();
    expect(screen.getByText(/At most 3 photos a day\./)).toBeTruthy();
    fireEvent.click(photo);
    await act(async () => {
      fireEvent.click(save);
    });
    const chosen = { feedback: false, parentSummary: false, avatarPhoto: true };
    expect(aiConsent).toHaveBeenCalledWith(chosen);
    expect(saved).toEqual([chosen]);
  });

  it('a consent the server did not take saves nothing and says so; all off posts nothing', async () => {
    const aiConsent = vi.fn(async () => {
      throw new ApiError('network', 0, 'offline');
    });
    const api = { health: vi.fn(async () => allKeys), aiConsent } as unknown as ParentApi;
    const saved: AiChoices[] = [];
    render(
      <ParentContextForTests api={api}>
        <AiStep onDone={async (c) => void saved.push(c)} />
      </ParentContextForTests>,
    );
    const save = await screen.findByRole('button', { name: 'Save and finish' });
    fireEvent.click(screen.getAllByRole('switch')[0] as HTMLElement);
    await act(async () => {
      fireEvent.click(save);
    });
    expect(saved).toEqual([]);
    expect(screen.getByText(/Couldn’t reach your Number Island server/)).toBeTruthy();
    // Turned off again: nothing to consent to, so nothing is posted and the wizard finishes.
    fireEvent.click(screen.getAllByRole('switch')[0] as HTMLElement);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save and finish' }));
    });
    expect(aiConsent).toHaveBeenCalledTimes(1);
    expect(saved).toEqual([{ feedback: false, parentSummary: false, avatarPhoto: false }]);
  });
});

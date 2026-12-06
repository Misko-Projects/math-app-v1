import { describe, expect, it, vi } from 'vitest';
import { ApiError, createParentApi } from './api';

const DEVICE = '019a0000-0000-7000-8000-00000000d001';

function reply(status: number, body: unknown) {
  return vi.fn(
    async (_input: string, _init?: RequestInit) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
  );
}

describe('ParentApi: devices (08 §2)', () => {
  it('lists the family’s devices with the parent cookie, no token', async () => {
    const devices = [
      { id: DEVICE, name: 'Kitchen iPad', createdAt: 1, lastSeenAt: 2, revokedAt: null },
    ];
    const f = reply(200, { devices });
    expect(await createParentApi(f).listDevices()).toEqual(devices);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/devices');
    expect(init.method).toBe('GET');
    expect(init.credentials).toBe('same-origin');
    expect((init.headers as Record<string, string>).authorization).toBeUndefined();
  });

  it('revokes one device by id, as JSON (the CSRF rule)', async () => {
    const f = reply(200, { ok: true });
    await createParentApi(f).revokeDevice(DEVICE);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`/api/devices/${DEVICE}`);
    expect(init.method).toBe('DELETE');
    expect((init.headers as Record<string, string>)['content-type']).toBe('application/json');
  });

  it('an ended parent session is a typed error the page can name', async () => {
    const f = reply(401, { error: { code: 'unauthorized', message: 'Parent sign-in required.' } });
    await expect(createParentApi(f).listDevices()).rejects.toMatchObject({
      code: 'unauthorized',
      status: 401,
    });
  });

  it('no server is a network error; a malformed list is a bad response', async () => {
    const down = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(createParentApi(down).listDevices()).rejects.toMatchObject({ code: 'network' });
    const odd = reply(200, { devices: [{ id: 'x' }] });
    const err = await createParentApi(odd)
      .listDevices()
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('bad_response');
  });
});

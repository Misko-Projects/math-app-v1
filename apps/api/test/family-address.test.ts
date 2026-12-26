import { env } from 'cloudflare:workers';
import {
  apiRoutes,
  familyAddressNameSchema,
  healthResponseSchema,
  newId,
} from '@number-island/shared';
import { describe, expect, it, vi } from 'vitest';
import { createDb } from '../src/db/client';
import { devices, families, parentCredentials } from '../src/db/schema';
import { app } from '../src/index';
import { hashSecret, randomToken, sha256Hex } from '../src/lib/crypto';
import { expectError, PASSPHRASE, PIN, sessionCookie, setupFamily } from './helpers';

const base = 'localhost';
const rivers = 'rivers.localhost';
const lake = 'lake.localhost';

function request(host: string, path: string, init: RequestInit = {}) {
  return app.request(`http://${host}:8787${path}`, init, { ...env, FAMILY_ADDRESS_BASE: base });
}

function post(host: string, path: string, body: unknown, headers: Record<string, string> = {}) {
  return request(host, path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

// Only fixtures can add a family below the base. Use real credentials, tokens and sessions.
async function seedFamily(host: string, passphrase: string, pin: string) {
  const db = createDb(env.DB);
  const familyId = newId();
  const deviceId = newId();
  const token = randomToken();
  const addressName = host.split('.')[0] as string;
  await db
    .insert(families)
    .values({ id: familyId, name: 'Family', addressName, createdAt: 1, setupComplete: true });
  await db.insert(parentCredentials).values({
    familyId,
    passphraseHash: await hashSecret(passphrase, 1000),
    pinHash: await hashSecret(pin, 1000),
    updatedAt: 1,
  });
  await db.insert(devices).values({
    id: deviceId,
    familyId,
    name: addressName,
    tokenHash: await sha256Hex(token),
    createdAt: 1,
  });
  const cookie = sessionCookie(await post(host, '/api/auth/login', { passphrase }));
  return { host, passphrase, pin, cookie, deviceId, authorization: `Bearer ${token}` };
}

async function twoFamilies() {
  const a = await seedFamily(rivers, PASSPHRASE, PIN);
  const b = await seedFamily(lake, 'another long passphrase', '5678');
  return [a, b] as const;
}

describe('family addresses', () => {
  it('keeps the original family at the base and ignores ports and forwarded hosts', async () => {
    const { cookie } = await setupFamily();
    const health = await request('LOCALHOST', '/api/health');
    expect(healthResponseSchema.parse(await health.json()).familyAddressing).toBe(true);
    expect((await request(base, '/api/devices', { headers: { cookie } })).status).toBe(200);
    expect((await post(base, '/api/auth/login', { passphrase: PASSPHRASE })).status).toBe(200);
    for (const host of ['other.test', 'notlocalhost', 'a.b.localhost', 'www.localhost', rivers]) {
      await expectError(
        await request(host, '/api/devices', { headers: { cookie, 'x-forwarded-host': base } }),
        403,
        'unknown_family',
      );
    }
  });

  it('allows first setup only at the base and keeps setup closed thereafter', async () => {
    const body = { familyName: 'Family', passphrase: PASSPHRASE, pin: PIN, deviceName: 'Tablet' };
    await expectError(await post(rivers, '/api/setup', body), 403, 'unknown_family');
    expect((await post(base, '/api/setup', body)).status).toBe(201);
    await expectError(await post(base, '/api/setup', body), 409, 'setup_closed');
    await expectError(await post(lake, '/api/setup', body), 403, 'unknown_family');
    expect(await env.DB.prepare('SELECT count(*) FROM families').first('count(*)')).toBe(1);
  });

  it('checks exactly one hash on both a successful and a failed login', async () => {
    const [a, b] = await twoFamilies();
    const derive = vi.spyOn(crypto.subtle, 'deriveBits');
    try {
      for (const [own, other] of [
        [a, b],
        [b, a],
      ] as const) {
        derive.mockClear();
        const login = await post(own.host.toUpperCase(), '/api/auth/login', {
          passphrase: own.passphrase,
        });
        expect(login.status).toBe(200);
        expect(derive).toHaveBeenCalledTimes(1);
        const list = await request(own.host, '/api/devices', {
          headers: { cookie: sessionCookie(login) },
        });
        expect(await list.json()).toMatchObject({ devices: [{ id: own.deviceId }] });
        derive.mockClear();
        await expectError(
          await post(own.host, '/api/auth/login', { passphrase: other.passphrase }),
          401,
          'invalid_credentials',
        );
        expect(derive).toHaveBeenCalledTimes(1);
      }
    } finally {
      derive.mockRestore();
    }
  });

  it('rejects foreign credentials before reading data, recording activity, charging PIN tries or revoking sessions', async () => {
    const [a, b] = await twoFamilies();
    for (const [own, other] of [
      [a, b],
      [b, a],
    ] as const) {
      const { host, cookie, authorization } = own;
      await expectError(
        await request(other.host, '/api/export', { headers: { cookie } }),
        401,
        'unauthorized',
      );
      await expectError(
        await post(other.host, '/api/auth/logout', {}, { cookie }),
        401,
        'unauthorized',
      );
      await expectError(
        await post(other.host, '/api/auth/pin', { pin: own.pin }, { authorization }),
        401,
        'unauthorized',
      );
      await expectError(
        await post(
          other.host,
          '/api/sync',
          { cursor: null, events: [], profiles: [], settings: [] },
          { authorization },
        ),
        401,
        'unauthorized',
      );
      expect(
        await env.DB.prepare('SELECT last_seen_at FROM devices WHERE id = ?')
          .bind(own.deviceId)
          .first(),
      ).toEqual({ last_seen_at: null });
      expect(await env.DB.prepare('SELECT * FROM rate_limits').first()).toBeNull();
      expect((await request(host, '/api/devices', { headers: { cookie } })).status).toBe(200);
      await expectError(
        await post(host, '/api/auth/pin', { pin: other.pin }, { authorization }),
        401,
        'invalid_pin',
      );
      const pin = await post(host, '/api/auth/pin', { pin: own.pin }, { authorization });
      const headers = { cookie: sessionCookie(pin) };
      expect((await request(host, '/api/devices', { headers })).status).toBe(200);
      await expectError(
        await request(other.host, '/api/devices', { headers }),
        401,
        'unauthorized',
      );
    }
  });

  it('enforces canonical labels in the shared schema and in D1, including unique base and named addresses', async () => {
    const insert = (name: string) =>
      env.DB.prepare(
        'INSERT INTO families (id, name, address_name, created_at) VALUES (?, ?, ?, 1)',
      )
        .bind(newId(), 'Family', name)
        .run();
    expect(familyAddressNameSchema.safeParse('').success).toBe(false);
    await insert('');
    await expect(insert('')).rejects.toThrow(/UNIQUE/);
    for (const name of ['a', 'river-2', '9'.repeat(63)]) {
      expect(familyAddressNameSchema.safeParse(name).success).toBe(true);
      await insert(name);
      await expect(insert(name)).rejects.toThrow(/UNIQUE/);
    }
    for (const name of [
      'River-2',
      'www',
      'api',
      'admin',
      'a'.repeat(64),
      'a.b',
      '-a',
      'a-',
      'a_b',
      'a b',
      'é',
    ]) {
      expect(familyAddressNameSchema.safeParse(name).success).toBe(false);
      await expect(insert(name)).rejects.toThrow(/CHECK/);
    }
  });

  it('rejects every API route at an unclaimed address before validation or writes', async () => {
    for (const { method, path } of Object.values(apiRoutes)) {
      const res = await request(rivers, path, { method });
      expect(res.status, path).toBe(403);
      expect(await res.json()).toEqual({
        error: { code: 'unknown_family', message: 'No island at this address.' },
      });
      expect(res.headers.get('cache-control')).toBe('no-store');
    }
    for (const table of ['families', 'parent_sessions', 'devices', 'rate_limits']) {
      expect(await env.DB.prepare(`SELECT * FROM ${table}`).first()).toBeNull();
    }
  });
});

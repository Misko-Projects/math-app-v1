import { env } from 'cloudflare:workers';
import {
  AVATAR_OPTIONS,
  type AvatarFromPhotoResponse,
  avatarVisionSchema,
  defaultFamilySettings,
  newId,
} from '@number-island/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnthropicProvider } from '../src/ai/anthropic';
import { AVATAR_MAX_TOKENS, AVATAR_SYSTEM_PROMPT } from '../src/ai/avatar/prompt';
import { MOCK_LOOK, MockProvider } from '../src/ai/mock';
import { resetModelStatusMemory } from '../src/ai/model-status';
import { setProviderFactoryForTests } from '../src/ai/providers';
import type { VisionRequest } from '../src/ai/types';
import { app } from '../src/index';
import { aiEnv, anthropicReply, jsonResponse, stubFetch } from './ai-helpers';
import { api, expectError, ORIGIN, pairDevice, profileFor, setupFamily, syncOk } from './helpers';
import { concat, filler, jpegBytes } from './jpeg-bytes';

// POST /api/ai/avatar-from-photo (07 §4, #24): parent only, both switches, a JPEG of at most 2 MB,
// 3 tries a family a day in its own time zone, the monthly budget, an enum-only reply, and a photo
// that never reaches a store, a log or a response.

/** A stand-in JPEG made of bytes, not a picture of anyone: every marker, filler for the picture. */
const standInJpeg = (size = 4000) => jpegBytes({ size });
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const PHOTO = standInJpeg();
const PHOTO_B64 = b64(PHOTO);
/** A piece from the middle of the photo's base64, searched for everywhere afterwards. */
const PIECE = PHOTO_B64.slice(1000, 1064);
/** The same bytes as hex, for a store that kept them raw. */
const PIECE_HEX = Array.from(PHOTO.subarray(800, 832), (b) => b.toString(16).padStart(2, '0')).join(
  '',
);

const visionEnv = (over: Parameters<typeof aiEnv>[0] = {}) =>
  aiEnv({ AI_VISION_PROVIDER: 'mock', AI_VISION_MODEL: 'mock-1', ...over });

async function photoFamily(
  opts: { on?: boolean | 'missing'; consent?: boolean; timezone?: string } = {},
) {
  const family = await setupFamily();
  const device = await pairDevice(family.cookie);
  if (opts.consent ?? true) {
    const res = await api('/api/ai/consent', {
      cookie: family.cookie,
      body: { avatarPhoto: true },
    });
    expect(res.status).toBe(200);
  }
  const value: Record<string, unknown> = {
    ...defaultFamilySettings(opts.timezone ?? 'UTC'),
    'ai.avatarPhoto': opts.on !== false,
  };
  const child = profileFor(family.familyId, { name: 'Ada' });
  await syncOk(device.deviceToken, {
    profiles: [child],
    settings: [{ key: 'family', value, updatedAt: Date.now() }],
  });
  // A stored family document without the switch (sync refuses one, so it is written directly).
  if (opts.on === 'missing')
    await env.DB.prepare(
      `UPDATE settings SET value_json = json_remove(value_json, '$."ai.avatarPhoto"')
       WHERE family_id = ?1 AND key = 'family'`,
    )
      .bind(family.familyId)
      .run();
  return { ...family, token: device.deviceToken, deviceId: device.deviceId, child };
}

async function post(
  auth: { cookie?: string; token?: string },
  body: unknown,
  workerEnv = visionEnv(),
  raw?: string,
) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (auth.cookie) headers.cookie = auth.cookie;
  if (auth.token) headers.authorization = `Bearer ${auth.token}`;
  return app.request(
    `${ORIGIN}/api/ai/avatar-from-photo`,
    { method: 'POST', headers, body: raw ?? JSON.stringify(body) },
    workerEnv,
  );
}

const photoBody = (data = PHOTO_B64, mediaType = 'image/jpeg') => ({ photo: { mediaType, data } });

async function answer(res: Response): Promise<AvatarFromPhotoResponse> {
  expect(res.status).toBe(200);
  return (await res.json()) as AvatarFromPhotoResponse;
}

let mock: MockProvider;
beforeEach(() => {
  resetModelStatusMemory();
  mock = new MockProvider();
  setProviderFactoryForTests(() => mock);
});
afterEach(() => {
  setProviderFactoryForTests();
  vi.restoreAllMocks();
});

describe('POST /api/ai/avatar-from-photo', () => {
  it('hands the photo bytes to the vision provider once and answers creator ids only', async () => {
    const { cookie } = await photoFamily();
    let seen: VisionRequest<unknown> | null = null;
    setProviderFactoryForTests(() => ({
      name: 'spy',
      generateJson: () => Promise.reject(new Error('not this')),
      analyzeImage: (req) => {
        seen = req as VisionRequest<unknown>;
        return mock.analyzeImage(req);
      },
    }));
    const res = await answer(await post({ cookie }, photoBody()));
    expect(res).toStrictEqual({ suggestion: { ...MOCK_LOOK }, triesLeft: 2, refused: null });
    const req = seen as unknown as VisionRequest<unknown>;
    expect(req.system).toBe(AVATAR_SYSTEM_PROMPT);
    expect(req.schema).toBe(avatarVisionSchema);
    expect(req.maxTokens).toBe(AVATAR_MAX_TOKENS);
    expect(req.image.mediaType).toBe('image/jpeg');
    expect(Array.from(req.image.data)).toEqual(Array.from(PHOTO));
  });

  it('the schema is generated from the creator lists: every field an enum, objects strict', () => {
    const look = avatarVisionSchema.shape.look.unwrap();
    expect(look.shape.skinTone.options).toEqual(AVATAR_OPTIONS.skinTone.map((o) => o.id));
    expect(look.shape.hairStyle.options).toEqual(AVATAR_OPTIONS.hairStyle.map((o) => o.id));
    expect(look.shape.hairColor.options).toEqual(AVATAR_OPTIONS.hairColor.map((o) => o.id));
    expect(look.shape.eyeColor.options).toEqual(AVATAR_OPTIONS.eyeColor.map((o) => o.id));
    expect(look.shape.eyebrows.options).toEqual(AVATAR_OPTIONS.eyebrows.map((o) => o.id));
    expect(look.shape.glasses.unwrap().options).toEqual(AVATAR_OPTIONS.glasses.map((o) => o.id));
    expect(Object.keys(look.shape).sort()).toEqual(
      ['eyeColor', 'eyebrows', 'freckles', 'glasses', 'hairColor', 'hairStyle', 'skinTone'].sort(),
    );
  });

  describe('refused before any provider call', () => {
    it('no parent session, or a device token: 401', async () => {
      const { token } = await photoFamily();
      await expectError(await post({}, photoBody()), 401, 'unauthorized');
      await expectError(await post({ token }, photoBody()), 401, 'unauthorized');
      expect(mock.calls).toHaveLength(0);
    });

    for (const [name, opts] of [
      ['the switch off', { on: false }],
      ['the consent missing', { consent: false }],
      ['the setting missing from the family document', { on: 'missing' as const }],
    ] as const) {
      it(`${name}: 403`, async () => {
        const { cookie } = await photoFamily(opts);
        await expectError(await post({ cookie }, photoBody()), 403, 'forbidden');
        expect(mock.calls).toHaveLength(0);
      });
    }

    it('a PNG, text that is not base64, or another media type: 400', async () => {
      const { cookie } = await photoFamily();
      const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
      for (const body of [
        photoBody(b64(png)),
        photoBody('this is not base64!'),
        photoBody(PHOTO_B64, 'image/png'),
      ]) {
        const res = await post({ cookie }, body);
        expect(res.status).toBe(400);
        expect(await res.text()).not.toContain(PIECE);
      }
      expect(mock.calls).toHaveLength(0);
    });

    it('bytes that are not one whole JPEG of at most 768 px: 400, the same error, no provider call, no try used', async () => {
      const { cookie } = await photoFamily();
      for (const bytes of [
        concat([0xff, 0xd8, 0xff, 0xe0], filler(4000), [0xff, 0xd9]), // the signature alone
        concat(PHOTO, [0x00, 0x01]), // something riding after EOI
        PHOTO.subarray(0, PHOTO.length - 2), // cut short
        jpegBytes({ width: 769 }),
        jpegBytes({ frame: 0xc3 }),
        jpegBytes({ scanIds: [[1, 2, 9]] }), // a scan naming a component the frame lacks
      ]) {
        await expectError(await post({ cookie }, photoBody(b64(bytes))), 400, 'validation_failed');
      }
      expect(mock.calls).toHaveLength(0);
      const ok = await answer(await post({ cookie }, photoBody()));
      expect(ok.triesLeft).toBe(2);
    });

    it('a body over 2 MB: 413', async () => {
      const { cookie } = await photoFamily();
      const big = `{"photo":{"mediaType":"image/jpeg","data":"${'A'.repeat(2_100_000)}"}}`;
      await expectError(await post({ cookie }, null, visionEnv(), big), 413, 'payload_too_large');
      expect(mock.calls).toHaveLength(0);
    });
  });

  describe('null for every reply that is not exactly a look of creator ids', () => {
    const good = { people: 'one', look: { ...MOCK_LOOK } };
    const cases: [string, unknown][] = [
      ['a value outside an enum', { ...good, look: { ...MOCK_LOOK, hairStyle: 'mohawk' } }],
      ['an extra field', { ...good, age: 6 }],
      [
        'a free-text field beside valid ids',
        { ...good, look: { ...MOCK_LOOK, note: 'a smiling child' } },
      ],
      ['an empty object', {}],
      ['no face', { people: 'none', look: null }],
      ['more than one person', { people: 'more', look: { ...MOCK_LOOK } }],
    ];
    for (const [name, value] of cases) {
      it(name, async () => {
        const { cookie } = await photoFamily();
        mock = new MockProvider({ '*': { value } });
        const res = await answer(await post({ cookie }, photoBody()));
        expect(res.suggestion).toBeNull();
        expect(res.refused).toBeNull();
      });
    }

    it('a refusal from Anthropic', async () => {
      const { cookie } = await photoFamily();
      const stub = stubFetch(() => jsonResponse(anthropicReply('', 'refusal')));
      setProviderFactoryForTests(
        () =>
          new AnthropicProvider({
            apiKey: 'test-key',
            model: 'claude-opus-5-5',
            fetch: stub.fetch,
          }),
      );
      const workerEnv = visionEnv({
        AI_VISION_PROVIDER: 'anthropic',
        AI_VISION_MODEL: 'claude-opus-5-5',
        ANTHROPIC_API_KEY: 'test-key',
      });
      const res = await answer(await post({ cookie }, photoBody(), workerEnv));
      expect(res.suggestion).toBeNull();
      expect(stub.sent).toHaveLength(1);
    });

    it('a retryable failure (503): the photo is still sent once, and one try is used', async () => {
      const { cookie } = await photoFamily();
      const stub = stubFetch(() => jsonResponse({ type: 'error' }, 503));
      setProviderFactoryForTests(
        () =>
          new AnthropicProvider({
            apiKey: 'test-key',
            model: 'claude-opus-5-5',
            fetch: stub.fetch,
          }),
      );
      const workerEnv = visionEnv({
        AI_VISION_PROVIDER: 'anthropic',
        AI_VISION_MODEL: 'claude-opus-5-5',
        ANTHROPIC_API_KEY: 'test-key',
      });
      const res = await answer(await post({ cookie }, photoBody(), workerEnv));
      expect(res.suggestion).toBeNull();
      expect(res.triesLeft).toBe(2);
      expect(stub.sent).toHaveLength(1);
    });
  });

  it('no key, or the budget spent: null, and the try is given back', async () => {
    const { cookie } = await photoFamily();
    setProviderFactoryForTests();
    const none = visionEnv({
      AI_VISION_PROVIDER: 'anthropic',
      AI_VISION_MODEL: 'claude-opus-5-5',
      ANTHROPIC_API_KEY: '',
    });
    expect(await answer(await post({ cookie }, photoBody(), none))).toStrictEqual({
      suggestion: null,
      triesLeft: 3,
      refused: null,
    });
    setProviderFactoryForTests(() => mock);
    const spent = visionEnv({ AI_MONTHLY_BUDGET_USD: '0' });
    expect((await answer(await post({ cookie }, photoBody(), spent))).triesLeft).toBe(3);
    expect(mock.calls).toHaveLength(0);
  });

  it('3 photos a family a day; the 4th is refused with no provider call', async () => {
    const { cookie } = await photoFamily();
    for (const left of [2, 1, 0])
      expect((await answer(await post({ cookie }, photoBody()))).triesLeft).toBe(left);
    expect(await answer(await post({ cookie }, photoBody()))).toStrictEqual({
      suggestion: null,
      triesLeft: 0,
      refused: 'tries',
    });
    expect(mock.calls).toHaveLength(3);
  });

  it('the day is the family’s own: Chicago’s evening is still Chicago’s day', async () => {
    const { cookie } = await photoFamily({ timezone: 'America/Chicago' });
    // 03:30 UTC is 21:30 or 22:30 the day before in Chicago.
    const at = Date.UTC(2026, 11, 10, 3, 30);
    vi.spyOn(Date, 'now').mockReturnValue(at);
    await answer(await post({ cookie }, photoBody()));
    const rows = await env.DB.prepare("SELECT day FROM ai_usage WHERE feature = 'vision.day'").all<{
      day: string;
    }>();
    expect(rows.results.map((r) => r.day)).toContain('2026-12-09');
  });
});

describe('the photo never reaches a store, a log or a response', () => {
  it('after one good request: not in any D1 table, not in ai_cache, not in a log line', async () => {
    const logs: string[] = [];
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const)
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
        logs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
      });
    const { cookie } = await photoFamily();
    const cacheBefore = await env.DB.prepare('SELECT COUNT(*) AS n FROM ai_cache').first<{
      n: number;
    }>();
    const res = await post({ cookie }, photoBody());
    const text = await res.text();
    expect(text).not.toContain(PIECE);

    const tables = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'",
    ).all<{ name: string }>();
    expect(tables.results.length).toBeGreaterThan(5);
    for (const { name } of tables.results) {
      const rows = await env.DB.prepare(`SELECT * FROM "${name}"`).all();
      const dump = JSON.stringify(rows.results);
      expect(dump, name).not.toContain(PIECE);
      expect(dump.toLowerCase(), name).not.toContain(PIECE_HEX);
    }
    const cacheAfter = await env.DB.prepare('SELECT COUNT(*) AS n FROM ai_cache').first<{
      n: number;
    }>();
    expect(cacheAfter?.n).toBe(cacheBefore?.n);
    for (const line of logs) expect(line).not.toContain(PIECE);
  });

  it('the metering rows hold the feature, model, counts and cost only', async () => {
    const { cookie, familyId } = await photoFamily();
    await answer(await post({ cookie }, photoBody()));
    const rows = await env.DB.prepare('SELECT * FROM ai_usage WHERE family_id = ?1')
      .bind(familyId)
      .all<Record<string, unknown>>();
    const features = rows.results.map((r) => r.feature);
    expect(features).toContain('vision');
    expect(features).toContain('vision.day');
    for (const r of rows.results)
      for (const v of Object.values(r))
        expect(typeof v === 'number' || typeof v === 'string' || v === null).toBe(true);
    expect(JSON.stringify(rows.results)).not.toContain(PIECE);
  });
});

describe('avatar.suggestion events on the sync push path', () => {
  it('a strict payload: an extra field (a photo riding along) is refused, ids only are kept', async () => {
    const { token, familyId, child, deviceId } = await photoFamily();
    const event = (payload: Record<string, unknown>) => ({
      id: newId(),
      familyId,
      childId: child.id,
      deviceId,
      ts: Date.now(),
      type: 'avatar.suggestion',
      v: 1,
      payload,
      contentVersion: 'c0ffee12',
    });
    const look = { ...MOCK_LOOK };
    const good = event({ suggestionId: newId(), action: 'offered', look });
    const extra = event({
      suggestionId: newId(),
      action: 'offered',
      look,
      photo: PHOTO_B64.slice(0, 200),
    });
    const extraInLook = event({
      suggestionId: newId(),
      action: 'offered',
      look: { ...look, photo: 'x' },
    });
    const closedWithLook = event({ suggestionId: newId(), action: 'used', look });
    // A recognised field holding something that is not a creator choice (text, a photo piece).
    const offList = event({
      suggestionId: newId(),
      action: 'offered',
      look: { ...look, hairStyle: PHOTO_B64.slice(0, 64) },
    });
    const res = await syncOk(token, {
      events: [good, extra, extraInLook, closedWithLook, offList],
    });
    expect(res.accepted).toEqual([good.id]);
    expect(res.rejected.map((r) => r.index)).toEqual([1, 2, 3, 4]);
    const pulled = await syncOk(token, { events: [] });
    expect(JSON.stringify(pulled)).not.toContain(PHOTO_B64.slice(0, 64));
  });
});

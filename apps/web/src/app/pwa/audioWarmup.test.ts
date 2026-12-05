// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { clipRank, type WarmupCache, warmAudio, warmupOrder } from './audioWarmup';

const ORIGIN = 'https://island.test';
const hex = (n: number) => n.toString(16).padStart(16, '0');
const file = (n: number) => `${hex(n)}.ogg`;

/** A Cache API stand-in keyed by path. */
function fakeCache(paths: string[] = []) {
  const store = new Map<string, Response>(paths.map((p) => [p, new Response('old')]));
  const cache: WarmupCache = {
    keys: async () => [...store.keys()].map((p) => new Request(`${ORIGIN}${p}`)),
    match: async (url) => store.get(url),
    put: async (url, res) => void store.set(url, res),
    delete: async (req) => store.delete(new URL(req.url).pathname),
  };
  return { cache, store };
}

function manifestOf(clips: Record<string, string>) {
  return { clips: Object.fromEntries(Object.entries(clips).map(([id, f]) => [id, { file: f }])) };
}

function network(manifest: unknown, fail: Set<string> = new Set()) {
  return vi.fn(async (url: string) => {
    if (url === '/audio/manifest.json') return Response.json(manifest);
    if (fail.has(url)) throw new TypeError('offline');
    return new Response('opus', { status: 200 });
  });
}

describe('narration warm-up (02 §6)', () => {
  it('fetches only clips not cached, a shared file once, and prunes clips the manifest dropped', async () => {
    const { cache, store } = fakeCache([`/audio/${file(1)}`, `/audio/${file(9)}`, '/index.html']);
    const fetch = network(
      manifestOf({ 'tp.a#0': file(1), 'h.b#0': file(2), 'fb.c#0': file(2), 'ls.d#0': file(3) }),
    );
    const r = await warmAudio({ fetch, openCache: async () => cache, origin: ORIGIN });
    expect(r).toEqual({ wanted: 3, alreadyCached: 1, fetched: 2, failed: 0, pruned: 1 });
    expect([...store.keys()].sort()).toEqual(
      ['/audio/' + file(1), '/audio/' + file(2), '/audio/' + file(3), '/index.html'].sort(),
    );
    // Only the manifest and the two missing clips went to the network.
    expect(fetch.mock.calls.map((c) => c[0])).toEqual([
      '/audio/manifest.json',
      `/audio/${file(2)}`,
      `/audio/${file(3)}`,
    ]);
  });

  it('is resumable: failures are quiet, and the next run fetches only what is still missing', async () => {
    const { cache } = fakeCache();
    const clips = manifestOf({ 'tp.a#0': file(1), 'tp.b#0': file(2), 'tp.c#0': file(3) });
    const first = await warmAudio({
      fetch: network(clips, new Set([`/audio/${file(2)}`])),
      openCache: async () => cache,
      origin: ORIGIN,
    });
    expect(first).toMatchObject({ fetched: 2, failed: 1 });

    const fetch = network(clips);
    const second = await warmAudio({ fetch, openCache: async () => cache, origin: ORIGIN });
    expect(second).toEqual({ wanted: 3, alreadyCached: 2, fetched: 1, failed: 0, pruned: 0 });
    expect(fetch.mock.calls.map((c) => c[0])).toEqual([
      '/audio/manifest.json',
      `/audio/${file(2)}`,
    ]);
  });

  it('keeps no more than the given number of requests in flight', async () => {
    const { cache } = fakeCache();
    const clips: Record<string, string> = {};
    for (let i = 0; i < 20; i++) clips[`tp.x${i}#0`] = file(i);
    let inFlight = 0;
    let peak = 0;
    const fetch = vi.fn(async (url: string) => {
      if (url.endsWith('manifest.json')) return Response.json(manifestOf(clips));
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 1));
      inFlight -= 1;
      return new Response('opus');
    });
    const r = await warmAudio({
      fetch,
      openCache: async () => cache,
      origin: ORIGIN,
      concurrency: 6,
    });
    expect(r.fetched).toBe(20);
    expect(peak).toBe(6);
  });

  it('warms in the order a child hears: prompts, then hints and feedback, then the rest, tap names last', () => {
    expect(clipRank('tp.ADD.01.t2.prompt#0')).toBe(0);
    expect(clipRank('glim:num.23#0')).toBe(0);
    expect(clipRank('h.add.count-on#0')).toBe(1);
    expect(clipRank('ui.island.displaced#0')).toBe(2);
    expect(clipRank('ui.widget.tenframe#0')).toBe(3);
    expect(
      warmupOrder(
        manifestOf({
          'ui.sprite.x#0': file(1),
          'ls.a#0': file(2),
          'fb.b#0': file(3),
          'p.story.c#0': file(4),
          // A tap name sharing a prompt's file is warmed with the prompt.
          'ui.widget.y#0': file(4),
        }).clips,
      ),
    ).toEqual([file(4), file(3), file(2), file(1)]);
  });

  it('does nothing when the manifest cannot be read', async () => {
    const { cache, store } = fakeCache([`/audio/${file(1)}`]);
    const fetch = vi.fn(async () => new Response('', { status: 503 }));
    const r = await warmAudio({ fetch, openCache: async () => cache, origin: ORIGIN });
    expect(r).toEqual({ wanted: 0, alreadyCached: 0, fetched: 0, failed: 0, pruned: 0 });
    expect(store.size).toBe(1);
  });
});

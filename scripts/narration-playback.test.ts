// Cross-package check for A02 (07 §3) against A01 (02 §5.5): the narration renderer's output is
// something the AudioManager actually plays. It lives in the repo-level `scripts` project because
// tools/narration may not import packages/ui, nor the reverse (02 §2).
//
// 1. The stub provider renders the real content build; A01's manifest loader accepts the manifest,
//    and A01's planner finds every clip of every line in it (so no line falls back to Web Speech).
// 2. A01's WebAudioManager plays stitched lines from those files, using the sentence-final
//    `num.<n>.end#0` clip when a number ends the sentence, and the guide's own `guide:num.*` clips in
//    the guide's lines (02 §5.5).
// 3. The committed render (apps/web/public/audio) is a valid manifest whose files all exist, and
//    it has every per-voice clip voices.yaml asks for.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AudioManifest, GameData, NarrationJson } from '../packages/shared/src/index';
import {
  type AudioEvent,
  createAudioManager,
  loadAudioManifest,
  parseSlotToken,
  planLine,
  SlotError,
} from '../packages/ui/src/audio/index';
import type { SpeechBackend } from '../packages/ui/src/audio/speech';
import {
  asAudioContext,
  FakeAudioContext,
  fakeEncodedClip,
} from '../packages/ui/src/audio/testing/fakeAudioContext';
import {
  encodingOf,
  loadStyles,
  loadVoicesConfig,
  planClips,
  runPipeline,
  stubRenderer,
  wavEncoder,
} from '../tools/narration/src/index';

const ROOT = join(import.meta.dirname, '..');
const narration = JSON.parse(
  readFileSync(join(ROOT, 'packages/content/dist/narration.json'), 'utf8'),
) as NarrationJson;

let outDir = '';
let manifest: AudioManifest | null = null;

/** A fetch over the rendered directory, as the browser would see it under /audio/. */
const fetchFromOut = (async (url: string) => {
  const file = join(outDir, url.replace(/^\/audio\//, ''));
  if (!existsSync(file)) return new Response('not found', { status: 404 });
  return new Response(readFileSync(file));
}) as unknown as typeof fetch;

beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), 'narration-playback-'));
  const report = await runPipeline({
    narration,
    styles: loadStyles(join(ROOT, 'packages/content/narration')),
    config: loadVoicesConfig(join(ROOT, 'packages/content/narration/voices.yaml')),
    provider: 'stub',
    renderer: stubRenderer(),
    encoder: wavEncoder,
    outDir,
    maxUsd: 0,
    concurrency: 1,
    dryRun: false,
  });
  expect(report.failed).toEqual([]);
  manifest = await loadAudioManifest('/audio/manifest.json', fetchFromOut, (m) => {
    throw new Error(m);
  });
});

afterAll(() => {
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

/**
 * The first id of each narration namespace (`noun.shell` → `shell` for `noun`), found once for
 * the file: looking it up per slot of every line scanned every key for each, and the two sweeps
 * below sat at Vitest's 5 s limit in CI as content grew (PRs #180, #181).
 */
const FIRST_IDS = (() => {
  const first = new Map<string, string>();
  for (const k of Object.keys(narration)) {
    const ns = k.split('.')[0] ?? '';
    if (!first.has(ns)) first.set(ns, k.split('.')[1] ?? '');
  }
  return first;
})();

/** One sample value per slot type, so every line can be planned (03 §8.3). */
function sampleVars(clips: readonly string[]): Record<string, string | number> {
  const firstId = (ns: string) => FIRST_IDS.get(ns) ?? '';
  const vars: Record<string, string | number> = {};
  for (const clip of clips) {
    const token = clip.startsWith('$') ? parseSlotToken(clip) : null;
    if (!token) continue;
    const samples: Record<string, string | number> = {
      num: 23,
      digits: 345,
      ord: 3,
      cents: 25,
      dollars: 125,
      time: '7:05',
      frac: '3/4',
      dec: 47,
      noun: firstId('noun'),
      unit: firstId('unit'),
      shape: firstId('shape'),
      name: firstId('res'),
      word: 'and',
    };
    vars[token.name] = samples[token.type ?? 'num'] ?? 23;
    if (token.suffix && /^[A-Za-z_]/.test(token.suffix)) vars[token.suffix] = 2;
  }
  return vars;
}

type LinePlan = {
  key: string;
  clips: NonNullable<NonNullable<ReturnType<typeof planLine>>['clips']>;
};
let plansOnce: LinePlan[] | null = null;
/** Every line planned with sample vars, once for the file (both sweeps read the same plans). */
function linePlans(): LinePlan[] {
  if (plansOnce) return plansOnce;
  const plans: LinePlan[] = [];
  for (const [key, entry] of Object.entries(narration)) {
    let plan: ReturnType<typeof planLine>;
    try {
      plan = planLine(narration, key, sampleVars(entry.clips));
    } catch (e) {
      if (e instanceof SlotError) continue;
      throw e;
    }
    if (!plan?.clips) continue;
    plans.push({ key, clips: plan.clips });
  }
  plansOnce = plans;
  return plans;
}

/**
 * Lists each spoken clip of every planned line (`linePlans`) the manifest cannot play. With
 * `firstChoice`, a clip counts as missing unless its first candidate is there: the line's own
 * voice (02 §5.5) and, for a number that ends the sentence, its `.end` variant.
 */
function missingClips(m: AudioManifest | null, firstChoice: boolean) {
  const missing: string[] = [];
  const plans = linePlans();
  for (const { key, clips } of plans) {
    for (const clip of clips) {
      if (clip.optional) continue;
      const tried = firstChoice ? clip.candidates.slice(0, 1) : clip.candidates;
      if (!tried.some((c) => m?.clips[c])) missing.push(`${key}: ${clip.candidates.join(' | ')}`);
    }
  }
  return { missing, planned: plans.length };
}

describe('stub render → A01 AudioManager', () => {
  it('A01 loads the manifest, and every planned clip of every line is in it', () => {
    expect(manifest).not.toBeNull();
    const { missing, planned } = missingClips(manifest, false);
    expect(planned).toBeGreaterThan(Object.keys(narration).length * 0.9);
    expect(missing).toEqual([]);
  });

  it("every line's first-choice clips are rendered: the guide and Glim never fall back to the narrator", () => {
    // A guide or Glim line with a slot type voices.yaml's `voiceClipSets` does not list fails here.
    expect(missingClips(manifest, true).missing).toEqual([]);
  });

  it('plays a stitched line from the rendered files, ending on the `.end` number clip', async () => {
    const ctx = new FakeAudioContext();
    const spoken: string[] = [];
    const speech: SpeechBackend = {
      available: true,
      speak: (text) => {
        spoken.push(text);
        return { done: Promise.resolve(), cancel: () => {} };
      },
      cancel: () => {},
      prime: () => {},
    };
    const fetched: string[] = [];
    const events: AudioEvent[] = [];
    const manager = createAudioManager({
      narration,
      manifest,
      createContext: () => asAudioContext(ctx),
      fetchClip: async (url) => {
        fetched.push(url);
        const res = await fetchFromOut(url);
        if (!res.ok) throw new Error(`missing ${url}`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        expect(bytes.length).toBeGreaterThan(44);
        return fakeEncodedClip(url, 0.3);
      },
      speech,
      warn: (m) => {
        throw new Error(m);
      },
    });
    manager.subscribe((e) => events.push(e));
    await manager.unlock();

    // "I count each one once. I stop at {n}." (the guide, CNT.03): the number ends the sentence.
    const line = manager.say('ls.CNT.03.w1.s2', { n: 23 });
    for (let i = 0; i < 50; i += 1) await Promise.resolve();
    const start = events.find((e) => e.type === 'line-start');
    expect(start).toMatchObject({ via: 'clips', voice: 'guide' });
    // The guide says the number in the guide's own voice (02 §5.5).
    expect(start?.type === 'line-start' && start.clips).toEqual([
      'ls.CNT.03.w1.s2#0',
      'guide:num.23.end#0',
    ]);
    expect(fetched).toEqual([
      `/audio/${manifest?.clips['ls.CNT.03.w1.s2#0']?.file}`,
      `/audio/${manifest?.clips['guide:num.23.end#0']?.file}`,
    ]);
    expect(spoken).toEqual([]);
    manager.stop();
    await line;
  });
});

describe('the committed render (apps/web/public/audio)', () => {
  const dir = join(ROOT, 'apps/web/public/audio');

  it("has a clip for every friend's thanks, and for the one they share (#365)", () => {
    const committed = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as AudioManifest;
    const game = JSON.parse(
      readFileSync(join(ROOT, 'packages/content/dist/game.json'), 'utf8'),
    ) as GameData;
    expect(game.residents.length).toBeGreaterThan(40);
    const keys = ['req.thanks', ...game.residents.map((r) => `res.${r.id}.thanks`)];
    const missing = keys.filter((key) => {
      const clips = narration[key]?.clips ?? [];
      return clips.length === 0 || clips.some((clip) => !committed.clips[clip]);
    });
    expect(missing).toEqual([]);
  });

  it('is a valid manifest whose clip files all exist, with no orphan files', async () => {
    const committed = await loadAudioManifest(
      '/audio/manifest.json',
      (async (url: string) =>
        new Response(
          readFileSync(join(dir, url.replace(/^\/audio\//, ''))),
        )) as unknown as typeof fetch,
      (m) => {
        throw new Error(m);
      },
    );
    expect(committed).not.toBeNull();
    const files = new Set(Object.values(committed?.clips ?? {}).map((c) => c.file));
    for (const clip of Object.values(committed?.clips ?? {})) {
      expect(clip.file).toMatch(/^[0-9a-f]{16}\.ogg$/);
      expect(clip.durationMs).toBeGreaterThan(0);
    }
    const onDisk = readdirSync(dir).filter(
      (f) => f !== 'manifest.json' && f !== '.narration-render.lock',
    );
    expect(onDisk.sort()).toEqual([...files].sort());
    // Every per-voice clip voices.yaml asks for (`voiceClipSets`) is rendered (02 §5.5). New lines
    // may wait for the next render (they fall back to Web Speech), so only these are checked.
    const voiced = planClips({
      narration,
      styles: loadStyles(join(ROOT, 'packages/content/narration')),
      config: loadVoicesConfig(join(ROOT, 'packages/content/narration/voices.yaml')),
      provider: 'gemini',
      encoding: encodingOf('opus'),
    }).jobs.filter((j) => /^(guide|glim):/.test(j.id));
    expect(voiced.length).toBeGreaterThan(400);
    expect(voiced.filter((j) => committed?.clips[j.id]?.file !== j.file).map((j) => j.id)).toEqual(
      [],
    );
    // Every clip is a real Ogg Opus file.
    for (const f of files) {
      const head = readFileSync(join(dir, f)).subarray(0, 36).toString('latin1');
      expect(head.startsWith('OggS') && head.includes('OpusHead')).toBe(true);
    }
  });
});

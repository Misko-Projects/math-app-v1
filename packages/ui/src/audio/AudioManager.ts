// The Web Audio implementation of the 02 §5.5 `AudioManager`.
//
// Graph:   voice line gains ─► voice bus ─┐
//          sfx voices ───────► sfx bus ───┼─► master ─► gentle compressor ─► destination
//          music tracks ─────► music bus ─► duck ─┘
//
// Narration rules (06 §5): narration never overlaps itself. A new line cancels the current one and
// anything queued, except feedback: `fb.*` lines and Glim's AI lines (`sayPhrases`, `sayText`) wait
// for the line in progress to finish. An answer's keyed feedback line (`fb.*`) that has started is
// heard to its end: a new line drops what is queued and waits behind it (only `stop()`,
// `cancelSpeech()` and the context leaving `running` cut it). Music ducks under every spoken line,
// clips and Web Speech alike. Lines are stitched gaplessly from pre-rendered clips (03 §8.4); when the manifest or any
// spoken clip is missing, the whole line falls back to on-device Web Speech with a dev warning.
//
// Nothing plays before `unlock()` runs inside a user gesture (06 §5: the first tap of the Profile
// Picker). Calls made while locked resolve at once without sound; `state` tells the app to show its
// big "Tap to start".
import {
  type AudioManager,
  type AudioManifest,
  audioManifestSchema,
  type ClipId,
  type FamilySettings,
  type MusicId,
  type NarrationJson,
  type NarrationKey,
  type NarrationVoice,
  type PhrasePart,
  type SfxId,
} from '@number-island/shared';
import { isKnownMusic } from './music/catalog';
import type { MusicPlayer } from './music/player';
import { type LinePlan, planLine, planPhrases } from './narration';
import type { SaidHow } from './sayLines';
import {
  type AudioSettings,
  audioSettingsFromFamily,
  DEFAULT_AUDIO_SETTINGS,
  mergeAudioSettings,
  normalizeAudioSettings,
} from './settings';
import { isKnownSfx } from './sfx/catalog';
import { playSfx, type SfxVoice } from './sfx/synth';
import { createWebSpeech, type SpeechBackend } from './speech';

export type AudioState = 'locked' | 'running' | 'unavailable';

type MusicEngine = typeof import('./music/player');
let musicEngine: MusicEngine | null = null;
let musicLoad: Promise<MusicEngine> | null = null;

/**
 * Loads the music engine (the player, sequencer, instruments and track recipes), which is not in
 * the initial JS (02 §6). The manager starts it when it creates its AudioContext, inside the first
 * tap, and the app also warms it while idle, so it is normally there before the first track. A
 * failed load is retried by the next call.
 */
export function loadMusic(): Promise<void> {
  musicLoad ??= import('./music/player').then(
    (engine) => {
      musicEngine = engine;
      return engine;
    },
    (e: unknown) => {
      musicLoad = null;
      throw e;
    },
  );
  return musicLoad.then(() => undefined);
}

export type AudioEvent =
  | { type: 'state'; state: AudioState }
  | {
      type: 'line-start';
      lineId: number;
      key?: NarrationKey;
      text: string;
      voice: NarrationVoice;
      via: 'clips' | 'speech';
      clips: ClipId[];
    }
  | { type: 'clip-start'; lineId: number; index: number; clip: ClipId }
  | { type: 'line-end'; lineId: number; reason: 'done' | 'cancelled' };

export type AudioListener = (event: AudioEvent) => void;

type Loadable<T> = T | (() => Promise<T>);

export interface AudioTimers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}

export interface WebAudioManagerOptions {
  /** Compiled `narration.json` (02 §5.5), or a loader; loaded once, on first use. */
  narration: Loadable<NarrationJson>;
  /** `public/audio/manifest.json`, or a loader. `null` (or a loader resolving null) = no clips. */
  manifest?: Loadable<AudioManifest | null>;
  /** Where manifest files live. Default `/audio/`. */
  audioBaseUrl?: string;
  /** Creates the AudioContext inside `unlock()`. Return null when Web Audio is unavailable. */
  createContext?: () => AudioContext | null;
  /** Fetches one clip file. Default: `fetch` → ArrayBuffer. */
  fetchClip?: (url: string) => Promise<ArrayBuffer>;
  /** Web Speech backend. Default: the browser's speechSynthesis. */
  speech?: SpeechBackend;
  timers?: AudioTimers;
  /** Dev warnings (missing clips, unknown keys). Default: console.warn in dev builds only. */
  warn?: (message: string) => void;
  /**
   * Which narration keys queue behind the current line instead of cancelling it (06 §5). It decides
   * queueing only: `cancelSpeech({ keepFeedback })` keeps a playing `fb.*` line whatever it says.
   */
  isQueuedKey?: (key: NarrationKey) => boolean;
  settings?: AudioSettings;
  /** Decoded clips kept in memory. Default 160. */
  clipCacheSize?: number;
}

/** Music level while someone speaks (about −10 dB). */
export const DUCK_LEVEL = 0.3;
/** Fade applied when a line is cut off, so cancellation never clicks. */
export const CANCEL_FADE_SEC = 0.04;
/** Lead time before the first clip, so the whole line can be scheduled gaplessly. */
export const LINE_START_DELAY_SEC = 0.02;
const MAX_SFX_VOICES = 8;
const SFX_RETRIGGER_SEC = 0.04;
const RESUME_TIMEOUT_MS = 1500;
/** Gestures that may resume audio in WebKit (a `touchend` anywhere; `click` for mouse). */
const TAP_EVENTS = ['touchend', 'click'] as const;
/** Longest wait for narration.json, the manifest or a line's clips before falling back. */
export const LOAD_TIMEOUT_MS = 5000;

type LineRequest =
  | { kind: 'key'; key: NarrationKey; vars?: Record<string, string | number> }
  | { kind: 'phrases'; parts: PhrasePart[]; helper: boolean; heardOnly: boolean }
  | { kind: 'text'; text: string; voice: NarrationVoice; helper: boolean };

interface Line {
  id: number;
  request: LineRequest;
  /**
   * An answer's feedback line (an `fb.*` key, whatever `isQueuedKey` says): once playing, a new line does
   * not cut it. Phrase and text lines (the AI helper, recaps) queue but may still be cut.
   */
  fb: boolean;
  phase: 'waiting' | 'preparing' | 'playing' | 'done';
  /** `how` is for `sayThrough`: events alone do not tell which line they are about. */
  resolve: (how?: SaidHow) => void;
  promise: Promise<void>;
  stopPlayback: (() => void) | null;
}

interface Buses {
  master: GainNode;
  voice: GainNode;
  sfx: GainNode;
  music: GainNode;
  duck: GainNode;
}

export const isFeedbackKey = (key: NarrationKey): boolean => key.startsWith('fb.');

export class WebAudioManager implements AudioManager {
  readonly #opts: WebAudioManagerOptions;
  readonly #speech: SpeechBackend;
  readonly #timers: AudioTimers;
  readonly #warn: (message: string) => void;
  readonly #warned = new Set<string>();
  readonly #listeners = new Set<AudioListener>();
  readonly #clipCache = new Map<string, Promise<AudioBuffer>>();

  #settings: AudioSettings;
  #state: AudioState = 'locked';
  #ctx: AudioContext | null = null;
  #buses: Buses | null = null;
  #narration: Promise<NarrationJson> | null = null;
  #manifest: Promise<AudioManifest | null> | null = null;
  #current: Line | null = null;
  #queue: Line[] = [];
  #nextLineId = 1;
  #ducked = false;
  #speechPrimed = false;
  #hidden = false;
  #detach: (() => void) | null = null;
  #sfxVoices: SfxVoice[] = [];
  #lastSfx = new Map<string, number>();
  readonly #ownsSpeech: boolean;
  #disposed = false;
  /** Context time when a cut-off line's fade-out ends; the next line starts no earlier. */
  #voiceFreeAt = 0;
  /** Removes the tap-to-resume listeners (`#resumeOnTap`). */
  #untap: (() => void) | null = null;
  #music: MusicPlayer | null = null;
  #desiredMusic: MusicId | null = null;
  /** True while `#applyMusic` waits for the music engine to load. */
  #musicLoading = false;
  /** Removes the listeners that retry a failed music load (`#retryMusicLater`). */
  #unretryMusic: (() => void) | null = null;

  constructor(opts: WebAudioManagerOptions) {
    this.#opts = opts;
    this.#ownsSpeech = opts.speech === undefined;
    this.#speech = opts.speech ?? createWebSpeech();
    this.#timers = opts.timers ?? (globalThis as unknown as AudioTimers);
    this.#warn = opts.warn ?? defaultWarn;
    this.#settings = normalizeAudioSettings(opts.settings ?? DEFAULT_AUDIO_SETTINGS);
  }

  // ---------- state ----------

  get state(): AudioState {
    return this.#state;
  }
  get settings(): AudioSettings {
    return this.#settings;
  }
  /** True while a line is being prepared or spoken. */
  get speaking(): boolean {
    return this.#current !== null;
  }
  /** The music track requested last (it may be silent while music is disabled or locked). */
  get musicTrack(): MusicId | null {
    return this.#desiredMusic;
  }

  subscribe(listener: AudioListener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** Call synchronously from the first user gesture's handler (06 §5). Safe to call repeatedly. */
  async unlock(): Promise<void> {
    if (this.#disposed) return;
    // Must run before any await: speech permission is tied to the gesture (Chrome, Android).
    if (!this.#speechPrimed) {
      this.#speechPrimed = true;
      this.#speech.prime();
    }
    if (this.#state === 'running') return;
    const ctx = this.#ensureContext();
    if (!ctx) {
      this.#setState('unavailable');
      return;
    }
    try {
      // A one-sample silent buffer started in the gesture unlocks older WebKit/Android builds too.
      const buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      const kick = ctx.createBufferSource();
      kick.buffer = buffer;
      kick.connect(ctx.destination);
      kick.start(0);
    } catch {
      // Not needed where resume() suffices.
    }
    try {
      await withTimeout(ctx.resume(), RESUME_TIMEOUT_MS, this.#timers);
    } catch (e) {
      this.#warnOnce(`audio: resume() did not complete (${String(e)})`);
    }
    this.#syncState();
  }

  // ---------- narration ----------

  say(key: NarrationKey, vars?: Record<string, string | number>): Promise<void> {
    const queued = (this.#opts.isQueuedKey ?? isFeedbackKey)(key);
    return this.#submit({ kind: 'key', key, ...(vars ? { vars } : {}) }, queued);
  }

  sayPhrases(
    parts: ({ id: string } | { number: number })[],
    opts?: { helper?: boolean; heardOnly?: boolean },
  ): Promise<void> {
    return this.#submit(
      {
        kind: 'phrases',
        parts: [...parts],
        helper: opts?.helper === true,
        heardOnly: opts?.heardOnly === true,
      },
      true,
    );
  }

  sayText(text: string, opts?: { voice?: 'glim' | 'narrator'; helper?: boolean }): Promise<void> {
    return this.#submit(
      { kind: 'text', text, voice: opts?.voice ?? 'glim', helper: opts?.helper === true },
      true,
    );
  }

  /**
   * Cuts off the line in progress and drops queued lines, leaving music and SFX alone. With
   * `keepFeedback`, a feedback line that has started plays on to its end (06 §5).
   */
  cancelSpeech(opts?: { keepFeedback?: boolean }): void {
    const queued = this.#queue;
    this.#queue = [];
    for (const line of queued) this.#finish(line, 'cancelled');
    const current = this.#current;
    if (opts?.keepFeedback && current?.fb && current.phase === 'playing') return;
    if (current) this.#finish(current, 'cancelled');
    this.#speech.cancel();
  }

  /**
   * Cuts off the AI helper's lines (`sayPhrases` and `sayText` with `helper: true`), playing or
   * queued, and only those: the screen's own lines, a widget's spoken numbers among them, play on
   * (07 §7: dismissing the helper stops only its words).
   */
  cancelHelperLines(): void {
    const helper = (l: Line) => l.request.kind !== 'key' && l.request.helper;
    for (const line of this.#queue.filter(helper)) this.#finish(line, 'cancelled');
    if (this.#current && helper(this.#current)) this.#finish(this.#current, 'cancelled');
  }

  // ---------- sfx, music, volumes ----------

  sfx(id: SfxId): void {
    const ctx = this.#ctx;
    const buses = this.#buses;
    if (this.#state !== 'running' || !ctx || !buses) return;
    if (!isKnownSfx(id)) {
      this.#warnOnce(`audio: unknown sfx "${id}"`);
      return;
    }
    const now = ctx.currentTime;
    const last = this.#lastSfx.get(id);
    // A double-fired event should not stack the same sound into a loud flam.
    if (last !== undefined && now - last < SFX_RETRIGGER_SEC) return;
    this.#lastSfx.set(id, now);
    this.#sfxVoices = this.#sfxVoices.filter((v) => v.endTime > now);
    while (this.#sfxVoices.length >= MAX_SFX_VOICES) this.#sfxVoices.shift()?.stop();
    try {
      this.#sfxVoices.push(playSfx(ctx, buses.sfx, id, now + 0.005));
    } catch (e) {
      this.#warnOnce(`audio: sfx "${id}" failed (${String(e)})`);
    }
  }

  music(track: MusicId | null): void {
    if (track !== null && !isKnownMusic(track)) {
      this.#warnOnce(`audio: unknown music track "${track}"`);
      return;
    }
    this.#desiredMusic = track;
    this.#applyMusic();
  }

  /** Silences everything: narration (current and queued), SFX and music. */
  stop(): void {
    this.cancelSpeech();
    for (const v of this.#sfxVoices) v.stop();
    this.#sfxVoices = [];
    this.#desiredMusic = null;
    this.#music?.play(null);
  }

  setVolumes(v: { voice: number; sfx: number; music: number }): void {
    this.configure({ volumes: v });
  }

  /** Applies volumes, voice rate and the music switch. Takes effect immediately. */
  configure(
    patch: Partial<Omit<AudioSettings, 'volumes'>> & {
      volumes?: Partial<AudioSettings['volumes']>;
    },
  ): void {
    const before = this.#settings;
    this.#settings = mergeAudioSettings(before, patch);
    this.#applyGains();
    if (before.musicEnabled !== this.#settings.musicEnabled) this.#applyMusic();
  }

  /** Maps the family settings document (02 §5.8) onto the mixer. */
  applyFamilySettings(s: Pick<FamilySettings, 'music' | 'volumes' | 'voiceRate'>): void {
    this.configure(audioSettingsFromFamily(s));
  }

  /** Releases the AudioContext. Terminal: afterwards every call is a silent no-op. */
  async dispose(): Promise<void> {
    if (this.#disposed) return;
    // Terminal first: a listener reacting to the line-end events stop() emits can't queue more.
    this.#disposed = true;
    this.stop();
    if (this.#ownsSpeech) this.#speech.dispose?.();
    this.#music?.dispose();
    this.#music = null;
    this.#detach?.();
    this.#resumeOnTap(false);
    this.#unretryMusic?.();
    this.#detach = null;
    const ctx = this.#ctx;
    this.#ctx = null;
    this.#buses = null;
    this.#setState('unavailable');
    await ctx?.close().catch(() => {});
  }

  // ---------- internals: lines ----------

  #voiceAllowed(): boolean {
    if (this.#disposed) return false;
    return this.#state === 'running' || (this.#state === 'unavailable' && this.#speech.available);
  }

  #submit(request: LineRequest, queued: boolean): Promise<void> {
    if (!this.#voiceAllowed()) {
      if (!this.#disposed) {
        this.#warnOnce('audio: narration requested before unlock(); nothing played');
      }
      return Promise.resolve();
    }
    let resolve: Line['resolve'] = () => {};
    const promise = new Promise<void>((r) => {
      resolve = r as Line['resolve'];
    });
    const line: Line = {
      id: this.#nextLineId++,
      request,
      // Protection follows the key, not `isQueuedKey`, which only decides queueing.
      fb: request.kind === 'key' && isFeedbackKey(request.key),
      phase: 'waiting',
      resolve,
      promise,
      stopPlayback: null,
    };
    // A feedback line that is sounding plays on; this line then waits behind it.
    if (!queued) this.cancelSpeech({ keepFeedback: true });
    // A line-end listener may have disposed the manager during that cancellation.
    if (this.#disposed) {
      resolve();
      return promise;
    }
    if (this.#current) {
      this.#queue.push(line);
    } else {
      this.#current = line;
      void this.#run(line);
    }
    return promise;
  }

  async #run(line: Line): Promise<void> {
    line.phase = 'preparing';
    // A closure, so TypeScript does not narrow `phase` across the awaits (cancel() changes it).
    // Disposal mid-load also ends the line, and still settles its promise.
    const cancelled = () => {
      if (this.#disposed && line.phase !== 'done') this.#finish(line, 'cancelled');
      return line.phase === 'done';
    };
    this.#setDucked(true);
    try {
      const plan = await this.#plan(line.request);
      if (cancelled()) return;
      if (!plan) {
        this.#finish(line, 'done');
        return;
      }
      for (const p of plan.problems) this.#warnOnce(`audio: ${p}`);
      const loaded = plan.clips ? await this.#loadClips(plan) : null;
      if (cancelled()) return;
      if (loaded) this.#playClips(line, plan, loaded);
      else this.#speak(line, plan);
    } catch (e) {
      this.#warnOnce(`audio: line failed (${String(e)})`);
      this.#finish(line, 'done');
    }
  }

  async #plan(request: LineRequest): Promise<LinePlan | null> {
    if (request.kind === 'text') {
      return {
        text: request.text,
        spoken: request.text,
        voice: request.voice,
        clips: null,
        problems: [],
      };
    }
    let narration: NarrationJson;
    const pendingNarration = this.#loadNarration();
    try {
      narration = await withTimeout(pendingNarration, LOAD_TIMEOUT_MS, this.#timers);
    } catch {
      // Drop the stalled request so the next line asks the loader again.
      if (this.#narration === pendingNarration) this.#narration = null;
      this.#warnOnce('audio: narration.json is taking too long; a line was skipped');
      return null;
    }
    if (request.kind === 'phrases') {
      const plan = planPhrases(narration, request.parts);
      // Keep an assessed listening stimulus out of both playback paths' display text.
      return request.heardOnly ? { ...plan, text: '' } : plan;
    }
    const plan = planLine(narration, request.key, request.vars);
    if (!plan) this.#warnOnce(`audio: narration key "${request.key}" is not in narration.json`);
    return plan;
  }

  async #loadClips(plan: LinePlan): Promise<{ ids: ClipId[]; buffers: AudioBuffer[] } | null> {
    const ctx = this.#ctx;
    if (!ctx || this.#state !== 'running' || !plan.clips) return null;
    let manifest: AudioManifest | null;
    const pendingManifest = this.#loadManifest();
    try {
      // Bounded: a stalled request must not freeze narration.
      manifest = await withTimeout(pendingManifest, LOAD_TIMEOUT_MS, this.#timers);
    } catch {
      // Drop the stalled request so the next line asks the loader again.
      if (this.#manifest === pendingManifest) this.#manifest = null;
      this.#warnOnce('audio: the audio manifest is taking too long; using Web Speech');
      return null;
    }
    if (!manifest) {
      this.#warnOnce('audio: no audio manifest; narration falls back to Web Speech');
      return null;
    }
    const ids: ClipId[] = [];
    for (const clip of plan.clips) {
      const id = clip.candidates.find((c) => manifest.clips[c] !== undefined);
      if (id !== undefined) ids.push(id);
      else if (!clip.optional) {
        this.#warnOnce(`audio: clip "${clip.candidates.at(-1)}" is missing; using Web Speech`);
        return null;
      }
    }
    const loads = ids.map((id) => {
      const url = this.#clipUrl(manifest, id);
      const entry = { url, promise: this.#clipBuffer(ctx, url), settled: false };
      entry.promise.then(
        () => {
          entry.settled = true;
        },
        () => {
          entry.settled = true;
        },
      );
      return entry;
    });
    try {
      const buffers = await withTimeout(
        Promise.all(loads.map((l) => l.promise)),
        LOAD_TIMEOUT_MS,
        this.#timers,
      );
      return { ids, buffers };
    } catch (e) {
      // Forget requests that are still pending, so a retry fetches afresh instead of joining a
      // stalled one.
      for (const l of loads) {
        if (!l.settled && this.#clipCache.get(l.url) === l.promise) this.#clipCache.delete(l.url);
      }
      this.#warnOnce(`audio: a clip failed to load (${String(e)}); using Web Speech`);
      return null;
    }
  }

  #clipUrl(manifest: AudioManifest, id: ClipId): string {
    return joinUrl(this.#opts.audioBaseUrl ?? '/audio/', manifest.clips[id]?.file ?? '');
  }

  #clipBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer> {
    const cached = this.#clipCache.get(url);
    if (cached) {
      // Refresh recency (Map iteration order is insertion order).
      this.#clipCache.delete(url);
      this.#clipCache.set(url, cached);
      return cached;
    }
    const fetchClip = this.#opts.fetchClip ?? defaultFetchClip;
    const pending = load(() => fetchClip(url)).then((data) => ctx.decodeAudioData(data));
    pending.catch(() => {
      if (this.#clipCache.get(url) === pending) this.#clipCache.delete(url);
    });
    this.#clipCache.set(url, pending);
    const limit = this.#opts.clipCacheSize ?? 160;
    while (this.#clipCache.size > limit) {
      const oldest = this.#clipCache.keys().next().value;
      if (oldest === undefined) break;
      this.#clipCache.delete(oldest);
    }
    return pending;
  }

  #playClips(line: Line, plan: LinePlan, loaded: { ids: ClipId[]; buffers: AudioBuffer[] }): void {
    const ctx = this.#ctx;
    const buses = this.#buses;
    if (!ctx || !buses) {
      this.#speak(line, plan);
      return;
    }
    line.phase = 'playing';
    this.#emit({
      type: 'line-start',
      lineId: line.id,
      ...(line.request.kind === 'key' ? { key: line.request.key } : {}),
      text: plan.text,
      voice: plan.voice,
      via: 'clips',
      clips: loaded.ids,
    });
    // A listener may have cancelled the line (stop(), or a new prompt) during that event.
    if (isDone(line)) return;
    if (loaded.buffers.length === 0) {
      this.#finish(line, 'done');
      return;
    }
    const lineGain = ctx.createGain();
    lineGain.connect(buses.voice);
    const rate = this.#settings.voiceRate;
    // Never overlap the fade-out of a line that was just cut off (06 §5).
    let t = Math.max(ctx.currentTime + LINE_START_DELAY_SEC, this.#voiceFreeAt);
    const startTimes: number[] = [];
    const endTimes: number[] = [];
    const sources = loaded.buffers.map((buffer) => {
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      s.playbackRate.value = rate;
      s.connect(lineGain);
      s.start(t);
      startTimes.push(t);
      t += buffer.duration / rate;
      endTimes.push(t);
      return s;
    });
    sources.forEach((s, i) => {
      s.onended = () => {
        if (line.phase !== 'playing') return;
        const next = i + 1;
        if (next < sources.length) {
          this.#emit({
            type: 'clip-start',
            lineId: line.id,
            index: next,
            clip: loaded.ids[next] ?? '',
          });
        } else {
          lineGain.disconnect();
          this.#finish(line, 'done');
        }
      };
    });
    line.stopPlayback = () => {
      const now = ctx.currentTime;
      const fadeEnd = now + CANCEL_FADE_SEC;
      lineGain.gain.cancelScheduledValues(now);
      lineGain.gain.setValueAtTime(lineGain.gain.value, now);
      lineGain.gain.linearRampToValueAtTime(0, fadeEnd);
      let audible = false;
      sources.forEach((s, i) => {
        // A clip that has not started yet is stopped before its start, so it never sounds; the
        // one already playing fades out.
        const started = (startTimes[i] ?? 0) <= now;
        audible ||= started && (endTimes[i] ?? 0) > now;
        try {
          s.stop(started ? fadeEnd : now);
        } catch {
          // Already stopped.
        }
      });
      if (audible) this.#voiceFreeAt = Math.max(this.#voiceFreeAt, fadeEnd);
      this.#timers.setTimeout(() => lineGain.disconnect(), (CANCEL_FADE_SEC + 0.1) * 1000);
    };
    // Emitted only once cancellation can stop the sources: a listener may cancel here too.
    this.#emit({ type: 'clip-start', lineId: line.id, index: 0, clip: loaded.ids[0] ?? '' });
  }

  #speak(line: Line, plan: LinePlan): void {
    line.phase = 'playing';
    this.#emit({
      type: 'line-start',
      lineId: line.id,
      ...(line.request.kind === 'key' ? { key: line.request.key } : {}),
      text: plan.text,
      voice: plan.voice,
      via: 'speech',
      clips: [],
    });
    if (isDone(line)) return; // cancelled by a listener
    if (!this.#speech.available) {
      this.#warnOnce('audio: no on-device Web Speech voice; a line was skipped');
      this.#finish(line, 'done');
      return;
    }
    const start = () => {
      if (isDone(line) || this.#disposed) return;
      try {
        const handle = this.#speech.speak(plan.spoken, {
          voice: plan.voice,
          rate: this.#settings.voiceRate,
          volume: this.#settings.volumes.voice,
        });
        line.stopPlayback = () => handle.cancel();
        void handle.done.then(() => {
          if (!isDone(line)) this.#finish(line, 'done');
        });
      } catch (e) {
        // Also reached from the delayed start below, outside #run's error handling.
        this.#warnOnce(`audio: Web Speech failed (${String(e)})`);
        this.#finish(line, 'done');
      }
    };
    // Let a cut-off clip line finish its short fade before the voice starts (06 §5).
    const waitSec = this.#ctx ? this.#voiceFreeAt - this.#ctx.currentTime : 0;
    if (waitSec > 0) {
      const timer = this.#timers.setTimeout(start, Math.ceil(waitSec * 1000));
      line.stopPlayback = () => this.#timers.clearTimeout(timer);
    } else {
      start();
    }
  }

  #finish(line: Line, reason: 'done' | 'cancelled'): void {
    if (line.phase === 'done') return;
    const wasStarted = line.phase === 'playing';
    line.phase = 'done';
    if (reason === 'cancelled') line.stopPlayback?.();
    line.stopPlayback = null;
    if (wasStarted || reason === 'done') this.#emit({ type: 'line-end', lineId: line.id, reason });
    line.resolve(reason === 'cancelled' ? 'cut' : wasStarted ? 'done' : 'unheard');
    if (this.#current !== line) {
      this.#queue = this.#queue.filter((l) => l !== line);
      return;
    }
    this.#current = null;
    const next = this.#queue.shift();
    if (next) {
      this.#current = next;
      void this.#run(next);
    } else {
      this.#setDucked(false);
    }
  }

  // ---------- internals: context, buses, loading ----------

  #ensureContext(): AudioContext | null {
    if (this.#ctx) return this.#ctx;
    let ctx: AudioContext | null = null;
    try {
      ctx = (this.#opts.createContext ?? defaultCreateContext)();
    } catch (e) {
      this.#warnOnce(`audio: could not create an AudioContext (${String(e)})`);
    }
    if (!ctx) return null;
    this.#ctx = ctx;
    // Music can play from now on: fetch its engine unless the app's idle warm-up already has. A
    // failure is reported when a track is wanted (`#awaitMusicEngine`).
    loadMusic().catch(() => {});
    const compressor = ctx.createDynamicsCompressor();
    // A soft safety limiter: transparent at normal levels, rounds off any stacked peaks.
    compressor.threshold.value = -10;
    compressor.knee.value = 8;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.2;
    compressor.connect(ctx.destination);
    const master = ctx.createGain();
    master.connect(compressor);
    const voice = ctx.createGain();
    const sfx = ctx.createGain();
    const music = ctx.createGain();
    const duck = ctx.createGain();
    voice.connect(master);
    sfx.connect(master);
    music.connect(duck);
    duck.connect(master);
    this.#buses = { master, voice, sfx, music, duck };
    this.#applyGains(true);
    if (this.#ducked) duck.gain.value = DUCK_LEVEL;
    ctx.addEventListener('statechange', () => this.#syncState());
    // Hidden tabs throttle timers to ~1 Hz, which would starve the music scheduler into gaps:
    // fade music out while hidden and pick the track up again on return.
    const doc = (globalThis as { document?: Document }).document;
    if (doc) {
      const onVisibility = () => {
        this.#hidden = doc.visibilityState === 'hidden';
        this.#applyMusic();
      };
      doc.addEventListener('visibilitychange', onVisibility);
      this.#detach = () => doc.removeEventListener('visibilitychange', onVisibility);
    }
    return ctx;
  }

  #syncState(): void {
    const ctx = this.#ctx;
    if (!ctx) return;
    const next: AudioState =
      ctx.state === 'running' ? 'running' : ctx.state === 'closed' ? 'unavailable' : 'locked';
    const before = this.#state;
    if (next === before) return;
    this.#setState(next);
    if (before === 'running') {
      // The OS suspended audio (e.g. Android backgrounded the tab): scheduled clips are frozen and
      // would never end, so settle every line now rather than leave callers waiting.
      this.cancelSpeech();
    }
    this.#resumeOnTap(next === 'locked');
    if (next === 'running') this.#applyMusic();
  }

  /**
   * iPad's `interrupted` (a call, Siri) and a suspended tab: every tap anywhere tries to resume
   * audio inside that gesture, without a trip back to the Profile Picker, until it runs again.
   */
  #resumeOnTap(on: boolean): void {
    this.#untap?.();
    this.#untap = null;
    const doc = (globalThis as { document?: Document }).document;
    // A state listener may have disposed the manager while it handled this very change.
    if (!on || !doc || this.#disposed) return;
    const tap = () => void this.unlock();
    for (const t of TAP_EVENTS) doc.addEventListener(t, tap, { capture: true });
    this.#untap = () => {
      for (const t of TAP_EVENTS) doc.removeEventListener(t, tap, { capture: true });
    };
  }

  #setState(state: AudioState): void {
    if (this.#state === state) return;
    this.#state = state;
    this.#emit({ type: 'state', state });
  }

  #applyGains(immediate = false): void {
    const ctx = this.#ctx;
    const buses = this.#buses;
    if (!ctx || !buses) return;
    const { volumes, musicEnabled } = this.#settings;
    const set = (g: GainNode, v: number) => {
      if (immediate) {
        g.gain.value = v;
        return;
      }
      const now = ctx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.setTargetAtTime(v, now, 0.03);
    };
    set(buses.voice, volumes.voice);
    set(buses.sfx, volumes.sfx);
    set(buses.music, musicEnabled ? volumes.music : 0);
  }

  #setDucked(on: boolean): void {
    if (this.#ducked === on) return;
    this.#ducked = on;
    const ctx = this.#ctx;
    const duck = this.#buses?.duck;
    if (!ctx || !duck) return;
    const now = ctx.currentTime;
    duck.gain.cancelScheduledValues(now);
    duck.gain.setValueAtTime(duck.gain.value, now);
    if (on) duck.gain.setTargetAtTime(DUCK_LEVEL, now, 0.08);
    // Hold briefly after a line so back-to-back lines don't pump the music up and down.
    else duck.gain.setTargetAtTime(1, now + 0.3, 0.35);
  }

  #applyMusic(): void {
    const ctx = this.#ctx;
    const buses = this.#buses;
    if (!ctx || !buses || this.#state !== 'running') return;
    const want = this.#settings.musicEnabled && !this.#hidden ? this.#desiredMusic : null;
    if (!this.#music) {
      if (want === null) return;
      if (!musicEngine) {
        this.#awaitMusicEngine();
        return;
      }
      this.#music = new musicEngine.MusicPlayer(ctx, buses.music, { timers: this.#timers });
    }
    this.#music.play(want);
  }

  /** Applies the music again once the engine has loaded (whatever is wanted by then). */
  #awaitMusicEngine(): void {
    if (this.#musicLoading) return;
    this.#musicLoading = true;
    loadMusic().then(
      () => {
        this.#musicLoading = false;
        if (!this.#disposed) this.#applyMusic();
      },
      (e: unknown) => {
        this.#musicLoading = false;
        this.#warnOnce(`audio: the music could not load (${String(e)})`);
        if (!this.#disposed) this.#retryMusicLater();
      },
    );
  }

  /**
   * After a failed load, the wanted track (whatever it is by then) is tried again on the next tap
   * or when the browser is back online, so a screen that stays open does not stay silent.
   */
  #retryMusicLater(): void {
    this.#unretryMusic?.();
    const doc = (globalThis as { document?: Document }).document;
    const win = globalThis as { addEventListener?: Window['addEventListener'] } & {
      removeEventListener?: Window['removeEventListener'];
    };
    const retry = () => {
      this.#unretryMusic?.();
      if (!this.#disposed) this.#applyMusic();
    };
    for (const t of TAP_EVENTS) doc?.addEventListener(t, retry, { capture: true });
    win.addEventListener?.('online', retry);
    this.#unretryMusic = () => {
      this.#unretryMusic = null;
      for (const t of TAP_EVENTS) doc?.removeEventListener(t, retry, { capture: true });
      win.removeEventListener?.('online', retry);
    };
  }

  #loadNarration(): Promise<NarrationJson> {
    if (!this.#narration) {
      const pending: Promise<NarrationJson> = load(this.#opts.narration).catch((e: unknown) => {
        this.#warnOnce(`audio: narration.json failed to load (${String(e)})`);
        // Retry on the next line, unless a newer request has already replaced this one.
        if (this.#narration === pending) this.#narration = null;
        return {};
      });
      this.#narration = pending;
    }
    return this.#narration;
  }

  #loadManifest(): Promise<AudioManifest | null> {
    if (!this.#manifest) {
      this.#manifest = load(this.#opts.manifest ?? null).catch((e: unknown) => {
        this.#warnOnce(`audio: audio manifest failed to load (${String(e)})`);
        return null;
      });
    }
    return this.#manifest;
  }

  #emit(event: AudioEvent): void {
    for (const l of this.#listeners) {
      try {
        l(event);
      } catch (e) {
        this.#warnOnce(`audio: listener threw (${String(e)})`);
      }
    }
  }

  #warnOnce(message: string): void {
    if (this.#warned.has(message)) return;
    if (this.#warned.size > 500) this.#warned.clear();
    this.#warned.add(message);
    this.#warn(message);
  }
}

export function createAudioManager(opts: WebAudioManagerOptions): WebAudioManager {
  return new WebAudioManager(opts);
}

/**
 * Loads `manifest.json`. Resolves null, never rejects, when it is absent (a fresh checkout before
 * `pnpm narration:render`) or invalid, so narration falls back to Web Speech.
 */
export async function loadAudioManifest(
  url = '/audio/manifest.json',
  fetchImpl: typeof fetch = globalThis.fetch,
  warn: (message: string) => void = defaultWarn,
): Promise<AudioManifest | null> {
  try {
    const res = await fetchImpl(url);
    if (!res.ok) {
      warn(`audio: no audio manifest at ${url} (HTTP ${res.status}); narration uses Web Speech`);
      return null;
    }
    const parsed = audioManifestSchema.safeParse(await res.json());
    if (!parsed.success) {
      warn(`audio: ${url} is not a valid audio manifest; narration uses Web Speech`);
      return null;
    }
    return parsed.data;
  } catch (e) {
    warn(`audio: could not load ${url} (${String(e)}); narration uses Web Speech`);
    return null;
  }
}

/** Resolves a value or calls a loader; a loader that throws synchronously becomes a rejection. */
function load<T>(source: Loadable<T>): Promise<T> {
  try {
    return typeof source === 'function' ? (source as () => Promise<T>)() : Promise.resolve(source);
  } catch (e) {
    return Promise.reject(e);
  }
}

/** A function, so TypeScript re-reads `phase` after calls that may change it. */
function isDone(line: Line): boolean {
  return line.phase === 'done';
}

function defaultCreateContext(): AudioContext | null {
  const g = globalThis as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = g.AudioContext ?? g.webkitAudioContext;
  return Ctor ? new Ctor({ latencyHint: 'interactive' }) : null;
}

async function defaultFetchClip(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.arrayBuffer();
}

function defaultWarn(message: string): void {
  if (import.meta.env?.DEV) console.warn(message);
}

function joinUrl(base: string, file: string): string {
  return `${base.endsWith('/') ? base : `${base}/`}${file.replace(/^\/+/, '')}`;
}

function withTimeout<T>(p: Promise<T>, ms: number, timers: AudioTimers): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const handle = timers.setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
    p.then(
      (v) => {
        timers.clearTimeout(handle);
        resolve(v);
      },
      (e: unknown) => {
        timers.clearTimeout(handle);
        reject(e);
      },
    );
  });
}

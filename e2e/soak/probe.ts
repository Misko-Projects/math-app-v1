// The in-page probe of the scripted play-through (#34): an init script that records, on the page's
// own clock (`performance.now`), what the child sees and hears, without touching the app:
//
// - `marks`: every change of the screen's state (a short signature read once per frame: the
//   workshop's phase and cue, the parade, the island, the book, the sunset…);
// - `frames`: the length of every animation frame (requestAnimationFrame deltas);
// - `sounds`: every Web Audio source started (clip or synthesized), tagged with the bus it plays
//   on (voice, sfx or music) by following the graph the AudioManager builds (02 §5.5), its clip
//   file for a voice line, its planned length, its gain path at start, and when it ended or was
//   stopped; Web Speech utterances too (the fallback for a line without clips);
// - `taps`: every pointerdown (the child's input), with the element's test id;
// - `rejections`: every unhandled promise rejection and uncaught error event (with the console and
//   Playwright's page errors, what the soak counts as an error);
// - the app's own `first-problem` measures (tap → first widget, `island/firstProblem.ts`), taken
//   from the performance timeline at each drain, with the page's time origin.
//
// The harness drains it (`drain`) so the arrays stay small over a 20-minute run.

export interface ProbeMark {
  t: number;
  s: string;
}
export interface ProbeSound {
  id: number;
  bus: 'voice' | 'sfx' | 'music' | 'other';
  kind: 'clip' | 'synth' | 'speech';
  file: string | null;
  text?: string;
  t: number;
  /** Planned length (ms) for a clip, null when unknown. */
  dur: number | null;
  /** `stop()` called at (ms), null when it ran out by itself. */
  stopAt: number | null;
  end: number | null;
  /** The product of the gains on the path to the bus, and the bus's own gain, at start. */
  gain: number | null;
  busGain: number | null;
  /** The playback instance (a line or an effect) the source belongs to; null when unknown. */
  group?: number | null;
}
export interface ProbeDrain {
  now: number;
  marks: ProbeMark[];
  /** Pairs: [t, dt] flattened. */
  frames: number[];
  sounds: ProbeSound[];
  taps: { t: number; id: string }[];
  heap: number | null;
  /** The page's `performance.timeOrigin` (epoch ms): t + origin is the wall clock. */
  origin: number;
  /** The app's first-problem measures since the last drain: tap at `t`, time to the widget `ms`. */
  firstProblem: { t: number; ms: number }[];
  rejections: { t: number; kind: 'rejection' | 'error'; text: string }[];
}

declare global {
  interface Window {
    __soak?: {
      marks: ProbeMark[];
      frames: number[];
      sounds: ProbeSound[];
      taps: { t: number; id: string }[];
      rejections: { t: number; kind: 'rejection' | 'error'; text: string }[];
      state: string;
    };
  }
}

/** The init script. Self-contained: Playwright serializes it into the page. */
export function probe(): void {
  if (window.__soak) return;
  const soak = {
    marks: [],
    frames: [],
    sounds: [],
    taps: [],
    rejections: [],
    state: '',
  } as NonNullable<Window['__soak']>;
  window.__soak = soak;
  const why = (x: unknown) =>
    String(x instanceof Error ? `${x.name}: ${x.message}` : (x ?? 'unknown')).slice(0, 400);
  window.addEventListener('unhandledrejection', (e) => {
    soak.rejections.push({ t: performance.now(), kind: 'rejection', text: why(e.reason) });
  });
  window.addEventListener('error', (e) => {
    soak.rejections.push({ t: performance.now(), kind: 'error', text: why(e.error ?? e.message) });
  });

  // ---- the screen's state, once per frame ----
  const q = (sel: string) => document.querySelector(sel);
  const signature = (): string => {
    if (q('[data-testid="sunset"]')) return 'sunset';
    if (q('[data-testid="construction"]')) return 'construction';
    if (q('[data-testid="arrival"]')) return 'arrival';
    if (q('[data-testid="jar-full-moment"]')) return 'jar-moment';
    if (q('[data-testid="collection-book"]')) return 'book';
    if (q('[data-testid="build-sheet"]')) return 'build-sheet';
    if (q('[data-testid="decor-tray"]')) return 'decor';
    if (q('[data-testid="plot-targets"] button')) return 'plots';
    if (q('[data-testid="pier-summary"]')) return 'parade';
    const pier = q('[data-testid="pier"]');
    if (pier) {
      const phase = pier.getAttribute('data-phase') ?? '?';
      const cue = q('[data-testid="pier-cue"]')?.getAttribute('data-cue') ?? 'none';
      const hint = q('[role="dialog"][aria-label="A picture to help you"]') ? ':hint' : '';
      // ':w' once a widget is mounted (the moment the app's first-problem timer stops, 05 §2).
      // With it, the widget's format (`:f=<format>`), so a praise line can be told by format (#34).
      // Not while its code still loads: the wrapper then holds only the Suspense fallback.
      const w = pier.querySelector('.ni-widget');
      const loaded = w !== null && w.querySelector('.ni-widget__loading') === null;
      const widget = w ? `:f=${w.getAttribute('data-format') ?? '?'}${loaded ? ':w' : ''}` : '';
      return `pier:${phase}:${cue}${hint}${widget}`;
    }
    if (q('[data-testid="child-home"]')) {
      return q('[data-testid="requests"] [data-request]') ? 'home' : 'home:busy';
    }
    if (q('[data-testid="tap-to-start"]')) return 'tap-to-start';
    const named = q('main [data-testid]')?.getAttribute('data-testid');
    return `page:${location.pathname}${named ? `#${named}` : ''}`;
  };
  let last = -1;
  const frame = (t: number) => {
    if (last >= 0) soak.frames.push(t, t - last);
    last = t;
    const s = signature();
    if (s !== soak.state) {
      soak.state = s;
      soak.marks.push({ t, s });
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // A hidden page runs no frames: the gap is not a dropped frame.
  document.addEventListener('visibilitychange', () => {
    last = -1;
  });

  // ---- the child's taps ----
  window.addEventListener(
    'pointerdown',
    (e) => {
      const el = e.target instanceof Element ? e.target : null;
      const id =
        el?.closest('[data-testid]')?.getAttribute('data-testid') ??
        el?.closest('button')?.getAttribute('aria-label') ??
        el?.tagName ??
        '';
      soak.taps.push({ t: performance.now(), id });
    },
    true,
  );

  // ---- audio: clip files, the graph, sources ----
  const fileOf = new WeakMap<object, string>();
  const origArrayBuffer = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = function (this: Response) {
    const url = this.url;
    return origArrayBuffer.call(this).then((buf) => {
      if (url.includes('/audio/')) fileOf.set(buf, url.slice(url.lastIndexOf('/') + 1));
      return buf;
    });
  };
  const Ctx = window.BaseAudioContext ?? window.AudioContext;
  if (!Ctx) return;
  const origDecode = Ctx.prototype.decodeAudioData;
  Ctx.prototype.decodeAudioData = function (this: BaseAudioContext, data: ArrayBuffer, ...rest) {
    const file = fileOf.get(data);
    const p = origDecode.call(this, data, ...(rest as [])) as Promise<AudioBuffer>;
    return p.then((audio) => {
      if (file) fileOf.set(audio, file);
      return audio;
    });
  } as typeof origDecode;

  // The AudioManager builds: compressor, then master, voice, sfx, music, duck gains (in order).
  const buses = new WeakMap<AudioNode, 'voice' | 'sfx' | 'music' | 'master' | 'duck'>();
  const pending = new WeakMap<BaseAudioContext, number>();
  const ORDER = ['master', 'voice', 'sfx', 'music', 'duck'] as const;
  const origComp = Ctx.prototype.createDynamicsCompressor;
  Ctx.prototype.createDynamicsCompressor = function (this: BaseAudioContext) {
    pending.set(this, 0);
    return origComp.call(this);
  };
  const origGain = Ctx.prototype.createGain;
  Ctx.prototype.createGain = function (this: BaseAudioContext) {
    const g = origGain.call(this);
    const i = pending.get(this);
    if (i !== undefined && i < ORDER.length) {
      buses.set(g, ORDER[i] as (typeof ORDER)[number]);
      pending.set(this, i + 1);
    }
    return g;
  };
  const edges = new WeakMap<AudioNode, AudioNode[]>();
  const origConnect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (this: AudioNode, dest: unknown, ...rest: unknown[]) {
    if (dest instanceof AudioNode) {
      const list = edges.get(this) ?? [];
      list.push(dest);
      edges.set(this, list);
    }
    // biome-ignore lint/suspicious/noExplicitAny: the overloads of connect
    return (origConnect as any).call(this, dest, ...rest);
  } as typeof origConnect;

  /** The bus a source reaches (breadth first through what it connects to), and the gains on the way. */
  // The last gain before the bus is the playback instance (a line's gain, an effect's master
  // gain): sources that share it are one line or one effect.
  const groupIds = new WeakMap<AudioNode, number>();
  let nextGroup = 1;
  const groupOf = (n: AudioNode | null) => {
    if (!n) return null;
    if (!groupIds.has(n)) groupIds.set(n, nextGroup++);
    return groupIds.get(n) ?? null;
  };
  type Hop = { node: AudioNode; gain: number; via: AudioNode | null };
  const route = (src: AudioNode) => {
    let level: Hop[] = [{ node: src, gain: 1, via: null }];
    const seen = new Set<AudioNode>();
    for (let hop = 0; hop < 12 && level.length > 0; hop += 1) {
      const next: Hop[] = [];
      for (const { node, gain, via } of level) {
        if (seen.has(node)) continue;
        seen.add(node);
        const bus = buses.get(node);
        if (bus === 'voice' || bus === 'sfx' || bus === 'music') {
          return { bus, gain, busGain: (node as GainNode).gain.value, group: groupOf(via) };
        }
        if (bus === 'duck')
          return { bus: 'music' as const, gain, busGain: null, group: groupOf(via) };
        const isGain = node instanceof GainNode && node !== src;
        const g = isGain ? gain * node.gain.value : gain;
        for (const d of edges.get(node) ?? [])
          next.push({ node: d, gain: g, via: isGain ? node : via });
      }
      level = next;
    }
    return { bus: 'other' as const, gain: null, busGain: null, group: null };
  };

  let nextId = 1;
  /** A time on the audio clock (`when`), in `performance.now` ms; now when it is in the past. */
  const at = (node: AudioNode, when: unknown) => {
    const ahead = typeof when === 'number' ? when - node.context.currentTime : 0;
    return performance.now() + Math.max(0, ahead) * 1000;
  };
  const watch = (node: AudioScheduledSourceNode, kind: 'clip' | 'synth', when: unknown) => {
    const r = route(node);
    const begin = at(node, when);
    const buffer = node instanceof AudioBufferSourceNode ? node.buffer : null;
    const file = buffer ? (fileOf.get(buffer) ?? null) : null;
    const sound: ProbeSound = {
      id: nextId++,
      bus: r.bus,
      kind,
      file,
      t: begin,
      dur: buffer ? Math.round(buffer.duration * 1000) : null,
      stopAt: null,
      end: null,
      gain: r.gain,
      busGain: r.busGain,
      group: r.group,
    };
    soak.sounds.push(sound);
    // A source may be connected after its start is scheduled: routed again once it has been.
    const reroute = () => {
      if (sound.bus !== 'other') return;
      const again = route(node);
      sound.bus = again.bus;
      sound.gain = again.gain;
      sound.busGain = again.busGain;
      sound.group = again.group;
    };
    if (r.bus === 'other') setTimeout(reroute, 0);
    node.addEventListener('ended', () => {
      reroute();
      sound.end = performance.now();
    });
    const origStop = node.stop;
    node.stop = function (this: AudioScheduledSourceNode, when?: number) {
      if (sound.stopAt === null) sound.stopAt = at(this, when);
      return origStop.call(this, when);
    };
  };
  const origBufStart = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args) {
    watch(this, 'clip', args[0]);
    return origBufStart.apply(this, args as Parameters<typeof origBufStart>);
  };
  const origOscStart = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (this: OscillatorNode, ...args) {
    watch(this, 'synth', args[0]);
    return origOscStart.apply(this, args as Parameters<typeof origOscStart>);
  };

  const synth = window.speechSynthesis;
  if (synth) {
    const origSpeak = synth.speak.bind(synth);
    synth.speak = (u: SpeechSynthesisUtterance) => {
      const sound: ProbeSound = {
        id: nextId++,
        bus: 'voice',
        kind: 'speech',
        file: null,
        text: u.text.slice(0, 80),
        t: performance.now(),
        dur: null,
        stopAt: null,
        end: null,
        gain: u.volume,
        busGain: null,
        group: null,
      };
      soak.sounds.push(sound);
      u.addEventListener('end', () => {
        sound.end = performance.now();
      });
      u.addEventListener('error', () => {
        sound.end ??= performance.now();
      });
      origSpeak(u);
    };
    const origCancel = synth.cancel.bind(synth);
    synth.cancel = () => {
      const now = performance.now();
      for (const s of soak.sounds)
        if (s.kind === 'speech' && s.end === null && s.stopAt === null) s.stopAt = now;
      origCancel();
    };
  }
}

/** Takes what the probe gathered since the last drain (sounds still playing are kept). */
export function drainScript(): ProbeDrain {
  const s = window.__soak;
  const now = performance.now();
  const perf = performance as Performance & { memory?: { usedJSHeapSize: number } };
  const origin = performance.timeOrigin;
  const measures = performance.getEntriesByName('first-problem', 'measure');
  const firstProblem = measures.map((m) => ({ t: m.startTime, ms: m.duration }));
  performance.clearMeasures('first-problem');
  if (!s)
    return {
      now,
      marks: [],
      frames: [],
      sounds: [],
      taps: [],
      heap: null,
      origin,
      firstProblem,
      rejections: [],
    };
  // A sound that may still end is kept for the next drain (and reported once it has ended, or
  // when it is 60 s old).
  const done = s.sounds.filter((x) => x.end !== null || x.bus === 'music' || now - x.t > 60_000);
  s.sounds = s.sounds.filter((x) => !done.includes(x));
  const out: ProbeDrain = {
    now,
    marks: s.marks,
    frames: s.frames,
    sounds: done,
    taps: s.taps,
    heap: perf.memory?.usedJSHeapSize ?? null,
    origin,
    firstProblem,
    rejections: s.rejections,
  };
  s.marks = [];
  s.frames = [];
  s.taps = [];
  s.rejections = [];
  return out;
}

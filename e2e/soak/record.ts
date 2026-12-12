// What one run of the scripted play-through records (#34), and where: `e2e/soak/out/<run>.json`
// (git-ignored), read by `report.mjs`. A run is one browser context: the probe's marks, frames and
// sounds (drained from the page now and then), the console, the heap, the harness's own notes (a
// request played, a flow walked), and the app's events at the end (session.ended → math density).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { CDPSession, Page } from '@playwright/test';
import { type LocalEvent, localEvents } from '../fixtures/localChild';
import { drainScript, type ProbeDrain, probe } from './probe';

export const OUT = fileURLToPath(new URL('./out/', import.meta.url));

export interface Note {
  t: number;
  what: string;
  /** The wall clock (epoch ms) when it was noted: lines a note up with the run's video. */
  wall?: number;
  data?: unknown;
}

export interface RunFile {
  run: string;
  kind: 'tour' | 'plain' | 'soak' | 'first-run';
  grade: 'K' | '2';
  workshop: string | null;
  /** Which pass: `measured`, `repeat` or `recording`. */
  pass: string;
  cpuThrottle: number;
  load: { before: number[]; after: number[] | null; top: string };
  startedAt: string;
  console: { t: number; type: string; text: string }[];
  pageErrors: { t: number; text: string }[];
  heap: { t: number; used: number | null; cdp: number | null; at: string }[];
  notes: Note[];
  probe: Pick<ProbeDrain, 'marks' | 'frames' | 'sounds' | 'taps'>;
  events: LocalEvent[];
  dumps: string[];
  /**
   * For the acceptance (`accept.mjs`, #34), on the wall clock (epoch ms) so they line up with the
   * events' `ts`: the app's own tap -> first widget measures, each entry into the answer phase
   * (a widget the child can answer), and the page's unhandled rejections and error events.
   */
  accept: {
    firstProblem: { at: number; ms: number }[];
    answerable: number[];
    rejections: { at: number; kind: string; text: string }[];
  };
}

/** The three busiest processes (for the load line in the report). */
function busiest(): string {
  try {
    return execFileSync('ps', ['-eo', 'pcpu,comm', '--sort=-pcpu'], { encoding: 'utf8' })
      .trim()
      .split('\n')
      .slice(1, 4)
      .map((l) => l.trim().replace(/\s+/, '% '))
      .join(', ');
  } catch {
    return '';
  }
}

export class Recorder {
  readonly file: RunFile;
  #page: Page;
  #cdp: CDPSession | null = null;
  #now = 0;

  constructor(page: Page, meta: Pick<RunFile, 'run' | 'kind' | 'grade' | 'workshop' | 'pass'>) {
    this.#page = page;
    this.file = {
      ...meta,
      cpuThrottle: Number(process.env.SOAK_CPU ?? 4),
      load: { before: loadavg(), after: null, top: busiest() },
      startedAt: new Date().toISOString(),
      console: [],
      pageErrors: [],
      heap: [],
      notes: [],
      probe: { marks: [], frames: [], sounds: [], taps: [] },
      events: [],
      dumps: [],
      accept: { firstProblem: [], answerable: [], rejections: [] },
    };
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning')
        this.file.console.push({ t: this.#now, type: m.type(), text: m.text().slice(0, 400) });
    });
    page.on('pageerror', (e) =>
      this.file.pageErrors.push({ t: this.#now, text: String(e.message).slice(0, 400) }),
    );
  }

  /** Before the app first loads: the probe, and the CPU slowed like the tablet's. */
  async start(): Promise<void> {
    await this.#page.addInitScript(probe);
    this.#cdp = await this.#page.context().newCDPSession(this.#page);
    await this.#cdp.send('Emulation.setCPUThrottlingRate', { rate: this.file.cpuThrottle });
    await this.#cdp.send('HeapProfiler.enable').catch(() => {});
  }

  /** The page's clock now (ms), for a note. */
  async now(): Promise<number> {
    this.#now = await this.#page.evaluate(() => performance.now()).catch(() => this.#now);
    return this.#now;
  }

  async note(what: string, data?: unknown): Promise<void> {
    this.file.notes.push({ t: await this.now(), what, data, wall: Date.now() });
  }

  /** Takes what the probe gathered so far (keeps the page's arrays short). */
  async drain(): Promise<void> {
    const d = await this.#page.evaluate(drainScript).catch(() => null);
    if (!d) return;
    this.#now = d.now;
    this.file.probe.marks.push(...d.marks);
    for (const x of d.frames) this.file.probe.frames.push(Math.round(x * 10) / 10);
    this.file.probe.sounds.push(...d.sounds);
    this.file.probe.taps.push(...d.taps);
    const a = this.file.accept;
    for (const m of d.firstProblem) a.firstProblem.push({ at: d.origin + m.t, ms: m.ms });
    for (const r of d.rejections)
      a.rejections.push({ at: d.origin + r.t, kind: r.kind, text: r.text });
    for (const m of d.marks) {
      // Answerable: the answer phase with its widget's code loaded (`:w`), not its fallback.
      const answering = m.s.startsWith('pier:answer') && m.s.endsWith(':w');
      if (answering && !this.#answering) a.answerable.push(d.origin + m.t);
      this.#answering = answering;
    }
  }

  /** Whether the last screen state seen was the answer phase (marks are state changes). */
  #answering = false;

  /** The heap now: the page's own figure, and the V8 heap after a garbage collection. */
  async heap(at: string): Promise<void> {
    let cdp: number | null = null;
    try {
      await this.#cdp?.send('HeapProfiler.collectGarbage');
      const r = (await this.#cdp?.send('Runtime.getHeapUsage')) as { usedSize: number } | undefined;
      cdp = r?.usedSize ?? null;
    } catch {
      cdp = null;
    }
    const used = await this.#page
      .evaluate(
        () =>
          (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
            ?.usedJSHeapSize ?? null,
      )
      .catch(() => null);
    this.file.heap.push({ t: await this.now(), used, cdp, at });
  }

  #shots = new Set<string>();

  /**
   * A frame for the run's contact sheet, once per label, only on the recording pass
   * (`SOAK_SHOTS=1`: a screenshot costs frames, so the measured passes take none).
   */
  async shot(label: string): Promise<void> {
    if (process.env.SOAK_SHOTS !== '1' || this.#shots.has(label)) return;
    this.#shots.add(label);
    const dir = `${OUT}shots/${this.file.run}`;
    mkdirSync(dir, { recursive: true });
    const n = String(this.#shots.size).padStart(2, '0');
    await this.#page
      .screenshot({ path: `${dir}/${n}-${label}.png`, scale: 'css' })
      .catch(() => this.#shots.delete(label));
    await this.note('shot', label);
  }

  dump(name: string, body: string): void {
    mkdirSync(`${OUT}dumps`, { recursive: true });
    const safe = name.replace(/[^a-zA-Z0-9.-]+/g, '_').slice(0, 120);
    writeFileSync(`${OUT}dumps/${this.file.run}-${safe}.html`, body);
    this.file.dumps.push(safe);
  }

  /** Writes the run's file (also after a failure: what was measured until then). */
  async save(): Promise<string> {
    await this.drain();
    this.file.events = await localEvents(this.#page).catch(() => []);
    this.file.load.after = loadavg();
    // Taps the script made as DOM clicks, not pointer input (compare-length's lane fallback).
    (this.file as unknown as { syntheticTaps: number }).syntheticTaps = await this.#page
      .evaluate(() => (window as unknown as { __soakSynthetic?: number }).__soakSynthetic ?? 0)
      .catch(() => -1);
    mkdirSync(OUT, { recursive: true });
    const path = `${OUT}${this.file.run}.json`;
    writeFileSync(path, JSON.stringify(this.file));
    return path;
  }
}

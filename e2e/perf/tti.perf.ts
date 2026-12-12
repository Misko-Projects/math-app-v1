// Time to interactive on the children's tablet (#35; 02 §6 reports it, no budget enforces it).
//
// What is measured, per run, in one browser context with one child:
//   boot → picker              navigation start → "Tap to start" usable
//   picker tap → island ready  the tap on the child's name → the first request card usable
//   request tap → first widget the tap on that card → the item's widget usable and taking input
//                              (the play screen's data-phase=answer: in K mode, after the prompt)
// for a Kindergarten child and a second-grader (both "working above grade", as the trial's
// children), cold and warm, PERF_RUNS runs each (default 5): the median and the worst.
//
// "Usable": visible (opacity and visibility), not disabled, not inside an inert or aria-hidden
// part, first seen in an animation frame. Interactive: usable, and then 500 ms with no long task
// (a main-thread task of 50 ms or more, PerformanceObserver `longtask`). The time to interactive is
// the end of the last long task before that quiet window, or the moment the target became usable
// if no long task came after it. Times are from the navigation start (boot) or from the tap's
// `pointerdown` event time.
//
// Cold: a new context with the service worker blocked and the HTTP cache cleared (CDP), so every
// file comes from the server. Warm: the service worker is active and the whole path (picker,
// island, workshop) has been loaded once in the context; the measured run reloads the page.
//
// The CPU is slowed `PERF_CPU`× (default 4) through CDP before the measured run, never during
// the seeding. No network throttling; the server is local: the numbers are CPU-bound. The 1-minute
// load average is read before each run and reported with the numbers.
//
// The app's own first-problem measure (`performance.measure('first-problem')`, 04 §6.3) is
// reported beside the widget time: it ends when the first problem is on screen, not when the page
// is quiet.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  type Browser,
  type BrowserContextOptions,
  expect,
  type Page,
  test,
} from '@playwright/test';
import { type LocalChild, seedLocalChild } from '../fixtures/localChild';

const RUNS = Number(process.env.PERF_RUNS ?? 5);
const CPU = Number(process.env.PERF_CPU ?? 4);
const QUIET_MS = 500;
const OUT = fileURLToPath(new URL('./out/', import.meta.url));

const CHILDREN: { label: string; child: LocalChild }[] = [
  {
    label: 'K',
    child: { id: '019c0000-0000-7000-8000-0000000fa0a1', name: 'Kit', grade: 'K', advanced: true },
  },
  {
    label: 'G2',
    child: { id: '019c0000-0000-7000-8000-0000000fa0b2', name: 'Gus', grade: '2', advanced: true },
  },
];

/** What each step waits for. */
const TARGETS = {
  picker: '[data-testid="tap-to-start"]',
  island: '[data-testid="requests"] [data-request]',
  // The widget itself, loaded: WidgetHost draws .ni-widget around a loading mark first, and
  // around the coming-soon placeholder when the widget fails to load (that run fails, below).
  // And taking input: the play screen's `data-phase` is `answer` only once the item is ready for
  // an answer; in K mode that is after the spoken prompt, while the widget is drawn but locked.
  widget: '[data-phase="answer"] .ni-widget:not(:has(.ni-widget__loading, .ni-placeholder))',
} as const;
type Target = keyof typeof TARGETS;

type Mode = 'cold' | 'warm';
interface Sample {
  usable: number;
  tti: number;
  longTasks: number;
}
interface Run {
  mode: Mode;
  child: string;
  load: number;
  /** A fixed loop's time on the measured page over its time before the slow-down. */
  slowdown: number;
  picker: Sample;
  island: Sample;
  widget: Sample;
  firstProblem: number | null;
}

/** In the page from its first script: long tasks, taps, the targets' usable moments, measures. */
function probe(targets: Record<string, string>) {
  const perf = {
    lt: [] as [number, number][],
    taps: [] as number[],
    usable: {} as Record<string, number[]>,
    measures: [] as { name: string; duration: number }[],
  };
  (window as unknown as { __perf: typeof perf }).__perf = perf;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) perf.lt.push([e.startTime, e.startTime + e.duration]);
  }).observe({ type: 'longtask', buffered: true });
  addEventListener('pointerdown', (e) => perf.taps.push(e.timeStamp), true);
  const measure = performance.measure.bind(performance);
  performance.measure = ((...args: Parameters<typeof measure>) => {
    const m = measure(...args);
    perf.measures.push({ name: m.name, duration: m.duration });
    return m;
  }) as typeof performance.measure;
  const was: Record<string, boolean> = {};
  const usable = (el: Element | null) =>
    el instanceof HTMLElement &&
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    !(el as HTMLButtonElement).disabled &&
    el.closest('[inert], [aria-hidden="true"]') === null;
  const frame = (t: number) => {
    for (const [key, selector] of Object.entries(targets)) {
      const ok = usable(document.querySelector(selector));
      if (ok && !was[key]) perf.usable[key] = [...(perf.usable[key] ?? []), t];
      was[key] = ok;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

interface PerfState {
  now: number;
  lt: [number, number][];
  taps: number[];
  usable: Record<string, number[]>;
  measures: { name: string; duration: number }[];
}
/** The probe's record (empty until the new document has run it). */
const state = (page: Page): Promise<PerfState> =>
  page.evaluate(() => ({
    now: performance.now(),
    lt: [],
    taps: [],
    usable: {},
    measures: [],
    ...(window as unknown as { __perf?: Omit<PerfState, 'now'> }).__perf,
  }));

/** Waits until `target` is interactive after `from` (page time), and returns the times from it. */
async function interactive(page: Page, target: Target, from: number): Promise<Sample> {
  const deadline = Date.now() + 90_000;
  for (;;) {
    const s = await state(page);
    const usable = s.usable[target]?.find((t) => t >= from);
    if (usable !== undefined) {
      let end = usable;
      for (;;) {
        const hit = s.lt.find(([a, b]) => b > end && a < end + QUIET_MS);
        if (!hit) break;
        end = hit[1];
      }
      // A margin past the window: a long task still running when the page was asked is reported
      // only after it ends.
      if (s.now >= end + QUIET_MS + 100) {
        return {
          usable: Math.round(usable - from),
          tti: Math.round(end - from),
          longTasks: s.lt.filter(([a, b]) => b > from && a < end).length,
        };
      }
    }
    if (Date.now() > deadline) throw new Error(`${target}: not interactive in 90 s`);
    await page.waitForTimeout(200);
  }
}

const lastTap = async (page: Page) => (await state(page)).taps.at(-1) ?? 0;

/** A fixed busy loop's time on the page: read before the slow-down and on the measured page. */
const spin = (page: Page) =>
  page.evaluate(() => {
    const t = performance.now();
    let x = 0;
    for (let i = 0; i < 20_000_000; i += 1) x += i % 7;
    return x > 0 ? performance.now() - t : 0;
  });
const loadAverage = () => Number(readFileSync('/proc/loadavg', 'utf8').split(' ')[0]);

/** The path once, as a child takes it: picker, the child's name, the first card, its widget. */
async function walk(page: Page, child: LocalChild) {
  await page.getByTestId('tap-to-start').tap();
  await page.getByRole('button', { name: child.name, exact: true }).tap();
  await page.getByTestId('requests').locator('[data-request]').first().tap();
  await page.locator(TARGETS.widget).first().waitFor();
}

async function run(
  browser: Browser,
  use: BrowserContextOptions,
  mode: Mode,
  label: string,
  child: LocalChild,
): Promise<Run> {
  const context = await browser.newContext({
    ...use,
    serviceWorkers: mode === 'warm' ? 'allow' : 'block',
  });
  try {
    const page = await context.newPage();
    await page.addInitScript(probe, TARGETS);
    await seedLocalChild(page, child);
    const cdp = await context.newCDPSession(page);
    if (mode === 'warm') {
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
      await page.reload();
      await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
      await page.goto('/');
      await walk(page, child);
    } else {
      await cdp.send('Network.clearBrowserCache');
    }
    const fast = await spin(page);
    await page.goto('about:blank');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    const load = loadAverage();
    await page.goto('/', { waitUntil: 'commit' });
    const picker = await interactive(page, 'picker', 0);
    await page.getByTestId('tap-to-start').tap();
    await page.getByRole('button', { name: child.name, exact: true }).tap();
    const island = await interactive(page, 'island', await lastTap(page));
    await page.getByTestId('requests').locator('[data-request]').first().tap();
    const widget = await interactive(page, 'widget', await lastTap(page));
    expect(await page.locator('.ni-placeholder').count(), 'the widget, not its fallback').toBe(0);
    const firstProblem =
      (await state(page)).measures.filter((m) => m.name === 'first-problem').at(-1)?.duration ??
      null;
    // The slow-down the measured page really had (the same loop, after the measures).
    const slowdown = Math.round(((await spin(page)) / fast) * 10) / 10;
    return { mode, child: label, load, slowdown, picker, island, widget, firstProblem };
  } finally {
    await context.close();
  }
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;
const worst = (xs: number[]) => Math.max(...xs);

function table(runs: Run[]): string {
  const rows = [
    '| Measure | Child | Cold median | Cold worst | Warm median | Warm worst |',
    '|---|---|---|---|---|---|',
  ];
  const steps: [Target, string][] = [
    ['picker', 'boot → picker'],
    ['island', 'picker tap → island ready'],
    ['widget', 'request tap → first widget'],
  ];
  for (const [step, name] of steps)
    for (const { label } of CHILDREN) {
      const of = (mode: Mode) =>
        runs.filter((r) => r.mode === mode && r.child === label).map((r) => r[step].tti);
      const [cold, warm] = [of('cold'), of('warm')];
      rows.push(
        `| ${name} | ${label} | ${median(cold)} ms | ${worst(cold)} ms | ${median(warm)} ms | ${worst(warm)} ms |`,
      );
    }
  for (const { label } of CHILDREN) {
    const of = (mode: Mode) =>
      runs
        .filter((r) => r.mode === mode && r.child === label && r.firstProblem !== null)
        .map((r) => Math.round(r.firstProblem as number));
    const [cold, warm] = [of('cold'), of('warm')];
    rows.push(
      `| app's first-problem measure | ${label} | ${median(cold)} ms | ${worst(cold)} ms | ${median(warm)} ms | ${worst(warm)} ms |`,
    );
  }
  const loads = runs.map((r) => r.load);
  const slow = runs.map((r) => r.slowdown);
  rows.push(
    '',
    `${runs.length} runs, ${RUNS} per mode and child; CPU ${CPU}× slower (CDP); no network throttling, local server.`,
    `1-minute load average before each run: ${Math.min(...loads)} to ${Math.max(...loads)} (median ${median(loads)}).`,
    `Slow-down measured on the page (a fixed loop): ${Math.min(...slow)}× to ${Math.max(...slow)}×.`,
  );
  return rows.join('\n');
}

test('time to interactive on the tablet, cold and warm', async ({ browser }, testInfo) => {
  test.setTimeout(60 * 60_000);
  const use = testInfo.project.use as BrowserContextOptions;
  const runs: Run[] = [];
  for (const mode of ['cold', 'warm'] as const)
    for (const { label, child } of CHILDREN)
      for (let i = 0; i < RUNS; i += 1) {
        const r = await run(browser, use, mode, label, child);
        runs.push(r);
        console.log(
          `${mode} ${label} #${i + 1} load ${r.load}, slow-down ${r.slowdown}×: picker ${r.picker.tti} ms, island ${r.island.tti} ms, widget ${r.widget.tti} ms (first problem ${r.firstProblem === null ? '-' : Math.round(r.firstProblem)} ms)`,
        );
      }
  const md = table(runs);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}perf-report.json`, `${JSON.stringify({ cpu: CPU, runs }, null, 2)}\n`);
  writeFileSync(`${OUT}perf-report.md`, `${md}\n`);
  console.log(`\n${md}\n\nWritten to e2e/perf/out/perf-report.{md,json}`);
});

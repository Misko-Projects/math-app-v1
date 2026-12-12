import { defineConfig, devices } from '@playwright/test';

// `pnpm perf:report` (#35, 02 §6): time to interactive on the children's tablet, apart from
// `pnpm e2e` and from CI's checks (it measures, it asserts no budget). See tti.perf.ts for what is
// measured and how.
//
// One project, the children's tablet: 960×600 CSS pixels at 2× (the trial's tablets), touch, the
// Chromium of the e2e suite; the CPU is slowed 4× (`PERF_CPU`) through CDP. No network
// throttling, and the server is local: the numbers are CPU-bound. One worker: the runs never
// share the machine with each other.
//
// The server is the production topology of the e2e suite (the built app served by the Worker),
// with its own fresh local database, on `PERF_PORT` (default 8827).
//
// Environment:
//   PERF_PORT  the server's port (default 8827)
//   PERF_RUNS  runs per measure and mode (default 5)
//   PERF_CPU   the CPU slow-down (default 4)
const PORT = Number(process.env.PERF_PORT ?? 8827);

const chromeVersion =
  /Chrome\/([\d.]+)/.exec(devices['Desktop Chrome'].userAgent)?.[1] ?? '146.0.0.0';

export default defineConfig({
  testDir: '.',
  testMatch: /\.perf\.ts$/,
  outputDir: './out/test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    browserName: 'chromium',
    userAgent: `Mozilla/5.0 (Linux; Android 16; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVersion} Safari/537.36`,
    viewport: { width: 960, height: 600 },
    screen: { width: 960, height: 600 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    trace: 'off',
    actionTimeout: 30_000,
  },
  projects: [{ name: 'tablet-960' }],
  webServer: {
    // Its own database (apps/api/.wrangler/perf), never the E2E or soak one.
    command: `pnpm content:build && pnpm --filter @number-island/web build && node -e "require('node:fs').rmSync('apps/api/.wrangler/perf',{recursive:true,force:true})" && pnpm --filter @number-island/api exec wrangler d1 migrations apply DB --local --env preview --persist-to .wrangler/perf && pnpm --filter @number-island/api exec wrangler dev --port ${PORT} --ip 127.0.0.1 --env preview --persist-to .wrangler/perf`,
    cwd: '../..',
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});

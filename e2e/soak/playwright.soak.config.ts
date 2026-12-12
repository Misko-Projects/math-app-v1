import { defineConfig, devices } from '@playwright/test';

// The scripted play-through of #34 (`pnpm soak`), apart from `pnpm e2e` and from CI's checks.
//
// One project, the children's tablet: 960×600 CSS pixels at 2× (the trial's tablets), touch, the
// Chromium of the e2e suite; the CPU is slowed 4× per page (record.ts, `SOAK_CPU`). One worker:
// the runs measure frame times, so they never share the machine with each other.
//
// The server is the production topology of the e2e suite (the built app served by the Worker, its
// own fresh local database), on `SOAK_PORT` (default 8797) so it never meets a server on :8787.
//
// Environment:
//   SOAK_PORT    the server's port (default 8797)
//   SOAK_PASS    the pass's name in the run files: measured (default), repeat, recording
//   SOAK_VIDEO=1 record a video of every run (the recording pass only: video costs frames)
//   SOAK_SHOTS=1 the contact sheets' frames (the recording pass only)
//   SOAK_CPU     the CPU slow-down (default 4)
//   SOAK_MINUTES the soak's length (default 20)
const PORT = Number(process.env.SOAK_PORT ?? 8797);
const video = process.env.SOAK_VIDEO === '1';

const chromeVersion =
  /Chrome\/([\d.]+)/.exec(devices['Desktop Chrome'].userAgent)?.[1] ?? '146.0.0.0';

export default defineConfig({
  testDir: '.',
  testMatch: /soak\.spec\.ts$/,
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
    // A fresh context per run: an empty cache, and no service worker (a first visit, cold).
    serviceWorkers: 'block',
    video: video ? { mode: 'on', size: { width: 960, height: 600 } } : 'off',
    trace: 'off',
    // A control that never takes the tap fails the step (and the run says where), never hangs.
    actionTimeout: 15_000,
    launchOptions: { args: ['--autoplay-policy=user-gesture-required'] },
  },
  projects: [{ name: 'tablet-960' }],
  webServer: {
    // Its own database (apps/api/.wrangler/soak), never the E2E one: db-e2e.mjs wipes
    // .wrangler/e2e, which a running `pnpm e2e` server uses.
    command: `pnpm content:build && pnpm --filter @number-island/web build && node -e "require('node:fs').rmSync('apps/api/.wrangler/soak',{recursive:true,force:true})" && pnpm --filter @number-island/api exec wrangler d1 migrations apply DB --local --env preview --persist-to .wrangler/soak && pnpm --filter @number-island/api exec wrangler dev --port ${PORT} --ip 127.0.0.1 --env preview --persist-to .wrangler/soak`,
    // SOAK_TREE: serve another checkout (the "before" build of #34), driven by this script.
    cwd: process.env.SOAK_TREE ?? '../..',
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});

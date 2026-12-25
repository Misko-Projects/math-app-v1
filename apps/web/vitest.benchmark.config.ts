import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineProject } from 'vitest/config';

// The benchmark's local days are UTC days, whatever the machine (`benchmark/node-setup.mjs`).
process.env.TZ = 'UTC';

// The progression benchmark's own tests (`pnpm test:benchmark`, docs/BENCHMARK.md). They play whole
// simulated families, so they stay out of `pnpm test`; CI runs them in the `sim` job.
export default defineProject({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    name: 'web-benchmark',
    environment: 'node',
    include: ['benchmark/test/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});

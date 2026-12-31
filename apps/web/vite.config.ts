import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { defineConfig, type PluginOption } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { contentAssets } from './content-assets.ts';
import { dropClientAddressHeaders } from './dev-proxy.ts';
import { thirdPartyLicenses } from './third-party-licenses.ts';
import { zodWithoutJsonSchema } from './zod-json-schema.ts';

// Palette (05 §11); mirrors the design tokens in packages/ui/src/tokens/theme.css.
const THEME_COLOR = '#3f5e8a';
const BACKGROUND_COLOR = '#e9ddc4';

const MB = 1024 * 1024;
/** 02 §6: shell + content + K–3 narration audio ≤ 60 MB. The build fails above it. */
export const PRECACHE_BUDGET_BYTES = 60 * MB;
/** Workbox skips (with a warning) any single file above this; content JSON is the largest. */
const MAX_PRECACHE_FILE_BYTES = 10 * MB;

type PrecacheEntry = { url: string; size: number };

/** Workbox manifest transform: prints the precache size and enforces the budget. */
export async function checkPrecacheBudget<T extends PrecacheEntry>(
  entries: T[],
): Promise<{ manifest: T[] }> {
  const total = entries.reduce((sum, e) => sum + e.size, 0);
  const summary = `precache: ${entries.length} entries, ${(total / MB).toFixed(2)} MB (budget ${PRECACHE_BUDGET_BYTES / MB} MB)`;
  if (total > PRECACHE_BUDGET_BYTES) throw new Error(`${summary}: over the 02 §6 budget`);
  console.log(summary);
  return { manifest: entries };
}

/** Vite's default `server.fs.deny`, plus `pnpm secrets:link` output (apps/api/.dev.vars) and local D1 state. */
export const SECRET_FILE_DENY = [
  '.env',
  '.env.*',
  '*.{crt,pem}',
  '**/.git/**',
  '**/.dev.vars',
  '**/.dev.vars.*',
  // Local D1 state (apps/api/.wrangler): child profiles, the event log and credential hashes.
  '**/.wrangler/**',
] as const;

// 02 §3: Vite on :5173 proxies /api to `wrangler dev` on :8787 so the browser sees one origin.
// `--mode https` (pnpm dev:https) adds a self-signed certificate for LAN tablet testing.
export default defineConfig(({ mode }) => {
  // dist/THIRD-PARTY-LICENSES.txt from the app and service-worker bundles (LICENSES-ASSETS.md).
  const licenses = thirdPartyLicenses();
  const plugins: PluginOption[] = [
    react(),
    tailwindcss(),
    // Content JSON as static assets under /content/ (02 §6).
    contentAssets(),
    // No JSON Schema converter in the initial JS (02 §6b).
    zodWithoutJsonSchema(),
    licenses.app,
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // The new service worker waits for the next app launch (06 §8): src/app/pwa/launch.ts
      // registers it and src/sw.ts never calls skipWaiting(), so the browser activates an update
      // only once every app window has closed.
      registerType: 'prompt',
      injectRegister: false,
      includeManifestIcons: false,
      // The manifest loads with the visitor's sign-in (`crossorigin="use-credentials"`), so a
      // sign-in wall in front of the app does not answer it with a redirect (docs/DEPLOY.md).
      useCredentials: true,
      injectManifest: {
        // Classic script: the app registers /sw.js without `type: 'module'`.
        rollupFormat: 'iife',
        // 02 §1, §6: the app shell, every content JSON file (fetched, never bundled) and the
        // narration manifest. Not the `.vite/` build manifest, not the woff fallbacks (Chrome
        // uses woff2), and never anything under /api/. (vite-plugin-pwa adds
        // manifest.webmanifest itself.) Narration clips are not precached: Workbox installs one
        // entry at a time, and ~5,000 clips outlast one install event. The page warms them into
        // their own cache after launch (src/app/pwa/audioWarmup.ts; src/sw.ts serves them).
        // The felt texture (webp) is listed here, but src/sw.ts keeps it in a cache of its own, so
        // a texture that cannot be fetched never stops an install (#390).
        globPatterns: [
          '**/*.{html,js,css,woff2,svg,png,webp}',
          'content/*.json',
          'audio/manifest.json',
        ],
        maximumFileSizeToCacheInBytes: MAX_PRECACHE_FILE_BYTES,
        manifestTransforms: [checkPrecacheBudget],
        buildPlugins: { vite: [licenses.sw] },
      },
      manifest: {
        name: 'Number Island',
        short_name: 'Number Island',
        description: 'A cozy island math adventure.',
        lang: 'en',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        theme_color: THEME_COLOR,
        background_color: BACKGROUND_COLOR,
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
    }),
  ];
  if (mode === 'https') plugins.push(basicSsl());

  return {
    plugins,
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      strictPort: true,
      fs: {
        // Vite may serve any file under the workspace root, and `pnpm dev:lan` exposes it on the home
        // network. Keep Vite's defaults and also deny the Worker's secrets file (08 §6) and its local
        // D1 database (apps/api/.wrangler, 08 §5).
        deny: [...SECRET_FILE_DENY],
      },
      proxy: {
        // `xfwd` adds X-Forwarded-For/-Proto, which the API trusts only from loopback: per-client
        // login rate limits for tablets on `pnpm dev:lan`, and `Secure` cookies under
        // `pnpm dev:https` (08 §2, apps/api/src/lib/http.ts).
        // A client's own `CF-Connecting-IP` is dropped (dev-proxy.ts), so it cannot pick its address.
        '/api': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: false,
          xfwd: true,
          configure: dropClientAddressHeaders,
        },
      },
    },
    preview: { port: 4173, strictPort: true },
    build: {
      // scripts/bundle-size.mjs reads dist/.vite/manifest.json.
      manifest: true,
      target: 'es2023',
      rolldownOptions: {
        output: {
          // 02 §6: the initial JS is one file. Every module the entry imports statically (Rolldown's
          // `$initial` tag) goes into the entry chunk instead of ~20 shared chunks, which the
          // browser fetched at launch anyway; one file gzips ~7 KB smaller. On-demand chunks
          // (routes, workshops, the item core, music) stay separate and import from it.
          codeSplitting: { groups: [{ name: 'index', tags: ['$initial'] }] },
        },
      },
    },
  };
});

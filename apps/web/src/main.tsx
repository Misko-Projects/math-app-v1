import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import './styles.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { askAgainForFailedStyles } from '@/app/partStyles';
import { loadAvatarArt } from '@/app/picker/avatarArt';
import { launchApp } from '@/app/pwa/launch';

// Before anything loads on demand: a stylesheet that fails is asked for again (#378).
askAgainForFailedStyles();

// The avatar art is its own chunk; start it now so the profile picker's first cards draw with it.
void loadAvatarArt();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const render = () =>
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

// Production builds register the service worker after load; an update waits for the next launch
// (06 §8, src/app/pwa/launch.ts). `pnpm dev` has no service worker.
const sw =
  import.meta.env.PROD && 'serviceWorker' in navigator ? navigator.serviceWorker : undefined;
launchApp({
  container: sw,
  render,
  afterLoad: (run) => {
    if (document.readyState === 'complete') run();
    else window.addEventListener('load', run, { once: true });
  },
});

// Once a worker is active, fill the narration clip cache (02 §6, src/app/pwa/audioWarmup.ts). Its
// own chunk; failures are quiet (a missing clip is fetched on demand or falls back to Web Speech).
void sw?.ready
  .then(() => import('@/app/pwa/audioWarmup'))
  .then((m) => m.warmAudio())
  .catch(() => {});

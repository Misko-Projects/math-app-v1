// Narration without recorded clips, for specs that drive the app on Playwright's clock or are not
// about audio. A recorded clip plays on the audio clock, in real time, so a prompt of several
// seconds holds the answer phase (04 §2.3: latency is measured from "prompt narration finished")
// longer than the clock-driven steps of these specs expect. Without the audio manifest every line falls back
// to Web Speech (02 §5.5), as these lines did before they had clips.
//
// `page.route` alone is not enough: once the service worker controls the page (it installs in a
// few seconds, 02 §6) it answers `/audio/manifest.json` from its precache, and Playwright does not
// see requests a service worker answers. So the page's own fetch of the manifest fails too.
//
// The pwa spec and the narration specs keep the real clips.

import type { Page } from '@playwright/test';

/** Call before the app first loads in `page`. */
export async function quietNarration(page: Page): Promise<void> {
  await page.route('**/audio/manifest.json', (route) => route.abort());
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input), location.href);
      if (url.pathname === '/audio/manifest.json') {
        return Promise.reject(new TypeError('quietNarration: no audio manifest in this spec'));
      }
      return original(input, init);
    };
  });
}

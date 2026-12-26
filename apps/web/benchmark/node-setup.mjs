// Loaded before the benchmark (`node --import`).
//
// 1. One time zone for everyone: the app's local days (`localDay`) are part of the results.
// 2. Lets Node import the app's framework-free modules outside Vite. Some of them reach the UI kit
//    (`pierPlayable` asks it which widgets are registered), and the kit imports pictures and styles
//    that only Vite can load. The benchmark draws nothing, so each becomes an empty string.

import { registerHooks } from 'node:module';

process.env.TZ = 'UTC';

const ASSET = /\.(webp|png|jpe?g|svg|css|woff2?|mp3|ogg)(\?.*)?$/;

registerHooks({
  load(url, context, nextLoad) {
    if (!ASSET.test(url)) return nextLoad(url, context);
    return { format: 'module', source: 'export default "";', shortCircuit: true };
  },
});

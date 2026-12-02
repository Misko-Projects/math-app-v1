// TEMPORARY (PR #166): which platform fonts Chromium uses for the app's two stacks, with the
// fontsource faces the fit test loads. Removed before review.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const fs = resolve('apps/web/node_modules/@fontsource');
// The faces inlined as data URLs (a page cannot load fonts from file://).
const css = [
  'andika/latin-400.css',
  'andika/latin-700.css',
  'baloo-2/latin-700.css',
  'baloo-2/latin-800.css',
]
  .map((f) => {
    const dir = dirname(join(fs, f));
    const text = readFileSync(join(fs, f), 'utf8').replace(
      /url\(\.\/(files\/[^)]+\.woff2)\)/g,
      (_, p) => `url(data:font/woff2;base64,${readFileSync(join(dir, p)).toString('base64')})`,
    );
    return `<style>${text.replace(/url\(\.\/files\/[^)]+\.woff\)/g, 'local(none)')}</style>`;
  })
  .join('');
const stacks = {
  body: "'Andika', ui-sans-serif, system-ui, sans-serif",
  display: "'Baloo 2', ui-rounded, system-ui, sans-serif",
};
const samples = {
  latin: 'How many shells? 0123456789 Aa',
  math: '− × ÷ = + < > ½ ¼ ¾ ¢ $',
  marks: '→ ← ↑ ↓ • … “ ” ’',
};
const browser = await chromium.launch();
const page = await browser.newPage();
let html = `<html><head>${css}</head><body>`;
for (const [s, fam] of Object.entries(stacks))
  for (const [k, t] of Object.entries(samples))
    html += `<p id="${s}-${k}" style="font-family:${fam};font-weight:${s === 'body' ? 400 : 800}">${t}</p>`;
await page.setContent(`${html}</body></html>`);
await page.evaluate(async () => {
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
  await document.fonts.ready;
});
const cdp = await page.context().newCDPSession(page);
await cdp.send('DOM.enable');
await cdp.send('CSS.enable');
const { root } = await cdp.send('DOM.getDocument');
for (const s of Object.keys(stacks))
  for (const k of Object.keys(samples)) {
    const { nodeId } = await cdp.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector: `#${s}-${k}`,
    });
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    const used = fonts.map(
      (f) => `${f.familyName}${f.isCustomFont ? ' (web font)' : ''} x${f.glyphCount}`,
    );
    console.log(`font probe ${s} ${k}: ${used.join(', ')}`);
  }
await browser.close();

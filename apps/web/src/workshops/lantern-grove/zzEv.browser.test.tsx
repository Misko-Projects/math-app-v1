// TEMPORARY evidence renders at 960×600 (not committed): each format in the grove, K mode.
import * as engine from '@number-island/engine';
import { planLine, UiProvider } from '@number-island/ui';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { loadContent } from '@/app/boot/content';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@/styles.css';
import { PlayItemScreen } from '../play/PlayScreen';
import { groveDressing } from './dressing';
import { groveGround, type LanternMark, LanternString } from './GroveScene';

it('renders', async () => {
  const content = await loadContent();
  const { graph } = content.store;
  engine.initContent({
    templates: graph.templates,
    narration: content.narration,
    misconceptions: content.misconceptions,
    templateStats: graph.templateStats,
  });
  document.documentElement.style.height = '100%';
  document.body.style.height = '100%';
  const host = document.createElement('div');
  host.style.height = '100%';
  document.body.append(host);
  const root = createRoot(host);
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => undefined)));
  await page.viewport(960, 600);
  const marks: LanternMark[] = ['lit', 'lit', 'passed', 'lit'];
  let k = 0;
  for (const [id, seed] of [
    ['SUB.01.t1', 2],
    ['CNT.02.t1', 3],
    ['CNT.04.t1', 2],
    ['CNT.03.t3', 4],
  ] as const) {
    const item = engine.generateItem(graph.templates[id] as never, seed);
    const { answer: _a, ...presented } = item;
    k += 1;
    root.render(
      <UiProvider ageMode="k" narrationText={(key, v) => planLine(content.narration, key, v)?.text}>
        <PlayItemScreen
          workshop="lantern-grove"
          ground={groveGround}
          dressing={groveDressing}
          bottom={<LanternString total={7} marks={marks} />}
          item={presented}
          tier={item.tier}
          itemKey={k}
          phase="answer"
          cue={null}
          progress={{ done: 4, total: 7 }}
          onLeave={() => {}}
          onNext={() => {}}
          onHint={() => {}}
          onReplayPrompt={() => {}}
          onResponse={() => {}}
          onInteract={() => {}}
        />
      </UiProvider>,
    );
    await new Promise((r) => setTimeout(r, 2500));
    await page.screenshot({ path: `__ev__/f-${item.format}-${id}-960.png` });
  }
  expect(k).toBe(4);
});

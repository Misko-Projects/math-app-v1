// The parade waits for the road stone (#174 R1): while the stone is being written, no stone sets off
// for the Storehouse and nothing says they go there; when the write is in, the others start their
// journey with the new stone's, and exactly the stones not laid go.

import { UiProvider } from '@number-island/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { RoadParade } from './RoadParade';

const TEXT: Record<string, string> = {
  'ui.roadcrew.tray': '{n} stones',
  'ui.roadcrew.tray-one': '1 stone',
  'ui.roadcrew.stored': '{n} stones go to the storehouse',
  'ui.roadcrew.laid': 'Stone {n} is on the road',
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function parade(made: number, laid: number | null | undefined, reducedMotion = false) {
  act(() =>
    root.render(
      <UiProvider
        reducedMotion={reducedMotion}
        narrationText={(k, vars) =>
          TEXT[k]?.replace(/\{(\w+)\}/g, (_, v: string) => String(vars?.[v] ?? ''))
        }
      >
        <RoadParade made={made} laid={laid} />
      </UiProvider>,
    ),
  );
}

const stored = () => host.querySelector('[data-testid="road-crew-stored"]') as HTMLElement;

it('no stone sets off for the Storehouse while the road stone is being written', () => {
  parade(3, undefined);
  const waiting = stored();
  expect(waiting.className).not.toContain('ni-road-store');
  expect(waiting.getAttribute('aria-label')).toBe('3 stones');
  expect(host.querySelector('[data-testid="road-crew-laid"]')).toBeNull();

  parade(3, 1);
  const going = stored();
  // Drawn anew, so its journey (and its delay) starts now, after the new stone's arrival begins.
  expect(going).not.toBe(waiting);
  expect(going.className).toContain('ni-road-store');
  expect(going.dataset.stones).toBe('2');
  expect(going.getAttribute('aria-label')).toBe('2 stones go to the storehouse');
  expect(host.querySelector('[data-testid="road-crew-laid"]')?.className).toContain('ni-road-onto');
});

it('in reduced motion the pending picture does not say every stone goes to the Storehouse', () => {
  parade(3, undefined, true);
  expect(stored().getAttribute('aria-label')).toBe('3 stones');
  parade(3, 1, true);
  expect(stored().className).not.toContain('ni-road-store');
  expect(stored().getAttribute('aria-label')).toBe('2 stones go to the storehouse');
});

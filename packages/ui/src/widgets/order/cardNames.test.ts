// What an order card is called (#333, review rounds 1 and 2): the numbers it prints, a "?" as
// missing, and never a number it does not show.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { UiProvider, type UiProviderProps } from '../../preferences/UiProvider';
import { createDemoController } from '../demo';
import type { ConfigFor } from '../types';
import { OrderWidget } from './OrderWidget';

type Config = ConfigFor<'order'>;
type Item = Config['items'][number];

/** The key and its vars: a name shows which words were chosen, and with what. */
const words = (k: string, v?: Record<string, string | number>) =>
  v ? `${k}(${Object.values(v).join(', ')})` : k;

const line = (...marks: { at: number; label?: string }[]): Item['stimulus'] => ({
  kind: 'number-line',
  min: 0,
  max: 100,
  ticksEvery: 10,
  labelsEvery: null,
  marks,
});

/** The names of the first card, in the tray and pinned in a box, beside a plain card of 5. */
function names(card: Omit<Item, 'id'>): { tray: string | undefined; box: string | undefined } {
  const draw = (fixed?: Config['fixed']) => {
    const config: Config = {
      format: 'order',
      items: [
        { id: 'a', ...card },
        { id: 'b', value: 5 },
      ],
      direction: 'asc',
      ...(fixed ? { fixed } : {}),
    };
    return renderToStaticMarkup(
      createElement(
        UiProvider,
        // `children` is required by the props type; it is passed as the third argument instead.
        { narrationText: words } as UiProviderProps,
        createElement(OrderWidget, {
          config,
          tier: 'pictorial',
          disabled: false,
          onResponse: () => {},
          onInteract: () => {},
          demo: createDemoController(),
        }),
      ),
    );
  };
  const nameOf = (html: string, attribute: string) =>
    [...html.matchAll(/<(?:button|div)\b[^>]*>/g)]
      .map(([tag]) => tag)
      .find((tag) => tag.includes(attribute))
      ?.match(/aria-label="([^"]*)"/)?.[1];
  return {
    tray: nameOf(draw(), 'data-card="a"'),
    box: nameOf(draw({ 0: 'a' }), 'data-fixed="true"'),
  };
}

describe('the name of an order card', () => {
  it('is its label, or the number its line gives', () => {
    expect(names({ value: 37, label: '37' }).tray).toBe('37');
    expect(names({ value: 37, label: '37', stimulus: line({ at: 37, label: '37' }) }).tray).toBe(
      '37',
    );
    expect(names({ value: 37, stimulus: line({ at: 37, label: '37' }) }).tray).toBe('37');
    expect(names({ value: 37 }).tray).toBe('37');
  });

  it('is each number its line gives, from left to right whatever order the marks are in', () => {
    const marks = [
      { at: 88, label: '88' },
      { at: 60, label: '?' },
      { at: 12, label: '12' },
    ];
    const several = '12 88 ui.widget.missing';
    expect(names({ value: 60, stimulus: line(...marks) })).toEqual({
      tray: several,
      box: `ui.order.fixed(${several})`,
    });
    expect(names({ value: 60, label: 'A', stimulus: line(...marks) }).tray).toBe(`A ${several}`);
  });

  it('says a "?" is missing, in the tray and in a box', () => {
    expect(names({ value: 37, stimulus: line({ at: 37, label: '?' }) })).toEqual({
      tray: 'ui.widget.missing',
      box: 'ui.order.fixed(ui.widget.missing)',
    });
  });

  it('never gives a number the card does not show', () => {
    // Blank, or a bare mark: the card is told apart by its place among the cards.
    for (const card of [
      { value: 37, label: '' },
      { value: 37, stimulus: line({ at: 37 }) },
    ]) {
      expect(names(card)).toEqual({
        tray: 'ui.order.picture(1)',
        box: 'ui.order.fixed(ui.order.picture(1))',
      });
    }
  });
});

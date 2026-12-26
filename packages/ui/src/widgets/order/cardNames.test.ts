// What an order card is called (#333, review rounds 1 to 3): the numbers it prints, a "?" as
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

/** The widget's markup for `card` ("a") beside `other` ("b", a plain card of 5 unless given). */
function drawn(
  card: Omit<Item, 'id'>,
  fixed?: Config['fixed'],
  other: Omit<Item, 'id'> = { value: 5 },
): string {
  const config: Config = {
    format: 'order',
    items: [
      { id: 'a', ...card },
      { id: 'b', ...other },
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
}

/** The names of the first card, in the tray and pinned in a box, beside a plain card of 5. */
function names(card: Omit<Item, 'id'>): { tray: string | undefined; box: string | undefined } {
  const nameOf = (html: string, attribute: string) =>
    [...html.matchAll(/<(?:button|div)\b[^>]*>/g)]
      .map(([tag]) => tag)
      .find((tag) => tag.includes(attribute))
      ?.match(/aria-label="([^"]*)"/)?.[1];
  return {
    tray: nameOf(drawn(card), 'data-card="a"'),
    box: nameOf(drawn(card, { 0: 'a' }), 'data-fixed="true"'),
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

  it('is its own label, then the other number its line gives', () => {
    expect(names({ value: 37, label: 'A', stimulus: line({ at: 37, label: '37' }) })).toEqual({
      tray: 'A 37',
      box: 'ui.order.fixed(A 37)',
    });
    // Its own fraction as it is said; the line's number as it is printed, like the pictures' names.
    const half = 'num.1 den.2.one';
    const decimal = line({ at: 50, label: '0.5' });
    expect(names({ value: 50, label: '1/2', stimulus: decimal }).tray).toBe(`${half} 0.5`);
    expect(names({ value: 50, stimulus: line({ at: 50, label: '1/2' }) }).tray).toBe('1/2');
  });

  it('holds every text on the card: a fraction said in words is drawn as content, not text', () => {
    const cards: [Omit<Item, 'id'>, Omit<Item, 'id'>?][] = [
      [{ value: 37, label: 'A', stimulus: line({ at: 37, label: '37' }) }],
      [{ value: 50, stimulus: line({ at: 50, label: '1/2' }) }],
      [{ value: 50, label: '1/2', stimulus: line({ at: 50, label: '1/2' }) }],
      // A fraction in the row of labels over the pictures, and stacked beside its picture.
      [{ value: 50, label: '1/2', stimulus: line({ at: 50, label: '50' }) }],
      [{ value: 50, label: '1/2', stimulus: line({ at: 50 }) }],
      [
        { value: 50, label: '1/2', stimulus: line({ at: 50, label: '0.5' }) },
        { value: 75, label: '3/4', stimulus: line({ at: 75, label: '0.75' }) },
      ],
    ];
    for (const [card, other] of cards) {
      const [, tag = '', inside = ''] =
        drawn(card, undefined, other).match(/(<div\b[^>]*data-card="a"[^>]*>)(.*?)<\/div>/s) ?? [];
      const name = tag.match(/aria-label="([^"]*)"/)?.[1];
      const text = inside
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      expect(inside).toContain('ni-numberline');
      expect(name).toContain(text);
      // What is drawn as content is on the card all the same.
      if (name?.includes('den.2')) expect(inside).toMatch(/data-n="1(\/2)?"/);
    }
  });

  /** What the first card shows: its name, its text, and its numbers drawn as content. */
  const shown = (card: Omit<Item, 'id'>, other?: Omit<Item, 'id'>) => {
    const [, tag = '', inside = ''] =
      drawn(card, undefined, other).match(/(<div\b[^>]*data-card="a"[^>]*>)(.*?)<\/div>/s) ?? [];
    return {
      name: tag.match(/aria-label="([^"]*)"/)?.[1],
      text: inside
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
      content: [...inside.matchAll(/data-n="([^"]*)"/g)].map(([, n]) => n).join(' '),
      pointers: inside.match(/ni-numberline__pointer/g)?.length ?? 0,
    };
  };

  it('prints a number given twice once: a whole number at its mark, a fraction as its own', () => {
    const half = 'num.1 den.2.one';
    const other = { value: 75, label: '3/4', stimulus: line({ at: 75 }) };
    for (const [own, mark] of [
      ['1/2', '1/2'],
      [' 1/2 ', '1/2'],
      ['1/2', ' 1/2'],
    ]) {
      const card = { value: 50, label: own, stimulus: line({ at: 50, label: mark }) };
      // Stacked, where every card has a fraction, and in the row over the pictures.
      expect(shown(card, other)).toEqual({ name: half, text: '', content: '1 2', pointers: 1 });
      expect(shown(card)).toEqual({ name: half, text: '', content: '1/2', pointers: 1 });
    }
    expect(shown({ value: 37, label: ' 37', stimulus: line({ at: 37, label: '37' }) })).toEqual({
      name: '37',
      text: '37',
      content: '',
      pointers: 1,
    });
    // Two fractions that are not written alike are two numbers.
    expect(
      shown({ value: 50, label: '1/2', stimulus: line({ at: 50, label: '2/4' }) }, other),
    ).toEqual({ name: `${half} 2/4`, text: '2/4', content: '1 2', pointers: 1 });
  });

  it('draws a spaced label as it names it', () => {
    const plain: Omit<Item, 'id'> = { value: 0.25, label: '1/4' };
    expect(shown({ value: 0.5, label: ' 1/2 ' }, plain)).toEqual(
      shown({ value: 0.5, label: '1/2' }, plain),
    );
    expect(shown({ value: 0.5, label: ' 1/2 ' }, plain)).toMatchObject({
      text: '',
      content: '1 2',
    });
    expect(shown({ value: 37, label: ' 37 ' })).toEqual(shown({ value: 37, label: '37' }));
    expect(shown({ value: 88, label: ' 88¢ ' })).toEqual(shown({ value: 88, label: '88¢' }));
  });

  it('says a "?" is missing, however it is spaced, in the tray and in a box', () => {
    const missing = 'ui.widget.missing';
    const cards: [Omit<Item, 'id'>, string][] = [
      [{ value: 37, label: '?' }, missing],
      [{ value: 37, label: ' ? ' }, missing],
      [{ value: 37, stimulus: line({ at: 37, label: '?' }) }, missing],
      [{ value: 37, stimulus: line({ at: 37, label: ' ? ' }) }, missing],
      // The same "?" on the card and at its mark is one number missing.
      [{ value: 37, label: '?', stimulus: line({ at: 37, label: ' ?' }) }, missing],
      [{ value: 37, label: 'A', stimulus: line({ at: 37, label: '?' }) }, `A ${missing}`],
      [
        { value: 50, label: '1/2', stimulus: line({ at: 50, label: '?' }) },
        `num.1 den.2.one ${missing}`,
      ],
    ];
    for (const [card, name] of cards) {
      expect(names(card)).toEqual({ tray: name, box: `ui.order.fixed(${name})` });
    }
  });

  it('never gives a number the card does not show', () => {
    // Blank, or a bare mark: the card is told apart by its place among the cards.
    for (const card of [
      { value: 37, label: '' },
      { value: 37, label: '  ' },
      { value: 37, stimulus: line({ at: 37 }) },
      { value: 37, stimulus: line({ at: 37, label: ' ' }) },
    ]) {
      expect(names(card)).toEqual({
        tray: 'ui.order.picture(1)',
        box: 'ui.order.fixed(ui.order.picture(1))',
      });
    }
  });
});

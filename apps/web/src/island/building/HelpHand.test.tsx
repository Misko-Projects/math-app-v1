// What the hand points at (#284): a helping card in view before one that waits behind "more".
import { describe, expect, it } from 'vitest';
import { helpTarget } from './HelpHand';

function column(shown: string[], more: boolean): HTMLElement {
  const home = document.createElement('div');
  for (const id of shown) {
    const card = document.createElement('button');
    card.dataset.request = id;
    const bubble = document.createElement('span');
    bubble.className = 'ni-bubble';
    bubble.id = `bubble-${id}`;
    card.append(bubble);
    home.append(card);
  }
  if (more) {
    const foot = document.createElement('span');
    foot.dataset.testid = 'requests-more';
    const button = document.createElement('button');
    button.id = 'more';
    foot.append(button);
    home.append(foot);
  }
  return home;
}

describe('helpTarget', () => {
  it('the first helper, when it is in view', () => {
    expect(helpTarget(column(['a', 'b'], false), ['b', 'a'])?.id).toBe('bubble-b');
  });
  it('one in view before one behind "more"', () => {
    expect(helpTarget(column(['a', 'b'], true), ['c', 'b'])?.id).toBe('bubble-b');
  });
  it('"more" when it holds every helper', () => {
    expect(helpTarget(column(['a', 'b'], true), ['c'])?.id).toBe('more');
  });
  it('nothing when neither is on screen', () => {
    expect(helpTarget(column([], false), ['c'])).toBeNull();
  });
});

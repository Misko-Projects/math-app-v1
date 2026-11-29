import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CrateIcon } from './icons';

describe('CrateIcon (the build sheet lock)', () => {
  it('stands on no ground shadow (felt draws no ellipse shadows)', () => {
    const html = renderToStaticMarkup(createElement(CrateIcon, { width: 44 }));
    expect(html).toContain('<rect');
    expect(html).not.toContain('<ellipse');
  });
});

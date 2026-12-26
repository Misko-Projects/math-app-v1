// Story checks for the numbers printed inside a picture (#333): a line's mark labels, a split
// rectangle's sides and parts.
import { expect } from 'storybook/test';

const NUMERALS =
  '.ni-numberline__marklabel, .ni-numberline__numeral, .ni-am__side, .ni-am__part, .ni-am__area';

/** Gives the story's widget area another inner room, as the pier gives at another window size. */
export function setAreaRoom(canvasElement: HTMLElement, room: { w: number; h: number }): void {
  const area = canvasElement.querySelector<HTMLElement>('.story-widget-area');
  if (!area) throw new Error('no widget area');
  const cs = getComputedStyle(area);
  const px = (v: string) => Number.parseFloat(v) || 0;
  const content = cs.boxSizing !== 'border-box';
  const across = content
    ? 0
    : px(cs.paddingLeft) + px(cs.paddingRight) + px(cs.borderLeftWidth) + px(cs.borderRightWidth);
  const down = content
    ? 0
    : px(cs.paddingTop) + px(cs.paddingBottom) + px(cs.borderTopWidth) + px(cs.borderBottomWidth);
  area.style.width = `${room.w + across}px`;
  area.style.height = `${room.h + down}px`;
}

/**
 * Every numeral `pic` prints is drawn at 32 px or more (05 §11), side-by-side ones at least 4 px
 * apart, in reading order as `texts`, and a line's labels each on their own mark.
 */
export async function expectPictureNumerals(pic: Element, texts: readonly string[]): Promise<void> {
  const nums = [...pic.querySelectorAll<HTMLElement | SVGElement>(NUMERALS)].filter((el) =>
    el.textContent?.trim(),
  );
  await expect(nums.map((el) => el.textContent?.trim())).toEqual([...texts]);
  const boxes = nums.map((el) => {
    if (el instanceof SVGElement) return el.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect();
  });
  for (const [i, el] of nums.entries()) {
    const svg = el instanceof SVGElement ? el.ownerSVGElement : null;
    const scale = svg
      ? svg.getBoundingClientRect().width / svg.width.baseVal.value
      : el.getBoundingClientRect().height / (el as HTMLElement).offsetHeight;
    const size = Number.parseFloat(getComputedStyle(el).fontSize) * scale;
    await expect(size, `"${texts[i]}" as drawn`).toBeGreaterThanOrEqual(31.95);
    const a = boxes[i] as DOMRect;
    const mark = el.closest('.ni-numberline__mark')?.querySelector('circle, path');
    if (mark) {
      const m = mark.getBoundingClientRect();
      await expect(
        Math.abs((a.left + a.right) / 2 - (m.left + m.right) / 2),
        `"${texts[i]}" on its mark`,
      ).toBeLessThanOrEqual(1);
    }
    for (const [j, b] of boxes.entries()) {
      if (j <= i || Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) < 1) continue;
      await expect(
        Math.max(a.left - b.right, b.left - a.right),
        `"${texts[i]}" clear of "${texts[j]}"`,
      ).toBeGreaterThanOrEqual(4);
    }
  }
}

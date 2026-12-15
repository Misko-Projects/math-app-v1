import { expect, type Page, test } from '@playwright/test';
import { type LocalChild, seedLocalChild, seedLocalEvents } from '../fixtures/localChild';
import { ADA, BEN, sharedIslandEvents } from '../fixtures/sharedIsland';

// #36, seen on an iPad: the pictures on the island home's round buttons stood low (and the
// Storehouse to the right) of their buttons' centres, drawn squeezed into the icon's box, and a
// request card's place disc showed a cut-out of its building larger than the disc. Both engines
// drew it so. Tagged @smoke so the WebKit project runs it too (`pnpm e2e:smoke:webkit`).
//
// For every round icon button on the home, in K mode (88 px) and with captions (72 px): the
// picture's box is centred on the button within 1 px, what it draws (its ink) within 2 px, and the
// picture is drawn whole (its box has its viewBox's proportions). For every place disc: the whole
// building lies inside the disc's round window, centred within 1 px.

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
interface Measured {
  name: string;
  button: Box;
  picture: Box;
  ink: Box;
  /** The picture's width over its height, and its viewBox's (null: not an svg). */
  ratio: [number, number] | null;
}

/** Every laid-out round icon button and place disc, with its picture's box and ink. */
function measure(page: Page): Promise<{ buttons: Measured[]; discs: Measured[] }> {
  return page.evaluate(() => {
    const box = (r: DOMRect) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    // What an svg draws: its shapes' boxes, each grown by half its stroke (as `inkBox` in the kit).
    const ink = (root: Element): Box | null => {
      let left = Number.POSITIVE_INFINITY;
      let top = Number.POSITIVE_INFINITY;
      let right = Number.NEGATIVE_INFINITY;
      let bottom = Number.NEGATIVE_INFINITY;
      for (const n of Array.from(
        root.querySelectorAll<SVGGraphicsElement>(
          'path, ellipse, circle, rect, polygon, polyline, line',
        ),
      )) {
        if (n.closest('defs, clipPath, mask, pattern')) continue;
        const r = n.getBoundingClientRect();
        if (r.width <= 0 && r.height <= 0) continue;
        const style = getComputedStyle(n);
        const stroked = style.stroke !== 'none' && style.stroke !== '';
        const m = stroked ? n.getScreenCTM() : null;
        const half = stroked
          ? ((Number.parseFloat(style.strokeWidth) || 0) / 2) * (m ? Math.hypot(m.a, m.b) : 1)
          : 0;
        left = Math.min(left, r.left - half);
        top = Math.min(top, r.top - half);
        right = Math.max(right, r.right + half);
        bottom = Math.max(bottom, r.bottom + half);
      }
      return Number.isFinite(left) ? { left, top, right, bottom } : null;
    };
    const one = (el: Element): Measured | null => {
      const button = box(el.getBoundingClientRect());
      if (button.right - button.left === 0) return null;
      const name =
        el.getAttribute('data-testid') ??
        el.getAttribute('aria-label') ??
        el.getAttribute('data-place') ??
        el.textContent?.trim() ??
        '';
      // The next stone's chip is its picture (not an svg).
      const chip = el.querySelector('.ni-home-chip');
      if (chip) {
        const b = box(chip.getBoundingClientRect());
        return { name, button, picture: b, ink: b, ratio: null };
      }
      const svg = el.querySelector('svg');
      if (!svg) return null;
      const drawn = ink(svg);
      if (!drawn) return null;
      const s = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      return {
        name,
        button,
        picture: box(s),
        ink: drawn,
        ratio: vb && vb.height > 0 ? [s.width / s.height, vb.width / vb.height] : null,
      };
    };
    const all = (sel: string) =>
      Array.from(document.querySelectorAll(sel))
        .map(one)
        .filter((m): m is Measured => m !== null);
    return { buttons: all('.ni-iconbtn'), discs: all('.ni-place-tag') };
  });
}

/** The island home's pictures (`HOME_PICTURE` in IslandHub.tsx, px) and their buttons. */
const HOME_PICTURE = 44;
const HOME_PICTURES = ['decor-open', 'book-open', 'name-open', 'storehouse-open', 'build-open'];

const centre = (b: Box) => [(b.left + b.right) / 2, (b.top + b.bottom) / 2] as const;
const off = (a: Box, b: Box) => {
  const [ax, ay] = centre(a);
  const [bx, by] = centre(b);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
};

async function openHome(page: Page, child: LocalChild) {
  await page.setViewportSize({ width: 1180, height: 820 });
  await seedLocalChild(page, ADA, BEN);
  await seedLocalEvents(page, sharedIslandEvents);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: child.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();
  // The shared island's dock brings a friend when the island opens: its card goes first.
  const arrival = page.getByTestId('arrival');
  const arrived = await arrival.waitFor({ timeout: 5000 }).then(
    () => true,
    () => false,
  );
  if (arrived) {
    await page.keyboard.press('Escape');
    await expect(arrival).toHaveCount(0);
  }
  await expect(page.getByTestId('storehouse-open')).toBeVisible();
  await expect(page.locator('.ni-place-tag svg:visible').first()).toBeVisible();
}

test.describe('island home: pictures centred in their buttons', { tag: '@smoke' }, () => {
  for (const [mode, child, size] of [
    ['K mode', ADA, 88],
    ['captions (grade 2)', BEN, 72],
  ] as const) {
    test(`${mode}: every round button's picture is whole and centred, every place disc whole`, async ({
      page,
    }) => {
      await openHome(page, child);
      const { buttons, discs } = await measure(page);
      // The pictures this guards are there: the corner's Decorate, Book and the island's sign (this
      // island has no name yet), the column's three.
      for (const id of [...HOME_PICTURES, 'road-next'])
        expect(buttons.map((b) => b.name)).toContain(id);
      expect(discs.length).toBeGreaterThan(0);

      const wrong: string[] = [];
      for (const b of buttons) {
        const w = b.button.right - b.button.left;
        if (Math.abs(w - size) > 0.5) wrong.push(`${b.name}: ${w} px, not ${size}`);
        // The home's pictures are drawn at their own size (`HOME_PICTURE`), in both modes.
        const pw = b.picture.right - b.picture.left;
        const ph = b.picture.bottom - b.picture.top;
        if (
          HOME_PICTURES.includes(b.name) &&
          (Math.abs(pw - HOME_PICTURE) > 0.5 || Math.abs(ph - HOME_PICTURE) > 0.5)
        )
          wrong.push(`${b.name}: picture ${pw.toFixed(1)} × ${ph.toFixed(1)}, not ${HOME_PICTURE}`);
        if (off(b.picture, b.button) > 1)
          wrong.push(`${b.name}: picture ${off(b.picture, b.button).toFixed(1)} px off centre`);
        if (off(b.ink, b.button) > 2)
          wrong.push(`${b.name}: drawing ${off(b.ink, b.button).toFixed(1)} px off centre`);
        if (b.ratio && Math.abs(b.ratio[0] / b.ratio[1] - 1) > 0.01)
          wrong.push(`${b.name}: squeezed (${b.ratio[0].toFixed(2)} vs ${b.ratio[1].toFixed(2)})`);
      }
      for (const d of discs) {
        const [cx, cy] = centre(d.button);
        // The window inside the disc's 3 px rim.
        const radius = (d.button.right - d.button.left) / 2 - 3;
        const corner = Math.max(
          ...[d.ink.left, d.ink.right].flatMap((x) =>
            [d.ink.top, d.ink.bottom].map((y) => Math.hypot(x - cx, y - cy)),
          ),
        );
        if (corner > radius)
          wrong.push(`${d.name}: drawn ${corner.toFixed(1)} px out, window ${radius} px`);
        if (off(d.ink, d.button) > 1)
          wrong.push(`${d.name}: drawing ${off(d.ink, d.button).toFixed(1)} px off centre`);
      }
      expect(wrong).toEqual([]);
    });
  }
});

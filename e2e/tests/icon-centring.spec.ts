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
// picture is drawn whole (its box has its viewBox's proportions); the home's pictures are 11/18 of
// their button. For every place tag (7/9 of the button high), a ticket of two pictures, the job's
// activity and its place with a stitched seam between them (#363): each picture is drawn whole, its
// box at least 30 px and its ink centred there within 2 px, at least 3 px inside the tag's stitch
// and clear of the seam, the Practice Pier's emblem fills at least 70 % of its box, and the tag
// stays 8 px clear of the friend and the speaker.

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
  /** A place tag's card neighbours: its friend's picture and its speaker. */
  beside?: (Box | null)[];
  /** A place tag's pictures, in the order they stand: each one's box and ink. */
  pictures?: { activity: boolean; box: Box; ink: Box | null }[];
  /** A place tag's seam. */
  seam?: Box;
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
        // Only what is drawn: a shape hidden by its style is not seen.
        if (style.visibility === 'hidden' || style.display === 'none') continue;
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
      // Not laid out, or a card's hidden measuring copy (`data-ghost`): not what the child sees.
      if (button.right - button.left === 0 || el.closest('[data-ghost]')) return null;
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
      const li = el.closest('li');
      const near = (sel: string) => {
        const n = li?.querySelector(sel);
        return n ? box(n.getBoundingClientRect()) : null;
      };
      return {
        beside: el.matches('.ni-place-tag')
          ? [near('[data-card-row] > span:first-child > *'), near(':scope > span .ni-iconbtn')]
          : undefined,
        pictures: el.matches('.ni-place-tag')
          ? Array.from(el.querySelectorAll(':scope > svg'), (p) => ({
              activity: p.hasAttribute('data-activity'),
              box: box(p.getBoundingClientRect()),
              ink: ink(p),
            }))
          : undefined,
        seam: Array.from(el.querySelectorAll('.ni-place-tag__seam'), (s) =>
          box(s.getBoundingClientRect()),
        )[0],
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

/** The island home's pictures (`.ni-btn__picture`: 11/18 of their button). */
const HOME_PICTURES = ['decor-open', 'book-open', 'name-open', 'storehouse-open', 'build-open'];

/**
 * A control's picture against the rule for pictures a five-year-old reads without a caption (#36):
 * what it draws fills at least 70 % of its box on its longer side, centred in the box within 1 px,
 * and its thinnest line is at least 2.5 px wide where it is drawn.
 */
interface Inked {
  name: string;
  /** The ink's longer side over the box's matching side. */
  fill: number;
  /** The ink's centre from the box's centre, the larger of x and y (px). */
  offset: number;
  /** The thinnest stroke drawn, in px (Infinity: none). */
  thinnest: number;
}

/** Every laid-out element matching `sel`: its svg's ink against `boxSel`'s box (default the svg). */
function inked(page: Page, sel: string, boxSel?: string): Promise<Inked[]> {
  return page.evaluate(
    ([sel, boxSel]) => {
      const out: Inked[] = [];
      for (const el of Array.from(document.querySelectorAll(sel))) {
        if (el.closest('[data-ghost]')) continue;
        const svg = el.querySelector('svg');
        const boxEl = boxSel ? el.querySelector(boxSel) : svg;
        if (!svg || !boxEl) continue;
        const b = boxEl.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        let left = Number.POSITIVE_INFINITY;
        let top = Number.POSITIVE_INFINITY;
        let right = Number.NEGATIVE_INFINITY;
        let bottom = Number.NEGATIVE_INFINITY;
        let thinnest = Number.POSITIVE_INFINITY;
        // Each shape's box, grown by half its stroke (as `ink` in `measure` above).
        for (const n of Array.from(
          svg.querySelectorAll<SVGGraphicsElement>(
            'path, ellipse, circle, rect, polygon, polyline, line',
          ),
        )) {
          if (n.closest('defs, clipPath, mask, pattern')) continue;
          const r = n.getBoundingClientRect();
          if (r.width <= 0 && r.height <= 0) continue;
          const style = getComputedStyle(n);
          if (style.visibility === 'hidden' || style.display === 'none') continue;
          const filled = style.fill !== 'none' && style.fill !== '';
          const stroked = style.stroke !== 'none' && style.stroke !== '';
          if (!filled && !stroked) continue;
          const m = n.getScreenCTM();
          const width = stroked
            ? (Number.parseFloat(style.strokeWidth) || 0) * (m ? Math.hypot(m.a, m.b) : 1)
            : 0;
          if (stroked && width > 0) thinnest = Math.min(thinnest, width);
          left = Math.min(left, r.left - width / 2);
          top = Math.min(top, r.top - width / 2);
          right = Math.max(right, r.right + width / 2);
          bottom = Math.max(bottom, r.bottom + width / 2);
        }
        if (!Number.isFinite(left)) continue;
        out.push({
          name:
            el.getAttribute('data-testid') === 'book-tab'
              ? `tab ${el.getAttribute('data-chapter')}`
              : (el.getAttribute('data-testid') ??
                el.getAttribute('aria-label') ??
                el.textContent?.trim() ??
                ''),
          fill: Math.max((right - left) / b.width, (bottom - top) / b.height),
          offset: Math.max(
            Math.abs((left + right) / 2 - (b.left + b.right) / 2),
            Math.abs((top + bottom) / 2 - (b.top + b.bottom) / 2),
          ),
          thinnest,
        });
      }
      return out;
    },
    [sel, boxSel] as const,
  );
}

/** What breaks the rule, one line a picture (`strokes`: also hold its thinnest line to 2.5 px). */
function offRule(pictures: readonly Inked[], strokes: boolean): string[] {
  const wrong: string[] = [];
  for (const p of pictures) {
    if (p.fill < 0.7) wrong.push(`${p.name}: fills ${(p.fill * 100).toFixed(0)} % of its box`);
    if (p.offset > 1) wrong.push(`${p.name}: drawn ${p.offset.toFixed(1)} px off centre`);
    if (strokes && p.thinnest < 2.5)
      wrong.push(`${p.name}: a line ${p.thinnest.toFixed(1)} px wide`);
  }
  return wrong;
}

/** The home's pictures redrawn for #36 (the island's sign keeps its flag). */
const REDRAWN = ['decor-open', 'book-open', 'storehouse-open', 'build-open'];

const centre = (b: Box) => [(b.left + b.right) / 2, (b.top + b.bottom) / 2] as const;
const off = (a: Box, b: Box) => {
  const [ax, ay] = centre(a);
  const [bx, by] = centre(b);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
};

async function openHome(page: Page, child: LocalChild, [width, height]: readonly [number, number]) {
  await page.setViewportSize({ width, height });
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
  ] as const)
    for (const viewport of [
      [1180, 820],
      [960, 600],
      [820, 1180],
    ] as const)
      test(`${mode} at ${viewport.join('x')}: every round button's picture is whole and centred, every place tag whole`, async ({
        page,
      }) => {
        await openHome(page, child, viewport);
        await expect(page.locator('.ni-place-tag [data-activity]:visible').first()).toBeVisible();
        const { buttons, discs } = await measure(page);
        // The pictures this guards are there: the corner's Decorate, Book and the island's sign (this
        // island has no name yet), the column's three.
        for (const id of [...HOME_PICTURES, 'road-next'])
          expect(buttons.map((b) => b.name)).toContain(id);
        expect(discs.length).toBeGreaterThan(0);

        const wrong: string[] = [];
        for (const b of buttons) {
          // (A kindergarten card's speaker is 84 px on a short screen: its tag follows it.)
          const w = b.button.right - b.button.left;
          if (HOME_PICTURES.includes(b.name) && Math.abs(w - size) > 0.5)
            wrong.push(`${b.name}: ${w} px, not ${size}`);
          // The home's pictures follow their button: 11/18 of it (44 px in 72, 54 px in 88).
          const pw = b.picture.right - b.picture.left;
          const ph = b.picture.bottom - b.picture.top;
          const picture = (size * 11) / 18;
          if (
            HOME_PICTURES.includes(b.name) &&
            (Math.abs(pw - picture) > 0.5 || Math.abs(ph - picture) > 0.5)
          )
            wrong.push(`${b.name}: picture ${pw.toFixed(1)} × ${ph.toFixed(1)}, not ${picture}`);
          if (off(b.picture, b.button) > 1)
            wrong.push(`${b.name}: picture ${off(b.picture, b.button).toFixed(1)} px off centre`);
          if (off(b.ink, b.button) > 2)
            wrong.push(`${b.name}: drawing ${off(b.ink, b.button).toFixed(1)} px off centre`);
          if (b.ratio && Math.abs(b.ratio[0] / b.ratio[1] - 1) > 0.01)
            wrong.push(
              `${b.name}: squeezed (${b.ratio[0].toFixed(2)} vs ${b.ratio[1].toFixed(2)})`,
            );
        }
        let pier = 0;
        for (const d of discs) {
          const t = d.button;
          // 7/9 of its card's speaker high, the same for every place (#36); 56 px beside a closer
          // set card's 64 px speaker (#363).
          const speaker = d.beside?.[1];
          const band = speaker ? speaker.right - speaker.left : size;
          const high = Math.abs(band - 64) < 0.5 ? 56 : (band * 7) / 9;
          const h = t.bottom - t.top;
          const w = t.right - t.left;
          const [job, place] = d.pictures ?? [];
          if (d.pictures?.length !== 2 || !job?.activity || !place || place.activity || !d.seam) {
            wrong.push(`${d.name}: not an activity, a seam and a place`);
            continue;
          }
          // As wide as its two pictures, the seam's 10 px and 13 px at each end.
          const side = place.box.right - place.box.left;
          if (Math.abs(h - high) > 0.5 || Math.abs(w - (2 * side + 36)) > 0.5)
            wrong.push(`${d.name}: tag ${w.toFixed(1)} × ${h.toFixed(1)}`);
          if (side < 29.5) wrong.push(`${d.name}: pictures ${side.toFixed(1)} px`);
          for (const [what, p, end] of [
            ['activity', job, job.box.left - t.left],
            ['place', place, t.right - place.box.right],
          ] as const) {
            const pw = p.box.right - p.box.left;
            const ph = p.box.bottom - p.box.top;
            if (Math.abs(pw - side) > 0.5 || Math.abs(ph - side) > 0.5)
              wrong.push(`${d.name}, ${what}: picture ${pw.toFixed(1)} × ${ph.toFixed(1)}`);
            if (Math.abs(end - 13) > 1)
              wrong.push(`${d.name}, ${what}: ${end.toFixed(1)} px from the tag's end`);
            if (!p.ink) {
              wrong.push(`${d.name}, ${what}: nothing drawn`);
              continue;
            }
            // The stitch's inner edge is 10 px in (3 px rim, 5 px inset, 2 px thread); 3 px of air.
            const air = Math.min(
              p.ink.left - t.left - 10,
              t.right - p.ink.right - 10,
              p.ink.top - t.top - 10,
              t.bottom - p.ink.bottom - 10,
              p === job ? d.seam.left - p.ink.right : p.ink.left - d.seam.right,
            );
            if (air < 2.5)
              wrong.push(`${d.name}, ${what}: drawn ${air.toFixed(1)} px from the stitch`);
            // Centred across in its own box, and up and down in the tag.
            const from = off(p.ink, { ...p.box, top: t.top, bottom: t.bottom });
            if (from > 2)
              wrong.push(`${d.name}, ${what}: drawing ${from.toFixed(1)} px off centre`);
          }
          // The emblem's ink fills at least 70 % of its box.
          if (d.name === 'building/practice-pier' && place.ink)
            pier = Math.max(
              pier,
              Math.max(place.ink.right - place.ink.left, place.ink.bottom - place.ink.top) / side,
            );
          for (const n of d.beside ?? []) {
            if (!n) continue;
            const gap = Math.max(n.left - t.right, t.left - n.right);
            if (gap < 8) wrong.push(`${d.name}: ${gap.toFixed(1)} px from its neighbour`);
          }
        }
        // A card the child sees is played at the Practice Pier (this seed's first requests are):
        // its emblem fills at least 70 % of its box.
        if (pier < 0.7)
          wrong.push(`the pier's emblem fills ${(pier * 100).toFixed(0)} % (or is not shown)`);
        expect(wrong).toEqual([]);
      });
});

test.describe('pictures a child reads without a caption', { tag: '@smoke' }, () => {
  for (const [mode, child] of [
    ['K mode', ADA],
    ['captions (grade 2)', BEN],
  ] as const)
    test(`${mode} at 1180x820: the home's, the Build sheet's and the Book's tabs fill their boxes, centred`, async ({
      page,
    }) => {
      await openHome(page, child, [1180, 820]);
      const wrong: string[] = [];
      // The home's Build, Storehouse, Decorate and Book, in their 11/18 picture box.
      const home = (await inked(page, '.ni-iconbtn')).filter((p) => REDRAWN.includes(p.name));
      expect(home.map((p) => p.name).sort()).toEqual([...REDRAWN].sort());
      wrong.push(...offRule(home, true));

      // The Build sheet: its Move key (#358), its close cross and the pager's arrows; each
      // building's picture.
      await page.getByTestId('build-open').click();
      await expect(page.getByTestId('build-sheet')).toBeVisible();
      const controls = await inked(page, 'dialog[open] .ni-sheet__header .ni-iconbtn');
      expect(controls.length).toBe(4);
      expect(controls.map((c) => c.name)).toContain('move-open');
      wrong.push(...offRule(controls, true));
      // Four different pictures: the close cross is not the pager's back arrow.
      const header = await page
        .locator('dialog[open] .ni-sheet__header .ni-iconbtn svg')
        .evaluateAll((svgs) => svgs.map((s) => s.innerHTML));
      expect(new Set(header).size).toBe(4);
      // Beside the pager and the Move key stands the close button, and it draws the cross.
      const closeGlyphs = await page
        .locator('dialog[open] .ni-sheet__header .ni-iconbtn')
        .evaluateAll((btns) =>
          btns
            .filter((b) => !b.closest('.ni-sheet__header-mid, .ni-sheet__header-lead'))
            .map((b) => Array.from(b.querySelectorAll('svg path'), (p) => p.getAttribute('d'))),
        );
      expect(closeGlyphs).toEqual([['m9.5 9.5 29 29m0-29-29 29']]);
      // Every card on every page shows its building.
      const sheet = page.getByTestId('build-sheet');
      const pages = Number((await sheet.getAttribute('data-pages')) ?? '1');
      for (let p = 0; p < pages; p++) {
        if (p > 0) {
          await page.getByTestId('build-next').click();
          await expect(sheet).toHaveAttribute('data-page', String(p));
        }
        const thumbs = await inked(page, '[data-testid="build-sheet"] button:has([data-building])');
        expect(thumbs.length).toBeGreaterThan(0);
        expect(thumbs.length).toBe(
          await page.locator('[data-testid="build-sheet"] [data-card]').count(),
        );
        wrong.push(...offRule(thumbs, false).map((w) => `page ${p + 1}: ${w}`));
      }
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('build-sheet')).toHaveCount(0);

      // The Book's four chapter tabs, in the tab's picture box.
      await page.getByTestId('book-open').click();
      await expect(page.getByTestId('collection-book')).toBeVisible();
      const tabs = await inked(page, '[data-testid="book-tab"]', ':scope > span');
      expect(tabs.length).toBe(4);
      wrong.push(...offRule(tabs, true));
      expect(wrong).toEqual([]);
    });
});

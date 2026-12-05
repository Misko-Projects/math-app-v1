import { expect, type Page, test } from '@playwright/test';
import { seedLocalChild, seedLocalEvents } from '../fixtures/localChild';
import { ADA, BEN, DISPLACED, STANDING, sharedIslandEvents } from '../fixtures/sharedIsland';

// #22 part 4, the island's layout (06 §1: 960 × 600 is the smallest screen, 1280 × 800 the
// tablet): once the island has grown past the sandbar, the request row and the guide's line with
// its speaker cover no building, no badge, no road stone and no plot offered for a new building.
// The land is drawn in the room the controls leave.
//
// The island is the seeded one of two children (ring 1: four buildings, five stones, badges);
// Ben, in grade 2, is offered three requests: the request column beside the map shows as many
// whole cards as it holds (two at 960 × 600, all three at 1280 × 800) and a "1 more" button for the
// others. Nothing here waits on elapsed time.

const VIEWPORTS = [
  { width: 960, height: 600 },
  { width: 1280, height: 800 },
];

const COVERS =
  '[data-testid="requests"] > li, [data-testid="island-line"] > *, [data-testid="home-column"], [data-testid="home-corner"]';
const ON_THE_MAP = [
  '[data-scene="island"] [data-building]',
  '[data-built-by] [data-badge]',
  '[data-scene="island"] [data-stone]',
].join(', ');

/** What of `things` lies under one of `covers` or reaches off screen, as readable names. */
async function hidden(page: Page, things: string, covers: string): Promise<string[]> {
  return page.evaluate(
    ([thingSel, coverSel]) => {
      const name = (el: Element) =>
        el.getAttribute('data-building') ??
        el.getAttribute('data-badge') ??
        el.getAttribute('data-stone') ??
        el.getAttribute('data-plot') ??
        el.getAttribute('aria-label') ??
        el.tagName;
      const over = Array.from(document.querySelectorAll(coverSel as string)).map((el) => ({
        name: el.textContent?.trim().slice(0, 24) || name(el),
        r: el.getBoundingClientRect(),
      }));
      return Array.from(document.querySelectorAll(thingSel as string)).flatMap((el) => {
        const r = el.getBoundingClientRect();
        const out: string[] = [];
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
          out.push(`${name(el)} off screen`);
        for (const c of over)
          if (r.left < c.r.right && r.right > c.r.left && r.top < c.r.bottom && r.bottom > c.r.top)
            out.push(`${name(el)} under ${c.name}`);
        return out;
      });
    },
    [things, covers],
  );
}

for (const viewport of VIEWPORTS) {
  test(`the island at ${viewport.width} × ${viewport.height}: three requests and the guide's line cover nothing on the map`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize(viewport);
    await seedLocalChild(page, ADA, BEN);
    await seedLocalEvents(page, sharedIslandEvents);
    await page.getByTestId('tap-to-start').click();
    await page.getByRole('button', { name: BEN.name, exact: true }).click();
    await expect(page.getByTestId('child-home')).toBeVisible();
    // The shared island's dock brings Marlo when the island opens, and the home is free: his
    // arrival card shows (#25), a modal with its card focused; Escape sends it away before
    // anything is measured, and the focus goes back to the home.
    const arrival = page.getByTestId('arrival');
    await expect(arrival).toHaveAttribute('data-residents', 'marlo');
    await expect(arrival.getByRole('button', { name: 'Marlo' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(arrival).toHaveCount(0);

    const cards = page.getByTestId('requests').getByRole('listitem');
    // Three offered: two cards and "1 more" on the small tablet, all three on the large one.
    const shown = viewport.width === 960 ? 2 : 3;
    await expect(cards).toHaveCount(shown);
    await expect(page.getByTestId('requests')).toHaveAttribute('data-waiting', String(3 - shown));
    await expect(page.getByTestId('island-line').getByText(/\S/).first()).toBeVisible();
    const scene = page.locator('[data-scene="island"]');
    for (const id of STANDING)
      await expect(scene.locator(`[data-building="${id}"]`)).toHaveCount(1);
    await expect(page.locator('[data-built-by] [data-badge]')).toHaveCount(5);
    expect(await scene.locator('[data-stone]').count()).toBeGreaterThanOrEqual(5);

    // The map is whole, and under no request and no line of the guide.
    await expect.poll(() => hidden(page, ON_THE_MAP, COVERS)).toEqual([]);
    // The requests keep their whole targets, on screen, beside the avatars and the parent gate.
    expect(
      await hidden(page, '[data-testid="requests"] button', '[data-island-avatar], footer button'),
    ).toEqual([]);
    expect(
      await page.evaluate(() => ({
        w: document.documentElement.scrollWidth - innerWidth,
        h: document.documentElement.scrollHeight - innerHeight,
      })),
    ).toEqual({ w: 0, h: 0 });

    // The others are a press away: "1 more" shows the request that waited, and it too lies off
    // the map, whole, with nothing scrolling.
    const lighthouse = scene.locator('[data-building="lighthouse"]');
    const usual = await lighthouse.boundingBox();
    if (shown < 3) {
      await page.getByRole('button', { name: '1 more' }).click();
      await expect(cards).toHaveCount(shown);
      await expect.poll(() => hidden(page, ON_THE_MAP, COVERS)).toEqual([]);
    }
    // A card made taller (two rows of pictures) never moves the map: the column is beside it.
    await cards.first().evaluate((card) => {
      (card as HTMLElement).style.paddingTop = '70px';
    });
    await expect
      .poll(async () => (await cards.first().boundingBox())?.height ?? 0)
      .toBeGreaterThan(200);
    expect(await lighthouse.boundingBox()).toEqual(usual);
    await cards.first().evaluate((card) => {
      (card as HTMLElement).style.paddingTop = '';
    });

    // A new building: the plots offered for it are under no line of the guide either, and the
    // map has not moved (the requests step aside, their place is kept).
    const before = await lighthouse.boundingBox();
    await page.getByRole('button', { name: 'Build', exact: true }).click();
    const card = page.getByTestId('build-sheet').locator(`[data-card="${DISPLACED}"]`);
    await card.getByRole('button', { name: 'Build it' }).click();
    const targets = page.getByTestId('plot-targets').getByRole('button');
    await expect(targets.first()).toBeVisible();
    await expect(cards).toHaveCount(0);
    // However small the map is drawn, a plot's target is at least 64 px each way, and the
    // targets keep 12 px between them (06 §4): the drawn marker is only its picture.
    const boxes = await targets.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      }),
    );
    expect(boxes.length).toBeGreaterThan(0);
    for (const b of boxes) {
      expect(b.right - b.left).toBeGreaterThanOrEqual(64);
      expect(b.bottom - b.top).toBeGreaterThanOrEqual(64);
    }
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1)) {
        const gap = Math.max(
          Math.max(a.left, b.left) - Math.min(a.right, b.right),
          Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom),
        );
        expect(gap).toBeGreaterThanOrEqual(12);
      }
    await expect
      .poll(() => hidden(page, '[data-testid="plot-targets"] button', COVERS))
      .toEqual([]);
    expect(await hidden(page, ON_THE_MAP, COVERS)).toEqual([]);
    expect(await lighthouse.boundingBox()).toEqual(before);
    // A short press on the parent gate opens its hint over the column: the hint is painted above
    // the column's controls (readable) and takes no press, so "Go back" (end placing) stays a
    // whole target under it, hit at its centre and the middles of its edges.
    await page.getByRole('button', { name: /^Grown-ups/ }).click();
    await expect(page.locator('#parent-gate-hint')).toBeVisible();
    expect(
      await page.evaluate(() => {
        const z = (sel: string) =>
          Number(getComputedStyle(document.querySelector(sel) as Element).zIndex);
        const hint = document.querySelector('#parent-gate-hint') as Element;
        return {
          above: z('[data-testid="home-gate"]') > z('[data-testid="home-column"]'),
          pressThrough: getComputedStyle(hint).pointerEvents,
        };
      }),
    ).toEqual({ above: true, pressThrough: 'none' });
    const back = page.getByRole('button', { name: 'Go back' });
    expect(
      await back.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
        return [
          [cx, cy],
          [cx, r.bottom - 6],
          [r.left + 6, cy],
          [r.right - 6, cy],
        ].map(([x, y]) => el.contains(document.elementFromPoint(x as number, y as number)));
      }),
    ).toEqual([true, true, true, true]);
    expect(errors).toEqual([]);
  });
}

// #25: the corner holds Decorate, the Book, the week's shell jar, the child with their buddy, and
// the island's sign (unnamed) or the family (named): one row in both modes, nothing past the map's
// side or under the request column, the jar's whole 88 px a target, the buddy's face uncovered.
for (const viewport of VIEWPORTS)
  for (const child of [ADA, BEN])
    for (const named of [false, true])
      test(`the corner at ${viewport.width} × ${viewport.height} (${child.name}, ${named ? 'named' : 'unnamed'}): one row with the jar and the pair`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await seedLocalChild(page, ADA, BEN);
        await seedLocalEvents(page, [
          ...sharedIslandEvents,
          ...(named ? [{ type: 'island.named', childId: ADA.id, payload: { name: 'Shell' } }] : []),
        ]);
        await page.getByTestId('tap-to-start').click();
        await page.getByRole('button', { name: child.name, exact: true }).click();
        await expect(page.getByTestId('requests').getByRole('listitem').first()).toBeVisible();
        // The newcomers' cards (one at a time) are tapped away first.
        const arrival = page.getByTestId('arrival');
        await expect(async () => {
          if ((await arrival.count()) > 0) await arrival.getByRole('button').first().click();
          await expect(arrival).toHaveCount(0, { timeout: 1000 });
        }).toPass();
        await expect(page.getByTestId('weekly-jar')).toBeVisible();
        await expect(page.getByTestId('island-buddy')).toBeVisible();
        await expect(
          named
            ? page.getByTestId('island-family')
            : page.getByRole('button', { name: 'Name the island' }),
        ).toBeVisible();
        const corner = await page.evaluate(() => {
          const box = (el: Element) => el.getBoundingClientRect();
          const c = document.querySelector('[data-testid="home-corner"]') as HTMLElement;
          const items = Array.from(c.children)
            .map(box)
            .filter((r) => r.width > 0);
          const jar = document.querySelector('[data-testid="weekly-jar"]') as HTMLElement;
          const j = box(jar);
          // The jar takes a tap anywhere on it, top to bottom.
          const jarTaps = [j.top + 2, j.top + j.height / 2, j.bottom - 2].map((y) => {
            const hit = document.elementFromPoint(j.left + j.width / 2, y);
            if (jar.contains(hit)) return 'jar';
            return (
              hit?.closest('[data-testid]')?.getAttribute('data-testid') ?? hit?.tagName ?? 'none'
            );
          });
          const buddy = document.querySelector('[data-testid="island-buddy"]') as HTMLElement;
          const face = Array.from(
            buddy.querySelectorAll('[data-part="eye"], [data-part="mouth"]'),
          ).map((p) => {
            const r = box(p);
            return buddy.contains(
              document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
            );
          });
          const column = box(document.querySelector('[data-testid="home-column"]') as Element);
          return {
            spread:
              Math.max(...items.map((r) => r.bottom)) - Math.min(...items.map((r) => r.bottom)),
            bottoms: items.map((r) => Math.round(r.bottom)),
            right: Math.max(...items.map((r) => r.right)),
            columnLeft: column.left,
            bottom: Math.max(...items.map((r) => r.bottom)),
            jar: [Math.round(j.width), Math.round(j.height)],
            jarTaps,
            face,
          };
        });
        // One row, bottom-aligned (a wrapped item would sit a whole row higher).
        expect(corner.spread, `bottoms ${corner.bottoms.join(', ')}`).toBeLessThanOrEqual(8);
        expect(corner.right).toBeLessThanOrEqual(corner.columnLeft);
        expect(corner.bottom).toBeLessThanOrEqual(viewport.height);
        expect(corner.jar).toEqual([128, 88]);
        expect(corner.jarTaps).toEqual(['jar', 'jar', 'jar']);
        expect(corner.face.length).toBeGreaterThan(0);
        expect(corner.face.every(Boolean), 'the buddy’s eyes and mouth are uncovered').toBe(true);
      });

// The bottom-left corner wraps rather than clipping: six children on a named island, in
// portrait, kindergarten mode: every avatar is whole on screen and clear of the parent gate.
test('in portrait, six children: every avatar in the corner is whole and clear of the gate', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 1280 });
  const kids = ['Ada', 'Bo', 'Cy', 'Dee', 'Eli', 'Fen'].map((name, i) => ({
    id: `019c0000-0000-7000-8000-0000000c00a${i}`,
    name,
    grade: 'K' as const,
  }));
  const [first, ...rest] = kids;
  if (!first) throw new Error('no child');
  await seedLocalChild(page, first, ...rest);
  // Named: an unnamed island shows its sign where the family's row stands (#25).
  await seedLocalEvents(page, [
    { type: 'island.named', childId: first.id, payload: { name: 'Shell' } },
  ]);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: 'Ada', exact: true }).click();
  await expect(page.getByTestId('requests').getByRole('listitem').first()).toBeVisible();
  const avatars = page.locator('[data-testid="home-corner"] [data-island-avatar]');
  await expect(avatars).toHaveCount(6);
  const gate = await page.getByRole('button', { name: /^Grown-ups/ }).boundingBox();
  if (!gate) throw new Error('no gate');
  for (const box of await avatars.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }),
  )) {
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(800);
    expect(box.bottom).toBeLessThanOrEqual(1280);
    const overlaps =
      box.left < gate.x + gate.width &&
      box.right > gate.x &&
      box.top < gate.y + gate.height &&
      box.bottom > gate.y;
    expect(overlaps).toBe(false);
  }
});

/**
 * How far each request's speaker reaches into its own bubble, as `<n> px` lines: the overlap with
 * the bubble, and the gap above the speaker when it is under the bubble (at least 12 px, 06 §4).
 */
async function speakerOverBubble(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-testid="requests"] > li')).flatMap((li, i) => {
      const s = li.querySelector('.ni-replay')?.getBoundingClientRect();
      const b = li.querySelector('.ni-bubble')?.getBoundingClientRect();
      if (!s || !b) return [`card ${i}: no speaker or bubble`];
      const across = Math.min(s.right, b.right) - Math.max(s.left, b.left);
      const gap = s.top - b.bottom;
      return across > 0 && gap < 12
        ? [`card ${i}: speaker ${gap.toFixed(1)} px under the bubble`]
        : [];
    }),
  );
}

// A family of small islanders (Ten Turtles, the Hundred Whale's pod) is much shorter than the
// speaker; any resident may be. The speaker keeps its own place beside the resident, under the
// bubble, whatever the resident's height and however many pictures the bubble holds, for the
// kindergarten speaker (88 px) and the grade 1+ one (72 px).
for (const viewport of VIEWPORTS)
  for (const child of [ADA, BEN])
    test(`the island at ${viewport.width} × ${viewport.height} (${child.name}): no request's speaker covers its bubble`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await seedLocalChild(page, ADA, BEN);
      await seedLocalEvents(page, sharedIslandEvents);
      await page.getByTestId('tap-to-start').click();
      await page.getByRole('button', { name: child.name, exact: true }).click();
      await expect(page.getByTestId('child-home')).toBeVisible();
      const cards = page.getByTestId('requests').getByRole('listitem');
      await expect(cards.first()).toBeVisible();
      expect(await speakerOverBubble(page)).toEqual([]);
      // Every resident as short as it could be drawn, and a bubble of two rows of pictures.
      await page.evaluate(() => {
        for (const el of Array.from(
          document.querySelectorAll<HTMLElement>('[data-testid="requests"] [data-pebbling]'),
        ))
          el.style.height = '4px';
      });
      await cards
        .first()
        .locator('.ni-bubble')
        .evaluate((bubble) => {
          (bubble as HTMLElement).style.paddingTop = '70px';
        });
      await expect.poll(() => speakerOverBubble(page)).toEqual([]);
    });

/**
 * The home's fit (06 §1, §4): the map is drawn at least as large as this layout draws it (scene
 * px per unit on the seeded island: 0.665 at 960 × 600 and 0.963 at 1280 × 800, less 5 %; the old
 * layout drew it at 0.27–0.47 at 960 × 600), every request target and speaker is whole and at least the mode's
 * size, a request's pictures are drawn (their art, not their cells) at least 22 px and 8 px apart,
 * a family's tag at least 32 px,
 * no card reaches past the column, and the page never scrolls.
 */
const MAP_SCALE_FLOOR: Record<string, number> = {
  'Ada 960': 0.63,
  'Ben 960': 0.63,
  'Ada 1280': 0.91,
  'Ben 1280': 0.91,
};
for (const viewport of VIEWPORTS)
  for (const child of [ADA, BEN])
    test(`the home fits at ${viewport.width} × ${viewport.height} (${child.name}): map size, size bars, no scroll`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      // Both with the bunny, 22: the narrower guide, whose button must still be a whole target.
      await seedLocalChild(page, { ...ADA, guide: '22' }, { ...BEN, guide: '22' });
      await seedLocalEvents(page, sharedIslandEvents);
      await page.getByTestId('tap-to-start').click();
      await page.getByRole('button', { name: child.name, exact: true }).click();
      await expect(page.getByTestId('requests').getByRole('listitem').first()).toBeVisible();
      const fit = await page.evaluate(() => {
        const svg = document.querySelector('svg[data-scene="island"]') as SVGSVGElement;
        const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
        const box = (el: Element) => el.getBoundingClientRect();
        const targets = Array.from(
          document.querySelectorAll(
            '[data-testid="requests"] [data-request], [data-testid="requests"] .ni-replay, [data-testid="requests-more"] button',
          ),
        ).map((el) => Math.round(Math.min(box(el).width, box(el).height)));
        const pictures: number[] = [];
        const gaps: number[] = [];
        for (const card of Array.from(
          document.querySelectorAll('[data-testid="requests"] [data-request]'),
        )) {
          // What each picture draws (its art's content box), not its cell.
          const pics = Array.from(card.querySelectorAll('[data-picture]')).map((cell) => {
            const svg = cell.querySelector('svg') as SVGSVGElement;
            const b = svg.getBBox();
            const r = svg.getBoundingClientRect();
            const vb = svg.viewBox.baseVal;
            const k = r.width / (vb.width || r.width);
            const left = r.left + (b.x - vb.x) * k;
            return {
              left,
              right: left + b.width * k,
              long: Math.max(b.width, b.height) * k,
              row: box(cell).top,
            };
          });
          for (const [i, p] of pics.entries()) {
            pictures.push(Math.round(p.long));
            const prev = pics[i - 1];
            if (prev && Math.abs(prev.row - p.row) < 1) gaps.push(Math.round(p.left - prev.right));
          }
        }
        const tags = Array.from(document.querySelectorAll('[data-family-tag]')).map((t) =>
          Number.parseFloat(getComputedStyle(t).fontSize),
        );
        const list = document.querySelector('[data-testid="requests"]') as HTMLElement;
        const column = box(document.querySelector('[data-testid="home-column"]') as Element);
        const outside = Array.from(list.querySelectorAll('[data-request], .ni-replay')).filter(
          (el) => box(el).bottom > column.bottom + 0.5 || box(el).right > column.right + 0.5,
        ).length;
        return {
          scale,
          // The cloud bank lies under every caption of the top row and the column header.
          shore: (() => {
            const bank = document.querySelector('[data-scene="island"] [data-part="cloud-bank"]');
            const captions = Array.from(
              document.querySelectorAll(
                '[data-room="top"] .ni-caption, [data-shore-clear] .ni-caption',
              ),
            ).map((c) => box(c).bottom);
            return bank ? box(bank).top - Math.max(0, ...captions) : -1;
          })(),
          targets,
          pictures,
          gaps,
          tags,
          outside,
          scroll: [
            document.documentElement.scrollWidth - innerWidth,
            document.documentElement.scrollHeight - innerHeight,
          ],
        };
      });
      expect(
        fit.scale,
        `map scale ${fit.scale.toFixed(3)} (${child.name} ${viewport.width})`,
      ).toBeGreaterThanOrEqual(MAP_SCALE_FLOOR[`${child.name} ${viewport.width}`] ?? 1);
      const min = child.grade === 'K' ? 80 : 64;
      for (const t of fit.targets) expect(t).toBeGreaterThanOrEqual(min);
      for (const p of fit.pictures) expect(p).toBeGreaterThanOrEqual(22);
      for (const g of fit.gaps) expect(g).toBeGreaterThanOrEqual(8);
      for (const t of fit.tags) expect(t).toBeGreaterThanOrEqual(32);
      const guide = await page.getByTestId('island-guide').boundingBox();
      expect(Math.round(Math.min(guide?.width ?? 0, guide?.height ?? 0))).toBeGreaterThanOrEqual(
        min,
      );
      expect(fit.outside).toBe(0);
      expect(fit.shore, 'px between the lowest caption and the cloud bank').toBeGreaterThanOrEqual(
        0,
      );
      expect(fit.scroll).toEqual([0, 0]);
    });

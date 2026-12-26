// The island home's rows line up (Refs #36), in Chromium at the five landscape tablet sizes and in
// both age modes. The real app is booted in the browser (its own IndexedDB, no network, no
// audio), a family is seeded through the data store, and the home is rendered as the play route
// renders it. For every row of buttons:
// - the top bar (All done, the guide's replay, the Storehouse, Build, the next road stone): one
//   centre line, one diameter, the captions starting at one height, equal gaps in the column's
//   group, and the stone's chip centred on its button;
// - the row under each request bubble (the friend, the place's disc, the speaker): one centre
//   line, the disc centred between its neighbours, the same x on every card; the cards share
//   their left and right edges;
// - the bottom bar (Decorate, the Book, the shell jar, the pair, the family, "more", the gate):
//   one centre line, the captions starting at one height and keeping the margin to the edge;
// - the margins: the column keeps at least the left side's distance from the right edge (the
//   suggested card's ring and star included), nothing leaves the screen and nothing scrolls;
// - the corner never wraps, and every child's button is a whole target (80 px K, 64 px from G1).
// In portrait (800 × 1280, #236) the top bar is All done and the guide's replay across the
// screen, the column's row stands under it on a line of its own, and "more" stands at the
// column's foot above the corner, whose row runs to the gate.
// Families of one and three children, the island named or not, the next stone offered or not,
// "more" paged; the week's jar left out (#236); and at 1180 × 820 with a home-screen web app's
// safe-area insets, one side's alone included.
// And requests that look alike (#363: one friend, thing, count and place): two of them side by side
// at 960 × 600, told apart by the ticket's picture, its caption and the card's name; the really
// same ones say so; each caption is one whole line, clear of the row; hearing one starts nothing.
//
// Allowances: 1 px for centre lines, edges and gaps. Runs with the other fit checks (`web-fit`).

import type { ChildProfile } from '@number-island/shared';
import { createAudioManager } from '@number-island/ui';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, commands, page, userEvent } from 'vitest/browser';
import { AppProviders } from '@/app/AppServices';
import { type AppServices, bootApp } from '@/app/boot/boot';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@/styles.css';
import { ChildHomePage } from './ChildHomePage';
import { PlayLayout } from './PlayLayout';

/** A scene's picture counts for its first material requests (`Scene.counts`), else the plan's. */
const COUNTS = vi.hoisted(() => ({
  now: null as readonly number[] | null,
  copies: false,
  /** The plan's requests as look-alikes (#363), each with these items. */
  alike: null as readonly string[] | null,
  place: 'ten-boat-dock',
  /** Where each look-alike is played, card by card; else all at `place`. */
  places: null as readonly string[] | null,
  /** Who asks, card by card. */
  who: ['marlo'] as readonly string[],
  /** The look-alikes that are the Puzzle Tower's instead, by index: one piece of decor. */
  tower: [] as readonly number[],
}));
// The plan as the island makes it, with the first material requests' counts set by the scene: two
// cards of different counts show that every bubble keeps the column's edges and centres its row.
vi.mock('./planRequests', async (original) => {
  const real = await original<typeof import('./planRequests')>();
  return {
    ...real,
    planIslandRequests: (...args: Parameters<typeof real.planIslandRequests>) => {
      const planned = real.planIslandRequests(...args);
      const like = planned.requests[0];
      const base =
        COUNTS.alike && like
          ? {
              ...planned,
              requests: COUNTS.alike.map((templateId, i) => ({
                ...like,
                id: `alike-${i}`,
                residentId: COUNTS.who[i % COUNTS.who.length] as string,
                workshopId: COUNTS.tower.includes(i)
                  ? 'puzzle-tower'
                  : (COUNTS.places?.[i] ?? COUNTS.place),
                reward: COUNTS.tower.includes(i)
                  ? { materials: {}, decor: ['moon-lamp'] }
                  : { materials: { plank: 7 } },
                tasks: [
                  {
                    skillId: templateId.split('.').slice(0, 2).join('.'),
                    templateId,
                    seed: i,
                    context: 'practice' as const,
                    mode: 'item' as const,
                  },
                ],
              })),
            }
          : planned;
      // More asking than any column holds (#236: in portrait three cards fit, so "more" shows
      // only with more requests than a plan makes): the plan's requests three times over (a
      // kindergarten plan makes two).
      const plan = COUNTS.copies
        ? {
            ...base,
            requests: [0, 1, 2].flatMap((k) =>
              base.requests.map((r) => (k === 0 ? r : { ...r, id: `${r.id}-${k}` })),
            ),
          }
        : base;
      const counts = COUNTS.now;
      if (!counts) return plan;
      let next = 0;
      const requests = plan.requests.map((r) => {
        const [id] = Object.keys(r.reward.materials ?? {});
        const n = counts[next];
        if (id === undefined || n === undefined) return r;
        next += 1;
        return { ...r, reward: { ...r.reward, materials: { [id]: n } } };
      });
      return { ...plan, requests };
    },
  };
});

/** The week's jar left out of the corner: the row must close up where it stood (#236). */
const JAR = vi.hoisted(() => ({ absent: false }));
vi.mock('./WeeklyJar', async (original) => {
  const real = await original<typeof import('./WeeklyJar')>();
  return {
    ...real,
    WeeklyJar: (props: Parameters<typeof real.WeeklyJar>[0]) =>
      JAR.absent ? null : <real.WeeklyJar {...props} />,
  };
});

const VIEWPORTS = [
  [960, 600],
  [1024, 768],
  [1133, 744],
  [1180, 820],
  [1366, 1024],
  // Not a tablet: a short, wide window, where the 960 × 600 allowance must not apply.
  [1280, 650],
  // The allowance's edge: 700 px tall is a large screen (as `requestSizes` has it), one line.
  [1000, 700],
  // The portrait design viewport (06 §1): the top row spans the screen, the column stands under
  // it, and the corner's one row runs to the gate under the column (#236).
  [800, 1280],
  // The landscape design viewport (06 §1).
  [1280, 800],
] as const;
const MODES = [
  ['K', 'kindergarten'],
  ['2', 'text'],
] as const;
/** CSS px allowed between two centres, edges or gaps. */
const SLACK = 1;
/** The kit's smallest touch target (06 §4), in px. */
const TARGET_MIN = 64;
/** The least room between two targets (06 §4), in px. */
const TARGET_GAP = 12;
/** The suggested card's gold ring, outside its bubble (primitives.css), in px. */
const RING = 6;
/** Evidence only: `VITE_HUBFIT_SHOTS=1` saves each screen and its measures under node_modules. */
const SHOTS = import.meta.env.VITE_HUBFIT_SHOTS === '1';

interface Scene {
  name: string;
  family: 1 | 3;
  named: boolean;
  /** The road laid to the end of the open land: no next stone is offered. */
  roadDone: boolean;
  /** The first material requests' picture counts (the plan's own when absent). */
  counts?: readonly number[];
  /** The week's jar left out of the corner (#236). */
  noJar?: boolean;
  /** Three times the plan's requests, more than any column holds: "more" shows at every size. */
  many?: boolean;
  /** A weekly event is on: its sign stands above the cards (#25). */
  festival?: boolean;
}
const SCENES: Scene[] = [
  { name: 'three children, next stone', family: 3, named: true, roadDone: false },
  { name: 'one child, road done', family: 1, named: true, roadDone: true },
  { name: 'unnamed island', family: 3, named: false, roadDone: false },
  { name: 'cards of 3 and 7', family: 3, named: true, roadDone: false, counts: [3, 7] },
  { name: 'no jar', family: 3, named: true, roadDone: false, noJar: true },
  { name: 'many requests', family: 3, named: true, roadDone: false, many: true },
];

const KID = (n: number) => `019c0000-0000-7000-8000-0000000fa0${n}0`;
const NAMES = ['Robin', 'Sasha', 'Tomi'];

function profile(id: string, familyId: string, grade: ChildProfile['grade'], i: number) {
  return {
    id,
    familyId,
    name: NAMES[i] as string,
    birthYear: 2019,
    grade,
    advanced: false,
    avatar: {
      skinTone: ['s03', 's06', 's08'][i] as string,
      faceShape: 'round',
      hairStyle: 'short',
      hairColor: ['brown', 'black', 'blonde'][i] as string,
      eyeShape: 'round',
      eyeColor: 'brown',
      eyebrows: 'soft',
      glasses: null,
      freckles: false,
      beautyMark: false,
      top: 'tee',
      topColor: 'blue',
      bottom: 'shorts',
      bottomColor: 'green',
      shoes: 'sneakers',
      shoesColor: 'red',
      hat: null,
      accessory: null,
      buddy: 'nib',
    },
    picturePasswordHash: null,
    guide: 'shelly',
    avatarMade: true,
    skipPlacement: true,
    createdAt: 1 + i,
    updatedAt: 1 + i,
  } as ChildProfile;
}

let root: Root | null = null;
let app: AppServices | null = null;
/** Where the app is: its memory router keeps the address to itself. */
let path = () => '';
let host: HTMLElement;

beforeAll(async () => {
  document.documentElement.style.height = '100%';
  document.body.style.height = '100%';
  document.body.style.margin = '0';
  host = document.createElement('div');
  host.style.height = '100%';
  document.body.append(host);
  await document.fonts.ready;
});
afterAll(() => {
  root?.unmount();
  app?.dispose();
});

/** The browser's own text size (16 px unless a parent enlarged it): what every `rem` follows. */
const browserText = (px: number | null) => {
  document.documentElement.style.fontSize = px === null ? '' : `${px}px`;
};

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const frames = async (n = 4) => {
  for (let i = 0; i < n; i += 1) await frame();
};
async function until(test: () => boolean, what: string, ms = 20_000) {
  const end = performance.now() + ms;
  while (!test()) {
    if (performance.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

async function show(grade: ChildProfile['grade'], scene: Scene) {
  COUNTS.now = scene.counts ?? null;
  JAR.absent = scene.noJar === true;
  COUNTS.copies = scene.many === true;
  root?.unmount();
  root = null;
  app?.dispose();
  await new Promise<void>((resolve) => {
    const del = indexedDB.deleteDatabase('number-island');
    del.onsuccess = del.onerror = del.onblocked = () => resolve();
  });
  const services = await bootApp({
    createAudio: (content) => createAudioManager({ narration: content.narration, manifest: null }),
    sync: { online: () => false, setTimer: () => 0, clearTimer: () => {} },
  });
  app = services;
  const { familyId } = await services.store.device();
  const kids = Array.from({ length: scene.family }, (_, i) =>
    profile(KID(i + 1), familyId, i === 0 ? grade : i === 1 ? 'K' : '2', i),
  );
  await services.store.putProfiles(kids);
  const me = kids[0] as ChildProfile;
  const { island } = services.content.store.gameData;
  await services.store.append(
    'material.produced',
    { sessionId: 'seed', requestId: 'seed', workshopId: 'practice-pier', materials: { stone: 30 } },
    { childId: me.id },
  );
  if (scene.roadDone) {
    // Every stone on the first ring's land: the next one lies beyond it.
    const land = new Set((island.rings[0]?.plots ?? []).map((p) => `${p[0]},${p[1]}`));
    const beyond = island.road.find((s) => !land.has(`${s.plot[0]},${s.plot[1]}`));
    if (beyond)
      await services.store.append('road.extended', { to: beyond.n - 1 }, { childId: me.id });
  }
  const name = island.names?.[0]?.name;
  if (scene.named && name)
    await services.store.append('island.named', { name }, { childId: me.id });
  const [festival] = services.content.store.gameData.festivals;
  if (scene.festival && festival)
    await services.store.append(
      'festival.started',
      { festivalId: festival.id, kind: festival.kind, occurrence: 1 },
      { childId: null },
    );
  const started = await services.session.start(me.id);
  if (!started.ok) throw new Error(`session: ${started.reason}`);
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>picker</p> },
      {
        path: '/play/:childId',
        Component: PlayLayout,
        children: [{ index: true, Component: ChildHomePage }],
      },
    ],
    { initialEntries: [`/play/${me.id}`] },
  );
  path = () => router.state.location.pathname;
  root = createRoot(host);
  root.render(
    <AppProviders services={services}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  await until(() => document.querySelector('[data-testid="requests"] > li') !== null, 'requests');
  await until(
    () => (document.querySelector('[data-testid="road-next"]') !== null) !== scene.roadDone,
    'the road button',
  );
  if (scene.festival)
    await until(() => document.querySelector('[data-testid="festival-sign"]') !== null, 'the sign');
  await frames(8);
  if ((document.querySelector('[data-testid="weekly-jar"]') === null) !== JAR.absent)
    throw new Error(`the jar is ${JAR.absent ? 'shown' : 'missing'}`);
}

/**
 * A wrapped row's flex lines, lowest first. An item's line is where the flex layout put it: its
 * box as laid out, a relative offset taken back (`offsetTop` moves with it), and the items whose
 * boxes share their height on the screen share a line (a line's items can differ in height).
 */
function flexLines(row: HTMLElement, list: HTMLElement[]): HTMLElement[][] {
  const item = (el: HTMLElement) => {
    let n = el;
    while (n.parentElement && n.parentElement !== row) n = n.parentElement;
    return n;
  };
  const span = (el: HTMLElement) => {
    const s = getComputedStyle(el);
    const t = el.offsetTop - (s.position === 'relative' ? Number.parseFloat(s.top) || 0 : 0);
    return { t, b: t + el.offsetHeight };
  };
  const out: { t: number; b: number; items: HTMLElement[] }[] = [];
  for (const x of list) {
    const s = span(item(x));
    const line = out.find((l) => s.t < l.b && l.t < s.b);
    if (!line) out.push({ ...s, items: [x] });
    else {
      line.items.push(x);
      line.t = Math.min(line.t, s.t);
      line.b = Math.max(line.b, s.b);
    }
  }
  return out.sort((x, y) => y.t - x.t).map((l) => l.items);
}

type Box = {
  l: number;
  t: number;
  r: number;
  b: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
};
const asBox = (x: { left: number; top: number; width: number; height: number }): Box => ({
  l: x.left,
  t: x.top,
  r: x.left + x.width,
  b: x.top + x.height,
  cx: x.left + x.width / 2,
  cy: x.top + x.height / 2,
  w: x.width,
  h: x.height,
});
const rect = (el: Element | null | undefined): Box | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width === 0 && r.height === 0 ? null : asBox(r);
};
/** The layout box, without the suggested card's pulse (a transform that comes and goes). */
function layoutBox(el: HTMLElement): Box {
  let left = 0;
  let top = 0;
  for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) {
    left += n.offsetLeft;
    top += n.offsetTop;
  }
  return asBox({ left, top, width: el.offsetWidth, height: el.offsetHeight });
}
const all = (sel: string, within: ParentNode = document) =>
  Array.from(within.querySelectorAll<HTMLElement>(sel));
const one = (sel: string, within: ParentNode = document) => within.querySelector<HTMLElement>(sel);
/** A caption's line of text: its content box (the name's caption pads its box round its glyphs). */
function caption(button: Element): Box | null {
  const el = button.closest('.ni-iconbtn-wrap')?.querySelector('.ni-caption');
  const r = rect(el);
  if (!el || !r) return r;
  const s = getComputedStyle(el);
  const top = r.t + Number.parseFloat(s.paddingTop);
  const bottom = r.b - Number.parseFloat(s.paddingBottom);
  return asBox({ left: r.l, top, width: r.r - r.l, height: bottom - top });
}
const label = (el: Element) =>
  el.getAttribute('data-testid') ?? el.getAttribute('aria-label')?.slice(0, 24) ?? el.tagName;
const px = (n: number) => n.toFixed(1);

/** The page's safe-area insets as the app reads them (`env()`), in px. */
function insets() {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);
  const s = getComputedStyle(probe);
  const out = {
    top: Number.parseFloat(s.paddingTop),
    right: Number.parseFloat(s.paddingRight),
    bottom: Number.parseFloat(s.paddingBottom),
    left: Number.parseFloat(s.paddingLeft),
  };
  probe.remove();
  return out;
}

/** The buttons of each row, as the child sees them. */
function rows() {
  const top = [
    one('[data-room="top"] .ni-iconbtn'),
    one('[data-testid="island-line"] .ni-iconbtn'),
    ...all('[data-testid="home-column"] [data-shore-clear] .ni-iconbtn'),
  ].filter((b): b is HTMLElement => b !== null);
  const cards = all('[data-testid="requests"] > li').map((li) => ({
    li,
    bubble: one('.ni-bubble', li),
    // The friend's drawing (a Ten Turtle family's number beside it is not the friend).
    friend: one('[data-card-row] > span:first-child > *', li),
    disc: one('.ni-place-tag', li),
    speaker: one(':scope > span .ni-iconbtn', li),
    star: one('.ni-bubble__badge', li),
  }));
  const bottom = [
    ...all('[data-testid="home-corner"] .ni-iconbtn'),
    one('[data-testid="weekly-jar"]'),
    one('[data-testid="island-change-look"]'),
    ...all('[data-island-avatar]').filter((a) => !a.closest('.ni-home-family')),
  ].filter((b): b is HTMLElement => b !== null && rect(b) !== null);
  const side = [
    one('[data-testid="requests-more"] button'),
    one('[data-testid="home-gate"] button'),
  ].filter((b): b is HTMLElement => b !== null && rect(b) !== null);
  return { top, cards, bottom, side };
}

function spread(what: string, values: { name: string; v: number }[], out: string[]) {
  if (values.length < 2) return;
  const lo = Math.min(...values.map((x) => x.v));
  const hi = Math.max(...values.map((x) => x.v));
  if (hi - lo > SLACK) out.push(`${what}: ${values.map((x) => `${x.name} ${px(x.v)}`).join(', ')}`);
}

function problems(what: string, kindergarten: boolean): string[] {
  const out: string[] = [];
  const W = innerWidth;
  const H = innerHeight;
  const inset = insets();
  const margin = { left: Math.max(16, inset.left), right: Math.max(16, inset.right) };
  const { top, cards, bottom, side } = rows();
  const say = (s: string) => out.push(`${what}: ${s}`);

  // Portrait (#236): the column stands under the top bar, its row on a line of its own.
  const portrait = W < H;
  // The top bar.
  if (top.length < 4) say(`the top bar has ${top.length} buttons`);
  const topBoxes = top.map((b) => ({ name: label(b), box: rect(b) as Box, b }));
  const inColumn = (b: HTMLElement) => b.closest('[data-shore-clear]') !== null;
  const topLines: [string, typeof topBoxes][] = portrait
    ? [
        ['top bar', topBoxes.filter((x) => !inColumn(x.b))],
        ["column's row", topBoxes.filter((x) => inColumn(x.b))],
      ]
    : [['top bar', topBoxes]];
  for (const [part, list] of topLines) {
    spread(
      `${what}: ${part} centres`,
      list.map((x) => ({ name: x.name, v: x.box.cy })),
      out,
    );
    if (!kindergarten)
      spread(
        `${what}: ${part} captions start`,
        list.map((x) => ({ name: x.name, v: caption(x.b)?.t ?? Number.NaN })),
        out,
      );
  }
  if (portrait) {
    // Under everything the top bar draws (the guide, its bubble, All done's caption), 12 px clear.
    const bar = one('[data-room="top"]');
    const under = bar
      ? Math.max(rect(bar)?.b ?? 0, ...all('*', bar).map((el) => rect(el)?.b ?? 0))
      : H;
    const columnTop = Math.min(...topBoxes.filter((x) => inColumn(x.b)).map((x) => x.box.t));
    if (columnTop < under + TARGET_GAP - SLACK)
      say(`the column's row starts ${px(columnTop - under)} px under the top bar`);
  }
  spread(
    `${what}: top bar diameters`,
    topBoxes.map((x) => ({ name: x.name, v: x.box.w })),
    out,
  );
  const group = topBoxes.filter((x) => x.b.closest('[data-shore-clear]'));
  const gaps = group.slice(1).map((x, i) => ({
    name: `${group[i]?.name}→${x.name}`,
    v: x.box.l - (group[i]?.box.r ?? 0),
  }));
  spread(`${what}: gaps in the column's group`, gaps, out);
  for (const g of gaps) if (g.v < TARGET_GAP - SLACK) say(`${g.name}: only ${px(g.v)} px apart`);
  const shore = rect(one('[data-shore-clear]'));
  for (const x of group) {
    const c = caption(x.b);
    if (c && shore && c.b > shore.b + SLACK) say(`${x.name}'s caption reaches below its row`);
  }
  const chip = rect(one('[data-testid="road-next"] [data-stone-chip]'));
  const road = rect(one('[data-testid="road-next"]'));
  if (chip && road && (Math.abs(chip.cx - road.cx) > SLACK || Math.abs(chip.cy - road.cy) > SLACK))
    say(`the stone's chip is ${px(chip.cx - road.cx)}, ${px(chip.cy - road.cy)} off its button`);

  // The request cards.
  if (cards.length === 0) say('no request card');
  const edges = cards.map((c, i) => ({
    i,
    li: layoutBox(c.li),
    bubble: c.bubble && layoutBox(c.bubble),
  }));
  spread(
    `${what}: card left edges`,
    edges.map((e) => ({ name: `card ${e.i}`, v: e.li.l })),
    out,
  );
  spread(
    `${what}: card right edges`,
    edges.map((e) => ({ name: `card ${e.i}`, v: e.li.r })),
    out,
  );
  spread(
    `${what}: bubble left edges`,
    edges.map((e) => ({ name: `card ${e.i}`, v: e.bubble?.l ?? 0 })),
    out,
  );
  spread(
    `${what}: bubble right edges`,
    edges.map((e) => ({ name: `card ${e.i}`, v: e.bubble?.r ?? 0 })),
    out,
  );
  // Every bubble spans its card, in both modes: its edges are the row's under it. Each row of its
  // pictures is centred in it, however few there are.
  for (const [i, c] of cards.entries()) {
    const row = one('[data-card-row]', c.li);
    if (!c.bubble || !row) continue;
    const b = layoutBox(c.bubble);
    const r = layoutBox(row);
    if (Math.abs(b.l - r.l) > SLACK || Math.abs(b.r - r.r) > SLACK)
      say(`card ${i}: the bubble spans ${px(b.l)}–${px(b.r)}, its row ${px(r.l)}–${px(r.r)}`);
    const cells = Array.from(
      c.bubble.querySelector('.ni-bubble__pictures > .flex-wrap')?.children ?? [],
    ).map((el) => el.getBoundingClientRect());
    if (cells.length === 0) say(`card ${i}: no pictures found in its bubble`);
    const lines = new Map<number, DOMRect[]>();
    for (const cell of cells) {
      const key = Math.round(cell.top);
      lines.set(key, [...(lines.get(key) ?? []), cell]);
    }
    for (const line of lines.values()) {
      const mid =
        (Math.min(...line.map((x) => x.left)) + Math.max(...line.map((x) => x.right))) / 2;
      if (Math.abs(mid - b.cx) > SLACK)
        say(
          `card ${i}: a row of ${line.length} pictures is ${px(mid - b.cx)} px off the bubble's centre`,
        );
    }
  }
  const parts = cards.map((c, i) => ({
    i,
    friend: rect(c.friend),
    disc: rect(c.disc),
    speaker: rect(c.speaker),
  }));
  for (const p of parts) {
    const row = [
      { name: 'friend', box: p.friend },
      { name: 'place', box: p.disc },
      { name: 'speaker', box: p.speaker },
    ].filter((x): x is { name: string; box: Box } => x.box !== null);
    spread(
      `${what}: card ${p.i} row centres`,
      row.map((x) => ({ name: x.name, v: x.box.cy })),
      out,
    );
    if (p.friend && p.disc && p.speaker) {
      const mid = (p.friend.r + p.speaker.l) / 2;
      if (Math.abs(p.disc.cx - mid) > SLACK)
        say(
          `card ${p.i}: the place is ${px(p.disc.cx - mid)} px off centre between its neighbours`,
        );
    }
    if (p.speaker && p.speaker.w < TARGET_MIN - 0.5)
      say(`card ${p.i}: speaker ${px(p.speaker.w)} px`);
  }
  for (const part of ['friend', 'disc', 'speaker'] as const)
    spread(
      `${what}: ${part} x across cards`,
      parts.filter((p) => p[part]).map((p) => ({ name: `card ${p.i}`, v: p[part]?.cx ?? 0 })),
      out,
    );

  // The bottom bar. The one allowance (owner's decision, #36): at 960 × 600 in text mode "more"
  // and the gate share a lower line of their own, so the column keeps two request cards.
  const column = one('[data-testid="home-column"]');
  const allowance =
    column !== null && getComputedStyle(column).getPropertyValue('--foot-band').trim() === '76px';
  if (allowance !== (!kindergarten && H < 700 && W <= 1000))
    say(`the foot allowance is ${allowance ? 'on' : 'off'} at ${W}x${H}`);
  // Decorate, the Book, the jar (unless left out), the pair and the family or the island's sign.
  const fewest = one('[data-testid="weekly-jar"]') ? 4 : 3;
  if (bottom.length < fewest) say(`the bottom bar has ${bottom.length} buttons`);
  const line = (list: HTMLElement[]) =>
    list.map((b) => ({ name: label(b), v: (rect(b) as Box).cy }));
  // Kindergarten's card speaker (#36): 12 px under its bubble; 88 px like every kindergarten
  // button, 84 px (over the 80 px minimum) only under 700 px tall, so two cards fit at 960 × 600.
  if (kindergarten)
    for (const li of all('[data-testid="requests"] > li')) {
      const speaker = rect(one('.ni-replay', li)) as Box;
      const bubble = rect(one('.ni-bubble', li)) as Box;
      const size = H < 700 ? 84 : 88;
      if (Math.abs(speaker.w - size) > 0.5) say(`a card's speaker is ${px(speaker.w)} px wide`);
      if (speaker.t - bubble.b < 12 - SLACK)
        say(`a card's speaker is ${px(speaker.t - bubble.b)} px under its bubble`);
    }
  // From 1024 wide the column's top row keeps the cards' right edge (#36): in kindergarten its last
  // button ends on it; from grade 1 the row of equal slots spans the column and ends 12 px inside it
  // (its last caption's words clear of the first card's star). Only the narrowest column (960,
  // text mode) insets the row further (styles.css).
  if (W >= 1024) {
    const row = one('.ni-home-tools');
    const tools = all('.ni-home-tools .ni-iconbtn');
    const columnRight = rect(one('[data-testid="home-column"]'))?.r ?? 0;
    const end = kindergarten
      ? Math.max(...tools.map((b) => (rect(b) as Box).r))
      : (rect(row)?.r ?? 0) - Number.parseFloat(row ? getComputedStyle(row).paddingRight : '0');
    const inset = kindergarten ? 0 : 12;
    if (tools.length === 0 || Math.abs(columnRight - end - inset) > 1)
      say(`the top row ends ${px(columnRight - end)} px inside the column's right edge`);
  }
  // The corner's row never wraps (#236: portrait has a layout of its own). Were it to, each line
  // is still checked: a target's line is where the row's flex layout put its item (`flexLines`),
  // not the centre being checked, so a button pushed off its line still counts in it.
  const cornerEl = one('[data-testid="home-corner"]');
  const wrapped = cornerEl?.dataset.crowd === '3';
  if (wrapped) say(`the corner's row wraps at ${W}x${H}`);
  const lines = (list: HTMLElement[]) => (wrapped && cornerEl ? flexLines(cornerEl, list) : [list]);
  const [foot = [], ...upper] = lines(bottom);
  for (const l of upper) spread(`${what}: a wrapped line of the corner`, line(l), out);
  // Portrait: "more" stands at the column's foot, 12 px over the corner's row; the gate keeps the
  // foot line.
  const more = one('[data-testid="requests-more"] button');
  const onFoot = portrait ? side.filter((b) => b !== more) : side;
  if (portrait && more) {
    const m = rect(more) as Box;
    const rowTop = Math.min(...foot.map((b) => (rect(b) as Box).t));
    if (m.b > rowTop - TARGET_GAP + SLACK)
      say(`"more" ends ${px(rowTop - m.b)} px over the corner's row`);
  }
  if (allowance) {
    spread(`${what}: bottom bar centres`, line(foot), out);
    spread(`${what}: "more" and the gate`, line(side), out);
  } else spread(`${what}: bottom bar centres`, line([...foot, ...onFoot]), out);
  // The corner's items one gap apart (12 px; 24 after Decorate from grade 1): an item left out (the
  // jar) leaves no hole.
  if (cornerEl && !wrapped) {
    const items = Array.from(cornerEl.children)
      .filter((el) => getComputedStyle(el).position !== 'absolute')
      .map((el) => el.getBoundingClientRect());
    for (let i = 1; i < items.length; i += 1) {
      const gap = (items[i] as DOMRect).left - (items[i - 1] as DOMRect).right;
      const want = i === 1 && !kindergarten ? 24 : 12;
      if (Math.abs(gap - want) > SLACK)
        say(`the corner's item ${i} is ${px(gap)} px from the last`);
    }
  }
  // Targets side by side keep 12 px between them (06 §4): "more" and the gate, the corner's last
  // button and the gate.
  const near = [...bottom, ...side].filter((b) => !b.matches('[data-island-avatar]'));
  for (let i = 0; i < near.length; i += 1)
    for (let j = i + 1; j < near.length; j += 1) {
      const a = rect(near[i] as HTMLElement) as Box;
      const b = rect(near[j] as HTMLElement) as Box;
      const apart = Math.max(b.l - a.r, a.l - b.r);
      if (a.t < b.b && b.t < a.b && apart >= 0 && apart < TARGET_GAP - SLACK)
        say(
          `${label(near[i] as HTMLElement)} and ${label(near[j] as HTMLElement)} are ${px(apart)} px apart`,
        );
    }
  // Every child's button is a whole target (06 §4): 80 px in kindergarten, 64 px from grade 1. The
  // parent gate is a grown-up's (64 px in every mode); a request card is larger than any target.
  const least = kindergarten ? 80 : TARGET_MIN;
  for (const b of all('[data-testid="child-home"] button')) {
    const r = rect(b);
    if (!r || b.closest('[inert], [aria-hidden="true"], [data-testid="home-gate"]')) continue;
    if (b.matches('[data-request]')) continue;
    if (Math.min(r.w, r.h) < least - 0.5) say(`${label(b)} is ${px(r.w)} × ${px(r.h)} px`);
  }
  // No target of the bottom bar lies on another (the gate over the corner's last button).
  const targets = [...bottom, ...side].filter((b) => !b.matches('[data-island-avatar]'));
  for (let i = 0; i < targets.length; i += 1)
    for (let j = i + 1; j < targets.length; j += 1) {
      const a = rect(targets[i] as HTMLElement) as Box;
      const b = rect(targets[j] as HTMLElement) as Box;
      if (a.l < b.r - SLACK && b.l < a.r - SLACK && a.t < b.b - SLACK && b.t < a.b - SLACK)
        say(`${label(targets[i] as HTMLElement)} and ${label(targets[j] as HTMLElement)} overlap`);
    }
  // The corner holds its row: nothing in it reaches past its box (under the column).
  const cornerBox = rect(one('[data-testid="home-corner"]'));
  for (const b of bottom)
    if (cornerBox && (rect(b) as Box).r > cornerBox.r + SLACK)
      say(`${label(b)} slides out of the corner`);
  // The family drawn smaller, or on its own line, only where three children do not fit.
  const family = all('[data-island-avatar]');
  const compact = family.some((a) => (rect(a) as Box).w < 60);
  if (compact && !portrait && (family.length < 3 || W > 1024))
    say(`the family is drawn small at ${W}x${H}`);
  const familyLine = one('.ni-home-family');
  if (familyLine) {
    if (!portrait && (W > 1000 || family.length < 3))
      say(`the family has its own line at ${W}x${H}`);
    spread(`${what}: the family's line`, line(all('[data-island-avatar]', familyLine)), out);
    const f = rect(familyLine) as Box;
    const shoreBottom = rect(one('[data-shore-clear]'))?.b ?? 0;
    const sideTop = Math.min(
      ...side.map((b) => (rect(b) as Box).t),
      ...cards.map((c) => rect(c.li)?.t ?? H),
    );
    const columnLeft = rect(one('[data-testid="home-column"]'))?.l ?? W;
    if (f.t < shoreBottom + 16) say("the family's line reaches the cloud bank");
    if (f.r > columnLeft - 12 + SLACK && f.b > sideTop)
      say(`the family's line runs under the column`);
    if (cornerBox && f.b > cornerBox.t - 8) say("the family's line touches the bar");
  }
  const sameKind = bottom.filter((b) => b.matches('.ni-iconbtn'));
  spread(
    `${what}: bottom round buttons`,
    sameKind.map((b) => ({ name: label(b), v: (rect(b) as Box).w })),
    out,
  );
  if (!kindergarten) {
    const caps = bottom.map((b) => ({ b, name: label(b), c: caption(b) })).filter((x) => x.c);
    // Per line of the corner: one line unless it wraps (portrait).
    for (const l of lines(bottom))
      spread(
        `${what}: bottom captions start`,
        caps.filter((x) => l.includes(x.b)).map((x) => ({ name: x.name, v: x.c?.t ?? 0 })),
        out,
      );
    for (const x of caps)
      if ((x.c?.b ?? 0) > H - Math.max(16, inset.bottom) + SLACK)
        say(`${x.name}'s caption is ${px(H - (x.c?.b ?? 0))} px from the bottom edge`);
  }

  // The margins: the column (the suggested card's ring and star and its pulse at its largest
  // included) keeps the left side's distance from the right edge.
  const left = Math.min(
    ...[one('[data-room="top"] .ni-iconbtn'), one('[data-testid="home-corner"]')].map(
      (el) => rect(el)?.l ?? W,
    ),
  );
  if (left < margin.left - SLACK) say(`the left side is ${px(left)} px from the edge`);
  const columnBox = rect(one('[data-testid="home-column"]'));
  let right = columnBox?.r ?? 0;
  for (const c of cards) {
    if (!c.bubble || !c.li) continue;
    const b = layoutBox(c.bubble);
    const pulse = c.bubble.dataset.recommended === 'true' ? pulseGrowth(c.bubble) : 0;
    const ring = c.bubble.dataset.recommended === 'true' ? RING : 0;
    right = Math.max(right, b.r + pulse * b.w * 0.5 + ring);
    const star = c.star ? layoutBox(c.star) : null;
    if (star) right = Math.max(right, star.r + pulse * b.w * 0.5);
  }
  if (W - right < left - SLACK)
    say(
      `the column reaches ${px(W - right)} px from the right edge (the left side keeps ${px(left)})`,
    );

  // The whole screen: on it, and still.
  for (const b of all('[data-testid="child-home"] button')) {
    const r = rect(b);
    if (!r || b.closest('[inert], [aria-hidden="true"]')) continue;
    if (r.l < -0.5 || r.t < -0.5 || r.r > W + 0.5 || r.b > H + 0.5) say(`${label(b)} off screen`);
  }
  const doc = document.scrollingElement as HTMLElement;
  if (doc.scrollHeight > H + 1 || doc.scrollWidth > W + 1) say('the page scrolls');
  return out;
}

/** What a caption draws: its letters across, its lines down. Its own box is wider (264 px). */
function letters(cap: HTMLElement): Box {
  const range = document.createRange();
  range.selectNodeContents(cap);
  // A drawn line's rect; a collapsed space's has no width.
  const lines = [...range.getClientRects()].filter((r) => r.width >= 1);
  const box = rect(cap) as Box;
  const left = Math.min(...lines.map((r) => r.left));
  const width = Math.max(...lines.map((r) => r.right)) - left;
  return asBox({ left, top: box.t, width, height: box.h });
}

/** A card's ticket (#363): its pictures' size, its captions whole on one line each, nothing touching. */
function ticketProblems(li: HTMLElement, kindergarten: boolean): string[] {
  const out: string[] = [];
  const ticket = rect(one('.ni-place-tag', li));
  const friend = rect(one('svg[data-pebbling]', li));
  const speaker = rect(one('.ni-card__speaker button', li));
  if (!ticket || !friend || !speaker) return ['a card without its ticket, friend or speaker'];
  for (const svg of li.querySelectorAll('.ni-place-tag > svg')) {
    const r = rect(svg);
    if (!r || r.w < 30 - 0.5 || Math.abs(r.w - r.h) > 0.5)
      out.push(`a ticket's picture is ${r?.w.toFixed(1)} × ${r?.h.toFixed(1)} px`);
  }
  if (ticket.l - friend.r < 4)
    out.push(`the ticket is ${(ticket.l - friend.r).toFixed(1)} px from the friend`);
  if (speaker.l - ticket.r < 4)
    out.push(`the ticket is ${(speaker.l - ticket.r).toFixed(1)} px from the speaker`);
  const caps = all('.ni-card__place .ni-caption', li);
  if (caps.length !== (kindergarten ? 0 : 2)) out.push(`${caps.length} captions`);
  for (const cap of caps) {
    const c = letters(cap);
    const text = cap.textContent?.trim();
    if (c.h > 1.5 * Number.parseFloat(getComputedStyle(cap).fontSize)) out.push(`"${text}" wraps`);
    const card = rect(li) as Box;
    if (c.l < card.l - 0.5 || c.r > card.r + 0.5) out.push(`"${text}" leaves its card`);
    if (c.t - ticket.b < 4 - 0.5)
      out.push(`"${text}" is ${(c.t - ticket.b).toFixed(1)} px under the ticket`);
    for (const [name, b] of [
      ['friend', friend],
      ['speaker', speaker],
    ] as const) {
      const dx = Math.max(c.l - b.r, b.l - c.r);
      const dy = Math.max(c.t - b.b, b.t - c.b);
      if (Math.max(dx, dy) < 4 - 0.5)
        out.push(`"${text}" is ${Math.max(dx, dy).toFixed(1)} px from the ${name}`);
    }
  }
  return out;
}

/** The px over "more" that no card's press reaches, counted up to 13 (12 is the least, 06 §4). */
function airOverMore(more: HTMLElement): number {
  const m = rect(more) as Box;
  for (let up = 1; up <= 12; up += 1)
    for (let x = m.l; x <= m.r; x += 4)
      if (document.elementFromPoint(x, m.t - up)?.closest('[data-testid="requests"] button'))
        return up - 1;
  return 13;
}

/** How much the suggested bubble's pulse widens it at its largest (0.05 for scale(1.05)). */
function pulseGrowth(bubble: HTMLElement): number {
  const anim = bubble.getAnimations().find((a) => a instanceof CSSAnimation) as
    | CSSAnimation
    | undefined;
  if (!anim) return 0;
  const frames = (anim.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
  let most = 1;
  for (const f of frames) {
    const m = /scale\(([\d.]+)/.exec(String(f.transform ?? ''));
    if (m) most = Math.max(most, Number(m[1]));
  }
  return most - 1;
}

async function shoot(name: string) {
  if (!SHOTS) return;
  await page.screenshot({ path: `../../../../node_modules/.hubfit/${name}.png` });
  const { top, cards, bottom, side } = rows();
  const boxes = {
    top: top.map((b) => ({ name: label(b), box: rect(b), cap: caption(b) })),
    cards: cards.map((c) => ({
      li: layoutBox(c.li),
      bubble: c.bubble && layoutBox(c.bubble),
      friend: rect(c.friend),
      disc: rect(c.disc),
      speaker: rect(c.speaker),
    })),
    bottom: [...bottom, ...side].map((b) => ({ name: label(b), box: rect(b), cap: caption(b) })),
  };
  await commands.writeFile(`../../node_modules/.hubfit/${name}.json`, JSON.stringify(boxes));
}

describe('the fit check itself', () => {
  it('groups a wrapped row by flex line: an item moved by a relative offset keeps its line', () => {
    const row = document.createElement('div');
    row.style.cssText =
      'position:absolute;left:0;top:0;display:flex;flex-wrap:wrap-reverse;align-items:flex-end;gap:12px;width:200px';
    const items = [40, 60, 40, 40].map((h, i) => {
      const el = document.createElement('span');
      el.style.cssText = `flex:none;width:80px;height:${h}px`;
      // The second item drawn 30 px higher: by `offsetTop` alone it would be a line of its own.
      if (i === 1) el.style.cssText += ';position:relative;top:-30px';
      row.append(el);
      return el;
    });
    document.body.append(row);
    try {
      const byTop = new Set(items.map((el) => el.offsetTop));
      expect(byTop.size).toBeGreaterThan(2);
      // wrap-reverse: the first line is the lowest.
      expect(flexLines(row, items)).toEqual([items.slice(0, 2), items.slice(2)]);
    } finally {
      row.remove();
    }
  });
});

describe('requests that look alike are told apart (#363) at', () => {
  // The first and the third are really the same offer; the second is other work.
  const ITEMS = ['ADD.01.t3', 'ADD.05.t3', 'ADD.01.t3'];
  // The widest place names, and the one that wrapped at 960 × 600.
  const PLACES = ['ten-boat-dock', 'weigh-station'];
  /** The end of the name of a card that has a twin. */
  const TWIN = / Another card is the same\.$/;
  for (const [w, h] of VIEWPORTS)
    it(`${w}x${h}, both modes: by picture, caption and name, paged and heard without a start`, async () => {
      await page.viewport(w, h);
      const failing: string[] = [];
      try {
        for (const [grade, mode] of MODES)
          for (const place of PLACES) {
            const what = `${w}x${h} ${mode}, ${place}`;
            COUNTS.alike = ITEMS;
            COUNTS.place = place;
            await show(grade, SCENES[0] as Scene);
            const say = (m: string) => failing.push(`${what}: ${m}`);
            failing.push(...problems(what, grade === 'K'));
            const spoken = vi.spyOn((app as AppServices).audio, 'sayPhrases');
            const home = path();
            const seen = new Map<string, { name: string; picture: string }>();
            for (let turn = 0; turn < 3 && seen.size < 3; turn += 1) {
              const lis = all('[data-testid="requests"] > li');
              // Two alternatives at once on every tablet (one was all 960 × 600 had). 1000 × 700
              // is no tablet but the allowance's edge: there seven pictures take two rows.
              const tablet = w !== 1000;
              // All three where the design viewport and the 1180 × 820 tablet have captions.
              const least = grade !== 'K' && (h === 800 || h === 820) ? 3 : 2;
              if (turn === 0 && tablet && lis.length < least) say(`${lis.length} of 3 cards show`);
              for (const li of lis) {
                const pick = one('[data-request]', li) as HTMLElement;
                const id = pick.dataset.request ?? '';
                const name = pick.getAttribute('aria-label') ?? '';
                const picture =
                  one('.ni-place-tag [data-activity]', li)?.dataset.activity ?? 'no picture';
                // Heard where it is first shown, never started: its own work, place and twin.
                if (!seen.has(id)) {
                  spoken.mockClear();
                  await userEvent.click(one('.ni-replay', li) as HTMLElement);
                  await frames(4);
                  const said = spoken.mock.calls.flatMap(([parts]) =>
                    parts.flatMap((part) => ('id' in part ? [part.id] : [])),
                  );
                  for (const key of [`ui.activity.${picture}`, `game.building.${place}`])
                    if (!said.includes(key)) say(`${id} is heard without ${key}`);
                  if (said.includes('ui.activity.same-card') !== TWIN.test(name))
                    say(`${id} is named "${name}" but heard as ${said.join(', ')}`);
                  if (path() !== home || !li.isConnected) say(`hearing ${id} left the island`);
                }
                seen.set(id, { name, picture });
                failing.push(...ticketProblems(li, grade === 'K').map((m) => `${what}: ${m}`));
              }
              const more = one('[data-testid="requests-more"] button');
              if (!more) break;
              const air = airOverMore(more);
              if (air < 12) say(`a card takes presses ${air} px over "more"`);
              await userEvent.click(more, { timeout: 5_000 });
              await frames(6);
              if (!document.activeElement?.matches('[data-request]'))
                say('after "more" the focus is not on a card');
            }
            const [a, b, c] = ['alike-0', 'alike-1', 'alike-2'].map((id) => seen.get(id));
            if (!a || !b || !c) say(`only ${[...seen.keys()].join(', ')} can be reached`);
            else {
              if (a.picture === b.picture) say(`both pictures are ${a.picture}`);
              if (a.name === b.name) say(`both are named "${a.name}"`);
              if (!TWIN.test(a.name) || !TWIN.test(c.name) || a.name !== c.name)
                say(`the same offers are named "${a.name}" and "${c.name}"`);
              if (TWIN.test(b.name)) say(`other work is named "${b.name}"`);
            }
          }
      } finally {
        COUNTS.alike = null;
        root?.unmount();
        root = null;
      }
      expect(failing).toEqual([]);
    });
});

describe('two alternatives stand whole at once (#363) at', () => {
  // Rooms where the activity's caption cost a card its place: seven pictures take two rows, or a
  // weekly event's sign takes some of the column.
  const ROOMS: {
    w: number;
    h: number;
    count: number;
    festival: boolean;
    tower?: readonly number[];
    text?: number;
    /** A third request, of a Ten Turtle family, waiting behind "more": how many pictures it has. */
    turtles?: number;
  }[] = [
    { w: 1024, h: 720, count: 7, festival: false },
    { w: 1000, h: 700, count: 7, festival: false },
    { w: 1133, h: 744, count: 3, festival: true },
    // Eight and ten pictures take two rows at every width but the widest.
    { w: 960, h: 650, count: 8, festival: false },
    { w: 960, h: 650, count: 10, festival: false },
    { w: 1180, h: 790, count: 10, festival: true },
    // The second card the Puzzle Tower's: its lone piece is as tall as two rows of pictures.
    { w: 960, h: 645, count: 10, festival: false, tower: [1] },
    // Larger browser text, where a card's captions grow but what setting it closer saves does not.
    { w: 960, h: 665, count: 10, festival: false, text: 20 },
    // A taller card behind "more" sets the column tight. In a wide column eight pictures keep their
    // one row then (their cells only get smaller), so the first two cards still stand whole.
    { w: 1280, h: 624, count: 8, festival: false, turtles: 10 },
  ];
  for (const { w, h, count, festival, tower = [], text = 16, turtles } of ROOMS)
    it(`${w}x${h}, ${count} pictures${tower.length > 0 ? ' and a tower’s piece' : ''}${festival ? ' under an event’s sign' : ''}${text > 16 ? `, browser text ${text} px` : ''}${turtles ? `, a Ten Turtle family’s ${turtles} waiting` : ''}`, async () => {
      await page.viewport(w, h);
      const what = `${w}x${h}`;
      const failing: string[] = [];
      try {
        COUNTS.alike = ['ADD.01.t3', 'ADD.05.t3', ...(turtles ? ['ADD.08.t2'] : [])];
        COUNTS.place = 'road-crew';
        COUNTS.tower = tower;
        if (turtles) COUNTS.who = ['marlo', 'marlo', 'tenley'];
        browserText(text);
        // The road done in the larger text's room: the next stone's button would take its height.
        const roadDone = text > 16;
        const counts = [count, count, ...(turtles ? [turtles] : [])];
        await show('2', { ...(SCENES[0] as Scene), counts, festival, roadDone });
        const lis = all('[data-testid="requests"] > li');
        if (turtles && !lis.every((li) => li.hasAttribute('data-tight')))
          failing.push(`${what}: the column is not set tight, so this shows nothing`);
        if (lis.length !== 2) failing.push(`${what}: ${lis.length} of 2 cards show`);
        // The rest of the home is checked at the usual text only: at 20 px main's own corner captions
        // already reach 4.4 px past a 665 px tall screen.
        if (text === 16) failing.push(...problems(what, false));
        const list = rect(one('[data-testid="requests"]')) as Box;
        const last = rect(lis.at(-1) ?? null);
        if (last && last.b > list.b + 0.05)
          failing.push(`${what}: the last card ends ${(last.b - list.b).toFixed(2)} px low`);
        for (const li of lis)
          failing.push(...ticketProblems(li, false).map((m) => `${what}: ${m}`));
      } finally {
        browserText(null);
        COUNTS.alike = null;
        COUNTS.tower = [];
        COUNTS.who = ['marlo'];
        root?.unmount();
        root = null;
      }
      expect(failing).toEqual([]);
    });
});

/**
 * No card is taller, set as close as it goes, than it was before the activity's caption (#363). So
 * whatever cards ask together, the closest setting shows as many as before, and the column takes it
 * where a looser one shows fewer. Every kind of card: one row of pictures, two, and the Puzzle
 * Tower's lone piece, each asked by a friend up to ten and by Ten Turtle families of 40, 17 and 10.
 * With larger browser text too, where the captions grow and what closer setting saves does not.
 * `HEIGHT_BEFORE` is main's (7bad6cd2; 008f6be8 at the larger sizes), by this same test: the least
 * it stood at, with a place whose name takes one line.
 */
const TEXT_SIZES = [16, 20, 24, 32] as const;
const KINDS = ['three', 'seven', 'ten', 'tower'] as const;
const ASKERS = ['marlo', 'fenno', 'pom', 'tenley'] as const;
const HEIGHT_BEFORE: Record<string, readonly number[]> = {
  '960x600 three': [163.55, 247.55, 257.28, 303.47],
  '960x600 seven': [163.55, 247.55, 257.28, 303.47],
  '960x600 ten': [188.55, 272.55, 282.28, 328.47],
  '960x600 tower': [182.55, 266.55, 276.28, 322.47],
  '960x700 three': [163.55, 247.55, 257.28, 303.47],
  '960x700 seven': [197.55, 281.55, 291.28, 337.47],
  '960x700 ten': [197.55, 281.55, 291.28, 337.47],
  '960x700 tower': [183.55, 267.55, 277.28, 323.47],
  '1024x768 three': [163.55, 247.55, 257.28, 303.47],
  '1024x768 seven': [197.55, 281.55, 291.28, 337.47],
  '1024x768 ten': [197.55, 281.55, 291.28, 337.47],
  '1024x768 tower': [183.55, 267.55, 277.28, 323.47],
  '1280x800 three': [163.55, 247.55, 257.28, 303.47],
  '1280x800 seven': [163.55, 247.55, 257.28, 303.47],
  '1280x800 ten': [197.55, 281.55, 291.28, 337.47],
  '1280x800 tower': [183.55, 267.55, 277.28, 323.47],
  '960x600 three 20px': [168.44, 252.44, 262.18, 308.36],
  '960x600 seven 20px': [168.44, 252.44, 262.18, 308.36],
  '960x600 ten 20px': [193.44, 277.44, 287.18, 333.36],
  '960x600 tower 20px': [211.88, 295.88, 305.61, 351.8],
  '960x700 three 20px': [168.44, 252.44, 262.18, 308.36],
  '960x700 seven 20px': [202.44, 286.44, 296.18, 342.36],
  '960x700 ten 20px': [202.44, 286.44, 296.18, 342.36],
  '960x700 tower 20px': [212.88, 296.88, 306.61, 352.8],
  '1024x768 three 20px': [168.44, 252.44, 262.18, 308.36],
  '1024x768 seven 20px': [202.44, 286.44, 296.18, 342.36],
  '1024x768 ten 20px': [202.44, 286.44, 296.18, 342.36],
  '1024x768 tower 20px': [212.88, 296.88, 306.61, 352.8],
  '1280x800 three 20px': [168.44, 252.44, 262.18, 308.36],
  '1280x800 seven 20px': [168.44, 252.44, 262.18, 308.36],
  '1280x800 ten 20px': [202.44, 286.44, 296.18, 342.36],
  '1280x800 tower 20px': [212.88, 296.88, 306.61, 352.8],
  '960x600 three 24px': [202.63, 286.63, 296.36, 342.55],
  '960x600 seven 24px': [202.63, 286.63, 296.36, 342.55],
  '960x600 ten 24px': [227.63, 311.63, 321.36, 367.55],
  '960x600 tower 24px': [221.63, 305.63, 315.36, 361.55],
  '960x700 three 24px': [202.63, 286.63, 296.36, 342.55],
  '960x700 seven 24px': [236.63, 320.63, 330.36, 376.55],
  '960x700 ten 24px': [236.63, 320.63, 330.36, 376.55],
  '960x700 tower 24px': [222.63, 306.63, 316.36, 362.55],
  '1024x768 three 24px': [202.63, 286.63, 296.36, 342.55],
  '1024x768 seven 24px': [236.63, 320.63, 330.36, 376.55],
  '1024x768 ten 24px': [236.63, 320.63, 330.36, 376.55],
  '1024x768 tower 24px': [222.63, 306.63, 316.36, 362.55],
  '1280x800 three 24px': [202.63, 286.63, 296.36, 342.55],
  '1280x800 seven 24px': [202.63, 286.63, 296.36, 342.55],
  '1280x800 ten 24px': [236.63, 320.63, 330.36, 376.55],
  '1280x800 tower 24px': [222.63, 306.63, 316.36, 362.55],
  '960x600 three 32px': [222.19, 310.99, 315.93, 362.11],
  '960x600 seven 32px': [222.19, 310.99, 315.93, 362.11],
  '960x600 ten 32px': [247.19, 335.99, 340.93, 387.11],
  '960x600 tower 32px': [241.19, 329.99, 334.93, 381.11],
  '960x700 three 32px': [222.19, 310.99, 315.93, 362.11],
  '960x700 seven 32px': [256.19, 344.99, 349.93, 396.11],
  '960x700 ten 32px': [256.19, 344.99, 349.93, 396.11],
  '960x700 tower 32px': [242.19, 330.99, 335.93, 382.11],
  '1024x768 three 32px': [222.19, 310.99, 315.93, 362.11],
  '1024x768 seven 32px': [256.19, 344.99, 349.93, 396.11],
  '1024x768 ten 32px': [256.19, 344.99, 349.93, 396.11],
  '1024x768 tower 32px': [242.19, 330.99, 335.93, 382.11],
  '1280x800 three 32px': [222.19, 310.99, 315.93, 362.11],
  '1280x800 seven 32px': [222.19, 310.99, 315.93, 362.11],
  '1280x800 ten 32px': [256.19, 344.99, 349.93, 396.11],
  '1280x800 tower 32px': [242.19, 330.99, 335.93, 382.11],
};
describe('no card is taller at its closest than before (#363), at', () => {
  for (const [w, h] of [
    [960, 600],
    [960, 700],
    [1024, 768],
    [1280, 800],
  ] as const)
    it(`${w}x${h}`, async () => {
      await page.viewport(w, h);
      const heights: Record<string, number[]> = {};
      const at = (kind: string, px: number) => `${w}x${h} ${kind}${px > 16 ? ` ${px}px` : ''}`;
      try {
        COUNTS.alike = KINDS.flatMap(() => ASKERS.map(() => 'ADD.01.t3'));
        COUNTS.place = 'road-crew';
        COUNTS.who = ASKERS;
        COUNTS.tower = ASKERS.map((_, i) => 3 * ASKERS.length + i);
        await show('2', {
          ...(SCENES[0] as Scene),
          counts: [3, 7, 10].flatMap((n) => ASKERS.map(() => n)),
        });
        for (const px of TEXT_SIZES) {
          browserText(px);
          await frames(3);
          for (const [k, kind] of KINDS.entries())
            heights[at(kind, px)] = ASKERS.map((_, i) =>
              Math.min(
                ...all(`[data-ghost="alike-${k * ASKERS.length + i}"]`).map((c) =>
                  Number.parseFloat(getComputedStyle(c).height),
                ),
              ),
            );
        }
      } finally {
        browserText(null);
        COUNTS.alike = null;
        COUNTS.who = ['marlo'];
        COUNTS.tower = [];
        root?.unmount();
        root = null;
      }
      if (import.meta.env.VITE_HUBFIT_COUNTS === '1') {
        await commands.writeFile(
          `../../node_modules/.hubfit/heights-${w}x${h}.json`,
          JSON.stringify(heights),
        );
        return;
      }
      const failing = TEXT_SIZES.flatMap((px) => KINDS.map((kind) => at(kind, px))).flatMap((key) =>
        ASKERS.flatMap((who, i) => {
          const now = heights[key]?.[i] as number;
          const before = HEIGHT_BEFORE[key]?.[i] as number;
          return now <= before + 0.01 ? [] : [`${key}, ${who}: ${now} px, ${before} before`];
        }),
      );
      expect(failing).toEqual([]);
    });
});

/**
 * As many whole cards as before the activity's caption, at every size (#363): the heights from 600
 * to 900 px in landscape, with cards of three, seven and ten pictures (two rows), of Ten Turtle
 * families, and of ten pictures beside the Puzzle Tower's, with and without an event's sign. A card is whole when its own box ends in the column:
 * on a short screen under the sign, a family's card alone can be too tall. (The list's scroll
 * height would not tell: it also counts a caption's unseen letter box, about 4 px under a card.)
 * `BEFORE` is what the column showed without the caption (main at 7bad6cd2), measured by this same
 * sweep in steps of 4 px: each `height:cards` from which the count was another, at 960 px wide, at
 * 1024 (1133 and 1180 were the same) and at 1280. Kindergarten has no captions and showed the same
 * before and after: larger steps, as at the widths between.
 * Evidence only: `VITE_HUBFIT_COUNTS=1` saves the counts under node_modules.
 */
const SWEEP_WIDTHS = [960, 1024, 1133, 1180, 1280];
const SWEEP_CARDS: Record<
  string,
  { who: readonly string[]; count: number; tower?: readonly number[] }
> = {
  three: { who: ['marlo'], count: 3 },
  seven: { who: ['marlo'], count: 7 },
  ten: { who: ['marlo'], count: 10 },
  turtles: { who: ['fenno', 'horo', 'tenley'], count: 7 },
  'ten turtles': { who: ['fenno', 'horo', 'tenley'], count: 10 },
  'ten and a tower': { who: ['marlo'], count: 10, tower: [1] },
};
const BEFORE: Record<string, readonly [at960: string, at1024: string, at1280: string]> = {
  'text three': ['600:2 800:3', '600:1 624:2 800:3', '600:1 624:2 800:3'],
  'text three sign': ['600:1 692:2 700:1 720:2 896:3', '600:1 720:2 896:3', '600:1 720:2 896:3'],
  'text seven': ['600:2', '600:1 624:2', '600:1 624:2 800:3'],
  'text seven sign': ['600:1 692:2 700:1 788:2', '600:1 788:2', '600:1 720:2 896:3'],
  'text ten': ['600:1 648:2', '600:1 676:2', '600:1 676:2'],
  'text ten sign': ['600:1 788:2', '600:1 788:2', '600:1 788:2'],
  'text turtles': ['600:1 680:2 700:1 776:2', '600:1 776:2', '600:1 708:2'],
  'text turtles sign': ['600:1 872:2', '600:0 628:1 872:2', '600:0 628:1 804:2'],
  'text ten turtles': ['600:1 776:2', '600:1 776:2', '600:1 776:2'],
  'text ten turtles sign': ['600:0 624:1 872:2', '600:0 652:1 872:2', '600:0 652:1 872:2'],
  'text ten and a tower': ['600:1 640:2 888:3', '600:1 668:2 888:3', '600:1 668:2 888:3'],
  'text ten and a tower sign': ['600:1 776:2', '600:1 776:2', '600:1 776:2'],
  'text ten 20px': ['600:1 752:2', '600:1 752:2', '600:1 752:2'],
  'text ten 20px sign': ['600:1 848:2', '600:0 624:1 848:2', '600:0 624:1 848:2'],
  'text ten and a tower 20px': ['600:1 764:2', '600:1 764:2', '600:1 764:2'],
  'text ten and a tower 20px sign': ['600:1 860:2', '600:0 624:1 860:2', '600:0 624:1 860:2'],
  'text ten 24px': ['600:1 880:2', '600:1 852:2', '600:1 852:2'],
  'text ten 24px sign': ['600:0 680:1 700:0 728:1', '600:0 688:1', '600:0 688:1'],
  'text ten and a tower 24px': ['600:1 868:2', '600:1 836:2', '600:1 836:2'],
  'text ten and a tower 24px sign': ['600:0 680:1 700:0 728:1', '600:0 688:1', '600:0 688:1'],
  'kindergarten three': ['600:2 796:3', '600:2 796:3', '600:2 796:3'],
  'kindergarten three sign': ['600:1 708:2 900:3', '600:1 708:2 900:3', '600:1 708:2 900:3'],
  'kindergarten seven': ['600:2 852:3', '600:2 852:3', '600:2 796:3'],
  'kindergarten seven sign': ['600:1 744:2', '600:1 744:2', '600:1 708:2 900:3'],
  'kindergarten ten': ['600:1 604:2 852:3', '600:1 604:2 852:3', '600:1 604:2 852:3'],
  'kindergarten ten sign': ['600:1 744:2', '600:1 744:2', '600:1 744:2'],
  'kindergarten turtles': [
    '600:1 692:2 700:1 740:2',
    '600:1 692:2 700:1 740:2',
    '600:1 692:2 700:1 704:2',
  ],
  'kindergarten turtles sign': ['600:0 608:1 844:2', '600:0 608:1 844:2', '600:0 608:1 808:2'],
  'kindergarten ten turtles': ['600:1 740:2', '600:1 740:2', '600:1 740:2'],
  'kindergarten ten turtles sign': ['600:0 612:1 844:2', '600:0 612:1 844:2', '600:0 612:1 844:2'],
};
const cardsBefore = (key: string, w: number, h: number) =>
  (BEFORE[key]?.[w < 1024 ? 0 : w < 1280 ? 1 : 2] ?? '')
    .split(' ')
    .map((step) => step.split(':').map(Number))
    .findLast(([from]) => h >= (from as number))?.[1] as number;
/** One sweep, by itself a test: `text` is the browser's text size. */
function sweepCards(
  grade: (typeof MODES)[number][0],
  mode: string,
  cards: string,
  { who, count, tower = [] }: (typeof SWEEP_CARDS)[string],
  text = 16,
) {
  const COUNT = import.meta.env.VITE_HUBFIT_COUNTS === '1';
  const named = `${mode} ${cards}${text > 16 ? ` ${text}px` : ''}`;
  it(named.replace(' ', ', '), async () => {
    const failing: string[] = [];
    const seen: Record<string, Record<number, [height: number, cards: number][]>> = {};
    try {
      browserText(text);
      for (const festival of [false, true]) {
        const key = `${named}${festival ? ' sign' : ''}`;
        COUNTS.alike = ['ADD.01.t3', 'ADD.05.t3', 'ADD.08.t2'];
        COUNTS.place = 'road-crew';
        COUNTS.who = who;
        COUNTS.tower = tower;
        await page.viewport(1024, 700);
        await show(grade, {
          ...(SCENES[0] as Scene),
          counts: [count, count, count],
          festival,
        });
        for (const w of SWEEP_WIDTHS) {
          const steps: [height: number, cards: number][] = [];
          const fine = COUNT || (grade !== 'K' && (w === 1024 || w === 1280));
          for (let h = 600; h <= 900; h += fine ? 4 : 20) {
            await page.viewport(w, h);
            await frames(3);
            const list = one('[data-testid="requests"]') as HTMLElement;
            const past =
              (list.lastElementChild as HTMLElement).getBoundingClientRect().bottom -
              list.getBoundingClientRect().bottom;
            const n = list.children.length - (past > 0.05 ? 1 : 0);
            if (n !== steps.at(-1)?.[1]) steps.push([h, n]);
            if (COUNT) continue;
            const before = cardsBefore(key, w, h);
            if (!(n >= before))
              failing.push(`${key} ${w}x${h}: ${n} whole cards, ${before} before`);
            if (past > 0.05 && n > 0)
              failing.push(`${key} ${w}x${h}: the last card ends ${past.toFixed(2)} px low`);
          }
          seen[key] = { ...seen[key], [w]: steps };
        }
      }
    } finally {
      browserText(null);
      COUNTS.alike = null;
      COUNTS.tower = [];
      COUNTS.who = ['marlo'];
      root?.unmount();
      root = null;
    }
    if (COUNT)
      await commands.writeFile(
        `../../node_modules/.hubfit/counts-${named.replace(' ', '-')}.json`,
        JSON.stringify(seen),
      );
    else expect(failing).toEqual([]);
  });
}
describe('no height shows fewer whole cards than before (#363):', () => {
  for (const [grade, mode] of MODES)
    for (const [cards, column] of Object.entries(SWEEP_CARDS)) {
      // Without captions nothing about a card changed: the mixed column is for text mode.
      if (grade === 'K' && column.tower) continue;
      sweepCards(grade, mode, cards, column);
    }
});
// The tallest cards again with the browser's text enlarged.
describe('larger browser text shows no fewer whole cards than before (#363):', () => {
  for (const text of [20, 24])
    for (const cards of ['ten', 'ten and a tower'])
      sweepCards('2', 'text', cards, SWEEP_CARDS[cards] as (typeof SWEEP_CARDS)[string], text);
});

/**
 * Every place's and every activity's name, on the kinds of card that show it, set as close as the
 * column may set it, in both orientations and with the browser's text up to twice its size (#363):
 * the letters stay in their card, off the friend, the family's number, the tag and the speaker,
 * and take one line at the usual size. The caption's own box, wider than its letters, stays in the
 * card too and takes no press. The parent lock grows with the text (the column keeps 64 px for it)
 * and can lie over a name's end; the lock, "more", the speakers and the cards still take a press on
 * their middle, on the fullest screens too, and halfway out to each side up to 24 px text. (At 32 px
 * the lock is 128 px wide and covers the end of "more" on small screens, as it did before, and at
 * 960x600 the lower part of the speaker of a Ten Turtle family's card, more of which it covered.)
 */
describe('every caption stays in its card at every text size (#363), at', () => {
  const WHO = ['marlo', 'tenley'];
  const ROOMS = [
    [960, 600],
    [1024, 768],
    [1280, 800],
    [800, 1280],
    [768, 1024],
  ] as const;
  for (const [w, h] of ROOMS)
    it(`${w}x${h}, under an event’s sign: every button can be pressed`, async () => {
      const failing: string[] = [];
      try {
        await page.viewport(w, h);
        for (const who of WHO) {
          COUNTS.alike = ['ADD.05.t2', 'DAT.02.t1', 'ADD.01.t3'];
          COUNTS.places = ['weigh-station', 'clock-tower', 'garden-terraces'];
          COUNTS.who = [who];
          await show('2', { ...(SCENES[1] as Scene), counts: [10, 10, 10], festival: true });
          for (const text of TEXT_SIZES) {
            browserText(text);
            await frames(4);
            const lis = all('[data-testid="requests"] > li');
            // Each button and what is pressed on it: a card by its bubble.
            const presses: [name: string, button: Element | null, on: Element | null][] = [
              ['the lock', one('[data-testid="home-gate"] button'), null],
              ['"more"', one('[data-testid="requests-more"] button'), null],
              ...lis.flatMap((li, i): [string, Element | null, Element | null][] => [
                [`speaker ${i + 1}`, one('.ni-card__speaker button', li), null],
                [`card ${i + 1}`, one('[data-request]', li), one('.ni-bubble', li)],
              ]),
            ];
            for (const [name, button, on] of presses) {
              const b = rect(on ?? button);
              if (!button || !b) {
                if (name !== '"more"' || lis.length < 3)
                  failing.push(`${who}, ${text} px: no ${name}`);
                continue;
              }
              const halfway: [number, number][] = [
                [b.cx - b.w / 4, b.cy],
                [b.cx + b.w / 4, b.cy],
                [b.cx, b.cy - b.h / 4],
                [b.cx, b.cy + b.h / 4],
              ];
              for (const [x, y] of [[b.cx, b.cy] as const, ...(text < 32 ? halfway : [])]) {
                const hit = document.elementFromPoint(x, y)?.closest('button');
                if (hit !== button)
                  failing.push(
                    `${who}, ${text} px: ${name} pressed at ${px(x)}, ${px(y)} is ${hit ? label(hit) : 'nothing'}`,
                  );
              }
            }
          }
          browserText(null);
        }
      } finally {
        browserText(null);
        COUNTS.alike = null;
        COUNTS.places = null;
        COUNTS.who = ['marlo'];
        root?.unmount();
        root = null;
      }
      expect(failing).toEqual([]);
    });
  for (const [w, h] of ROOMS)
    it(`${w}x${h}`, async () => {
      const failing: string[] = [];
      try {
        await page.viewport(w, h);
        await show('2', SCENES[0] as Scene);
        const { gameData, graph } = (app as AppServices).content.store;
        const template = new Map<string, string>();
        for (const [id, t] of Object.entries(graph.templates)) template.set(t.format, id);
        const items = [...template.values()];
        const places = gameData.buildings.flatMap((b) => (b.workshopId ? [b.workshopId] : []));
        const longest = 'weigh-station';
        // Every place asked for by a friend up to ten and by a family, then every activity.
        const cards = [
          ...WHO.flatMap((who) => places.map((place, i) => ({ who, place, item: items[i] }))),
          ...items.map((item) => ({ who: 'marlo', place: longest, item })),
        ];
        COUNTS.alike = cards.map((c) => c.item as string);
        COUNTS.places = cards.map((c) => c.place);
        COUNTS.who = cards.map((c) => c.who);
        // Three pictures and ten in turn: a column with a card of ten may set its cards tight.
        await show('2', { ...(SCENES[0] as Scene), counts: cards.map((_, i) => (i % 2 ? 10 : 3)) });
        const named = new Set<string>();
        for (const text of TEXT_SIZES) {
          browserText(text);
          await frames(3);
          for (const card of all('[data-ghost]')) {
            const box = rect(card) as Box;
            const caps = all('.ni-card__place .ni-caption', card);
            if (caps.length !== 2) failing.push(`${caps.length} captions`);
            for (const cap of caps) {
              const c = letters(cap);
              const name = cap.textContent?.trim() ?? '';
              named.add(name);
              const say = (m: string) =>
                failing.push(`${text} px, ${card.dataset.setting ?? 'roomy'}: "${name}" ${m}`);
              if (c.l < box.l - 0.5 || c.r > box.r + 0.5) say('leaves its card');
              const own = rect(cap) as Box;
              if (own.l < box.l - 0.5 || own.r > box.r + 0.5) say('has a box wider than its card');
              if (getComputedStyle(cap).pointerEvents !== 'none') say('takes presses');
              if (text === 16 && c.h > 1.5 * 17) say('wraps');
              for (const part of [
                'svg[data-pebbling]',
                '[data-family-tag]',
                '.ni-place-tag',
                '.ni-card__speaker button',
              ]) {
                const p = rect(one(part, card));
                if (!p) continue;
                const across = Math.min(c.r, p.r) - Math.max(c.l, p.l);
                const down = Math.min(c.b, p.b) - Math.max(c.t, p.t);
                if (Math.min(across, down) > 0.5)
                  say(`lies ${px(across)} × ${px(down)} on ${part}`);
              }
            }
          }
        }
        if (named.size !== places.length + items.length)
          failing.push(`${named.size} names of ${places.length} places and ${items.length} items`);
      } finally {
        browserText(null);
        COUNTS.alike = null;
        COUNTS.places = null;
        COUNTS.who = ['marlo'];
        root?.unmount();
        root = null;
      }
      expect(failing).toEqual([]);
    });
});

describe('the island home lines up at', () => {
  for (const [w, h] of VIEWPORTS)
    it(`${w}x${h}: every row on one centre line, both modes`, async () => {
      await page.viewport(w, h);
      const failing: string[] = [];
      for (const [grade, mode] of MODES)
        for (const scene of SCENES) {
          const what = `${w}x${h} ${mode}, ${scene.name}`;
          await show(grade, scene);
          if (scene.counts) {
            const shown = all('[data-testid="requests"] > li .ni-bubble').map(
              (b) => b.querySelectorAll('[data-picture]').length,
            );
            if (!scene.counts.every((n) => shown.includes(n)))
              failing.push(`${what}: the cards show ${shown.join(', ')} pictures`);
          }
          failing.push(...problems(what, grade === 'K'));
          await shoot(
            `${w}-${mode}-${scene.family}${scene.roadDone ? '-done' : ''}${scene.named ? '' : '-unnamed'}${scene.counts ? `-counts-${scene.counts.join('-')}` : ''}${scene.noJar ? '-nojar' : ''}${scene.many ? '-many' : ''}`,
          );
          // The others, a press on "more" away.
          const more = one('[data-testid="requests-more"] button');
          const shownIds = () =>
            all('[data-testid="requests"] button[data-request]')
              .map((b) => b.dataset.request)
              .join(' ');
          if (scene.many && !(more && rect(more)))
            failing.push(`${what}: more requests than fit and no "more" in view`);
          if (more) {
            const before = shownIds();
            // A press as a finger makes it: the button must be the one hit at its place.
            await userEvent
              .click(more, { timeout: 5_000 })
              .catch(() => failing.push(`${what}: "more" cannot be pressed`));
            await frames(6);
            if (shownIds() === before) failing.push(`${what}: "more" shows the same cards`);
            failing.push(...problems(`${what}, after "more"`, grade === 'K'));
          }
        }
      root?.unmount();
      root = null;
      expect(failing).toEqual([]);
    });

  it("1180x820 as a home-screen web app: the status bar's and the home indicator's insets", async () => {
    await page.viewport(1180, 820);
    // Chromium's DevTools session: the typings expose only events, the provider forwards `send`.
    const session = cdp() as unknown as {
      send(method: string, params: Record<string, unknown>): Promise<unknown>;
    };
    const failing: string[] = [];
    try {
      // Even, then one side's inset alone (each way): the column keeps the wider margin, and
      // "more" its 12 px from the gate (#236: a notched tablet in landscape has the left alone).
      for (const [left, right] of [
        [0, 0],
        [44, 0],
        [0, 44],
      ] as const) {
        await session.send('Emulation.setSafeAreaInsetsOverride', {
          insets: { top: 24, bottom: 20, left, right },
        });
        const applied = insets();
        expect([applied.top, applied.left, applied.right]).toEqual([24, left, right]);
        for (const [grade, mode] of MODES) {
          await show(grade, SCENES[0] as Scene);
          failing.push(...problems(`1180x820 safe area ${left}/${right} ${mode}`, grade === 'K'));
          await shoot(`1180-${mode}-safe-${left}-${right}`);
        }
      }
    } finally {
      await session.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
      root?.unmount();
      root = null;
    }
    expect(failing).toEqual([]);
  });
});

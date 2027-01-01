import type { ItemFormat } from '@number-island/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ActivityPicture } from '../art/activities/ActivityPicture';
import type { PebblingSpec } from '../art/characters/pebbling';
import { inkBox } from '../art/core/inkBox';
import { MATERIAL_IDS } from '../art/materials';
import { expectTargetSize } from '../test-support/storyHelpers';
import type { AgeMode } from '../tokens/tokens';
import { LONE_PIECE_CLEAR, type RequestCardInfo, RequestColumn } from './RequestColumn';

/**
 * The island's request column (05 §2, 06 §4) in the room it has beside the map: at 960 × 600 the
 * column is 296 px wide and its cards have 452 px (K 468) under the Storehouse and Build; at
 * 1280 × 800, 333 px and 652 px. As many whole cards as fit, the recommended one first; the others
 * wait behind a button that says how many. Pictures are counted: ≥ 22 px, 12 px apart.
 */

const crab: PebblingSpec = { species: 'crab', palette: 'coral', number: 2 };
const seahorse: PebblingSpec = { species: 'seahorse', palette: 'sea', number: 5 };
const starfish: PebblingSpec = { species: 'starfish', palette: 'sand', number: 4 };
const turtles: PebblingSpec = { species: 'turtle', palette: 'leaf', number: 60, family: 'tens' };

const request = (id: string, resident: PebblingSpec, pictures: string[]): RequestCardInfo => ({
  id,
  label: `${id} Can you help me make some things?`,
  resident,
  pictures,
});
const seven = (art: string) => Array.from({ length: 7 }, () => `material/${art}`);
const MOST = [
  request('Kip', crab, seven('brick')),
  request('Nell', seahorse, seven('stone')),
  request('Bo', starfish, seven('produce')),
];

// The column's room under its top row. Kindergarten at 960 gives the cards what the island home
// gives them at 960 × 600 (368 px, `hubFit.browser.test.tsx`): the island stands "more" in one
// 88 px band (#36), and this bare column keeps 8 px more under it, so 468 + 8.
const AREA = {
  '960': { g: { w: 296, h: 452 }, k: { w: 296, h: 476 } },
  '1280': { g: { w: 333, h: 652 }, k: { w: 333, h: 652 } },
} as const;

function InColumn({
  requests,
  at,
  mode,
  onPick = () => {},
  onHear = () => {},
}: {
  requests: RequestCardInfo[] | null;
  at: '960' | '1280';
  mode: 'g' | 'k';
  onPick?: (id: string) => void;
  onHear?: (id: string) => void;
}) {
  const box = AREA[at][mode];
  const h = at === '960' ? 600 : 800;
  return (
    <div className="bg-sea-light p-4">
      <div
        className="flex flex-col"
        style={{ width: box.w, height: box.h }}
        data-testid="column-area"
      >
        <RequestColumn requests={requests} onPick={onPick} onHear={onHear} screenHeight={h} />
      </div>
    </div>
  );
}

/** What a picture cell draws, in screen px: its art's content box (not the cell, not the svg). */
function drawnBox(cell: Element) {
  const svg = cell.querySelector('svg') as SVGSVGElement;
  const b = svg.getBBox();
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const k = r.width / (vb.width || r.width);
  const left = r.left + (b.x - vb.x) * k;
  const top = r.top + (b.y - vb.y) * k;
  return {
    left,
    top,
    right: left + b.width * k,
    bottom: top + b.height * k,
    long: Math.max(b.width, b.height) * k,
    row: cell.getBoundingClientRect().top,
  };
}

/** Whole cards inside the column, targets ≥ the mode's minimum, pictures drawn ≥ 22 px and ≥ 8 px apart. */
async function expectColumnFits(canvasElement: HTMLElement, mode: AgeMode) {
  const area = canvasElement.querySelector('[data-testid="column-area"]') as HTMLElement;
  const a = area.getBoundingClientRect();
  const list = canvasElement.querySelector('[data-testid="requests"]') as HTMLElement;
  await expect(list.scrollHeight, 'the cards never scroll').toBeLessThanOrEqual(
    list.clientHeight + 1,
  );
  for (const el of canvasElement.querySelectorAll(
    '[data-request], [data-testid="requests"] .ni-replay, [data-testid="requests-more"] button',
  )) {
    const r = el.getBoundingClientRect();
    await expect(r.bottom, 'inside the column').toBeLessThanOrEqual(a.bottom + 0.5);
    await expect(r.right, 'inside the column').toBeLessThanOrEqual(a.right + 0.5);
    if (!el.matches('[data-request]')) await expectTargetSize(el, mode);
  }
  for (const card of canvasElement.querySelectorAll('[data-request]')) {
    const pics = Array.from(card.querySelectorAll('[data-picture]')).map(drawnBox);
    for (const p of pics)
      await expect(Math.round(p.long), 'drawn picture').toBeGreaterThanOrEqual(22);
    for (let i = 1; i < pics.length; i += 1) {
      const prev = pics[i - 1] as ReturnType<typeof drawnBox>;
      const p = pics[i] as ReturnType<typeof drawnBox>;
      if (Math.abs(p.row - prev.row) < 1)
        await expect(Math.round(p.left - prev.right), 'drawn gap').toBeGreaterThanOrEqual(8);
    }
  }
}

const meta = {
  title: 'Patterns/Request column',
  parameters: { ui: { stage: 'flush', textLabels: true } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The most requests at 960 × 600 (grade 1+): two whole cards and "1 more"; pressing it shows the
 * one that waited, first, and the button then counts the others.
 */
export const MostAt960: Story = {
  render: () => <InColumn requests={MOST} at="960" mode="g" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('listitem')).toHaveLength(2);
    const more = c.getByRole('button', { name: '1 more' });
    await expectColumnFits(canvasElement, 'g1-up');
    await expect(canvasElement.querySelector('[data-recommended]')).not.toBeNull();
    await userEvent.click(more);
    // The card it revealed takes the focus (read out); Tab goes on to its speaker.
    const first = c.getAllByRole('listitem')[0]?.querySelector('[data-request]');
    await expect(first?.getAttribute('data-request')).toBe('Bo');
    await expect(first).toHaveFocus();
    await userEvent.tab();
    await expect(document.activeElement?.closest('li')).toBe(first?.closest('li'));
  },
};

/**
 * The most requests at 960 × 600 in kindergarten (88 px speakers), each making three or four
 * things as kindergarten requests do: two cards and "1 more".
 */
const MOST_K = [
  request('Kip', crab, ['material/brick', 'material/brick', 'material/brick']),
  request('Nell', seahorse, [
    'material/stone',
    'material/stone',
    'material/stone',
    'material/stone',
  ]),
  request('Bo', starfish, ['material/produce', 'material/produce', 'material/produce']),
];
export const MostAt960K: Story = {
  globals: { ageMode: 'k' },
  // As the app has it: kindergarten draws no captions (UiProvider's default; the app sets none),
  // so "more" takes no caption's room under it.
  parameters: { ui: { textLabels: false } },
  // The story's frame is taller than 600 px, so primitives.css's short-screen rule (under 700 px
  // tall the card's speaker and band are 84 px) is set here as the 960 × 600 tablet gets it.
  render: () => (
    <div data-short-screen>
      <style>{'[data-short-screen] .ni-card[data-beside] { --target-icon: 84px; }'}</style>
      <InColumn requests={MOST_K} at="960" mode="k" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('listitem')).toHaveLength(2);
    await expect(c.getByRole('button', { name: '1 more' })).toBeVisible();
    const speaker = canvasElement.querySelector('[data-testid="requests"] .ni-replay');
    await expect(speaker?.getBoundingClientRect().width).toBe(84);
    await expectColumnFits(canvasElement, 'k');
  },
};

/** At 1280 × 800 the three cards fit whole: no "more" button. */
export const MostAt1280: Story = {
  render: () => <InColumn requests={MOST} at="1280" mode="g" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('listitem')).toHaveLength(3);
    await expect(c.queryByRole('button', { name: /more$/ })).toBeNull();
    await expectColumnFits(canvasElement, 'g1-up');
    // On the large tablet the pictures are 32 px and the friend 96 px wide.
    const list = canvasElement.querySelector('[data-testid="requests"]') as HTMLElement;
    for (const p of list.querySelectorAll('[data-picture]'))
      await expect(Math.round(p.getBoundingClientRect().width)).toBeGreaterThanOrEqual(32);
    for (const f of list.querySelectorAll('svg[data-pebbling]'))
      await expect(Math.round(f.getBoundingClientRect().width)).toBeGreaterThanOrEqual(96);
  },
};

/** One request: one card, no "more" button. */
export const OneRequest: Story = {
  render: () => <InColumn requests={MOST.slice(0, 1)} at="960" mode="g" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getAllByRole('listitem')).toHaveLength(1);
    await expect(c.queryByRole('button', { name: /more$/ })).toBeNull();
    await expectColumnFits(canvasElement, 'g1-up');
  },
};

/** No one asking: the column says so in a line, not an empty hole. */
export const NoRequests: Story = {
  render: () => <InColumn requests={null} at="960" mode="g" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('No one is asking right now.')).toBeVisible();
    await expect(c.queryByRole('listitem')).toBeNull();
  },
};

/**
 * A Ten Turtle family asking (60): every turtle ≥ 22 px, and the family's number on a plain tag
 * (ink on paper, 32 px), part of its name. Keyboard: the card, its speaker, then the next card.
 */
export const FamilyAsking: Story = {
  render: () => (
    <InColumn
      requests={[
        {
          ...request('Sixty', turtles, seven('plank')),
          label: 'Sixty 60 Can you help me make some things?',
        },
        MOST[1] as RequestCardInfo,
      ]}
      at="960"
      mode="g"
    />
  ),
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector('[data-request="Sixty"]') as HTMLElement;
    const tag = card.querySelector('[data-family-tag]') as HTMLElement;
    await expect(tag.textContent).toBe('60');
    await expect(Number.parseFloat(getComputedStyle(tag).fontSize)).toBeGreaterThanOrEqual(32);
    for (const t of card.querySelectorAll('[data-critter]'))
      await expect(Math.round(t.getBoundingClientRect().width)).toBeGreaterThanOrEqual(22);
    await expectColumnFits(canvasElement, 'g1-up');
    await userEvent.tab();
    await expect(card).toHaveFocus();
    await userEvent.tab();
    await expect(document.activeElement?.closest('li')).toBe(card.closest('li'));
    await userEvent.tab();
    await expect(document.activeElement?.getAttribute('data-request')).toBe('Nell');
  },
};

/**
 * What a part draws. A caption's own box is wider than its letters and lies beside the friend
 * (#363, it takes no press): its letters across and its lines down.
 */
function drawn(el: Element): { left: number; right: number; top: number; bottom: number } {
  const box = el.getBoundingClientRect();
  if (!el.matches('.ni-card__place > .ni-caption')) return box;
  const range = document.createRange();
  range.selectNodeContents(el);
  const lines = [...range.getClientRects()].filter((r) => r.width > 0);
  if (lines.length === 0) return box;
  return {
    left: Math.min(...lines.map((r) => r.left)),
    right: Math.max(...lines.map((r) => r.right)),
    top: box.top,
    bottom: box.bottom,
  };
}

/** A card's parts that must each have their own room (#34): none may lie on another. */
async function expectPartsApart(canvasElement: HTMLElement, discs = 0) {
  const cards = canvasElement.querySelectorAll('[data-testid="requests"] > li');
  await expect(cards.length).toBeGreaterThan(0);
  for (const li of cards) {
    const parts = [
      ['friend', li.querySelector('[data-request] svg[data-pebbling]')],
      ['badge', li.querySelector('[data-family-tag]')],
      ['tag', li.querySelector('.ni-place-tag')],
      ['activity caption', li.querySelector('[data-activity-caption]')],
      ['caption', li.querySelector('[data-place-caption]')],
      ['speaker', li.querySelector('.ni-replay')],
    ].filter((p): p is [string, Element] => p[1] !== null);
    const boxes = parts.map(([name, el]) => [name, drawn(el)] as const);
    for (let i = 0; i < boxes.length; i += 1)
      for (let j = i + 1; j < boxes.length; j += 1) {
        const [an, a] = boxes[i] as (typeof boxes)[number];
        const [bn, b] = boxes[j] as (typeof boxes)[number];
        const apart =
          a.right <= b.left + 0.5 ||
          b.right <= a.left + 0.5 ||
          a.bottom <= b.top + 0.5 ||
          b.bottom <= a.top + 0.5;
        await expect(apart, `${an} and ${bn} overlap`).toBe(true);
      }
    // The caption is whole: not cut (its text fits its box).
    const caption = li.querySelector('[data-place-caption]') as HTMLElement | null;
    if (caption) await expect(caption.scrollWidth).toBeLessThanOrEqual(caption.clientWidth + 1);
  }
  await expectCentred(cards, discs);
}

/**
 * The row under each bubble on one centre line (#36): the speaker is centred on the friend's band
 * (a Ten Turtle family's too), the disc on it when they share a line; and every card's disc
 * stands at the same x, whether it shares the friend's line or has one of its own.
 */
async function expectCentred(cards: NodeListOf<Element>, least: number) {
  const mid = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const discs: number[] = [];
  const lines = { own: 0 };
  for (const li of cards) {
    const band = (
      li.querySelector('[data-card-row] > .ni-card__band') as Element
    ).getBoundingClientRect();
    const speaker = mid((li.querySelector('.ni-replay') as Element).getBoundingClientRect());
    await expect(
      Math.abs(speaker.y - mid(band).y),
      'speaker on the friend’s line',
    ).toBeLessThanOrEqual(1);
    const tag = li.querySelector('.ni-place-tag');
    if (!tag) continue;
    const disc = tag.getBoundingClientRect();
    if (disc.top < band.bottom)
      await expect(
        Math.abs(mid(disc).y - mid(band).y),
        'disc on the friend’s line',
      ).toBeLessThanOrEqual(1);
    else lines.own += 1;
    discs.push(mid(disc).x);
  }
  // Where asked, the comparison really spans cards: a disc with a line of its own (a Ten Turtle
  // family's card) and one sharing the friend's line.
  if (least > 0) {
    await expect(discs.length, 'discs compared').toBeGreaterThanOrEqual(least);
    await expect(lines.own, 'a disc on a line of its own').toBeGreaterThan(0);
    await expect(lines.own, 'a disc on the friend’s line').toBeLessThan(discs.length);
  }
  if (discs.length > 1)
    await expect(Math.max(...discs) - Math.min(...discs), 'discs at one x').toBeLessThanOrEqual(1);
}

/** The places' names, as game.yaml has them (the caption shows the same words). */
const PLACE_NAMES: Record<string, string> = {
  'weigh-station': 'Weigh Station and Lookout',
  'practice-pier': 'Practice Pier',
  'garden-terraces': 'Garden Terraces',
  'road-crew': 'Road Crew',
};

/** A card played at `id`: its name ends with the place's (the app's names do: requestPlace). */
const placed = (r: RequestCardInfo, id: string): RequestCardInfo => ({
  ...r,
  label: `${r.label} ${PLACE_NAMES[id] ?? id}`,
  place: { art: `building/${id}`, stage: 3, name: `game.building.${id}` },
});

/**
 * Every card shows where it is played (#34): a Ten Turtle family and its number take the row, so
 * the place (the longest name, the Weigh Station and Lookout) goes under it; the speaker keeps its
 * corner. Grade 1+ captions the place; nothing lies on anything else.
 */
export const PlacesNeverOverlap: Story = {
  render: () => (
    <InColumn
      requests={[
        placed(
          { ...request('Sixty', turtles, seven('plank')), label: 'Sixty 60' },
          'weigh-station',
        ),
        placed(
          { ...request('Ten', { ...turtles, number: 10 }, seven('brick')), label: 'Ten 10' },
          'practice-pier',
        ),
        placed(MOST[1] as RequestCardInfo, 'garden-terraces'),
      ]}
      at="960"
      mode="g"
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-place-caption]')?.textContent?.trim()).toBe(
      'Weigh Station and Lookout',
    );
    await expectPartsApart(canvasElement);
    await expectColumnFits(canvasElement, 'g1-up');
  },
};

const frames = async (n: number) => {
  for (let i = 0; i < n; i += 1) await new Promise((r) => requestAnimationFrame(r));
};

function UnderASign() {
  const [sign, setSign] = useState(false);
  return (
    <div className="bg-sea-light p-4">
      <button type="button" onClick={() => setSign((s) => !s)}>
        event
      </button>
      <div className="flex flex-col" style={{ width: 333, height: 477 }}>
        <RequestColumn
          requests={MOST.map((r) =>
            placed({ ...r, pictures: r.pictures.slice(0, 3) }, 'garden-terraces'),
          )}
          onPick={() => {}}
          onHear={() => {}}
          screenHeight={744}
          lead={sign ? <div style={{ height: 68, flex: 'none' }} data-testid="sign" /> : undefined}
        />
      </div>
    </div>
  );
}

/**
 * The room changes under the cards (#363: the week's event sign comes in, then goes). The cards are
 * set closer because that keeps the second one whole, and roomy again after. The frame that first
 * has the new room is already drawn for it: this story's observer runs in that frame after the
 * column's own and before the paint. No frame after it shows another setting.
 */
export const EventSignComesIn: Story = {
  render: () => <UnderASign />,
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByRole('button', { name: 'event' });
    const list = canvasElement.querySelector('[data-testid="requests"]') as HTMLElement;
    const now = () => ({
      cards: list.children.length,
      closer: list.querySelector('[data-dense]') !== null,
      cut: list.scrollHeight > list.clientHeight + 1,
    });
    const roomy = { cards: 2, closer: false, cut: false };
    await expect(now()).toEqual(roomy);
    const resized: ReturnType<typeof now>[] = [];
    const observer = new ResizeObserver(() => resized.push(now()));
    observer.observe(list);
    await frames(2);
    for (const next of [{ cards: 2, closer: true, cut: false }, roomy]) {
      resized.length = 0;
      toggle.click();
      await frames(2);
      await expect(resized, 'before the paint').toEqual([next]);
      for (let frame = 1; frame <= 6; frame += 1) {
        await frames(1);
        await expect(now(), `${frame} frames later`).toEqual(next);
      }
    }
    observer.disconnect();
  },
};

/** The same for the kindergartner: icons only, the speaker beside the card. */
export const PlacesNeverOverlapK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { textLabels: false } },
  render: () => (
    <InColumn
      requests={[
        placed(
          { ...request('Ten', { ...turtles, number: 10 }, seven('brick')), label: 'Ten 10' },
          'practice-pier',
        ),
        placed(MOST[0] as RequestCardInfo, 'road-crew'),
      ]}
      at="960"
      mode="k"
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-place-caption]')).toBeNull();
    await expectPartsApart(canvasElement);
    await expectColumnFits(canvasElement, 'k');
  },
};

/**
 * With room for two cards (1280): a Ten Turtle family's disc on a line of its own and an ordinary
 * card's disc on the friend's line stand at the same x (#36), in both modes.
 */
const TURTLE_AND_ORDINARY = [
  placed({ ...request('Sixty', turtles, seven('plank')), label: 'Sixty 60' }, 'weigh-station'),
  placed(MOST[1] as RequestCardInfo, 'garden-terraces'),
];
export const DiscsLineUpAcrossCards: Story = {
  render: () => <InColumn requests={TURTLE_AND_ORDINARY} at="1280" mode="g" />,
  play: async ({ canvasElement }) => {
    await expectPartsApart(canvasElement, 2);
    await expectColumnFits(canvasElement, 'g1-up');
  },
};

export const DiscsLineUpAcrossCardsK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { textLabels: false } },
  render: () => <InColumn requests={TURTLE_AND_ORDINARY} at="1280" mode="k" />,
  play: async ({ canvasElement }) => {
    await expectPartsApart(canvasElement, 2);
    await expectColumnFits(canvasElement, 'k');
  },
};

/**
 * Kindergarten, two cards whose places a planned request rarely reaches on a young island: the
 * Treasure Beach's palm tree and the Puzzle Tower's puzzle piece (#36), each on its square tag.
 */
export const BeachAndTowerK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { textLabels: false } },
  render: () => (
    <InColumn
      requests={[
        placed(MOST[0] as RequestCardInfo, 'treasure-beach'),
        placed(MOST[1] as RequestCardInfo, 'puzzle-tower'),
      ]}
      at="1280"
      mode="k"
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('svg[data-emblem="treasure-beach"]')).not.toBeNull();
    await expect(canvasElement.querySelector('svg[data-emblem="puzzle-tower"]')).not.toBeNull();
    await expectPartsApart(canvasElement);
    await expectColumnFits(canvasElement, 'k');
  },
};

/**
 * Requests that look alike (#363): one friend, one thing, one count, one place, and work that
 * differs. The ticket draws what each has the child do before the place, captioned from grade 1.
 * At 960 × 600 two of them show at once, with the longest captions there are.
 */
const doing = (id: string, format: ItemFormat, words: string, place = 'weigh-station') => ({
  ...placed({ ...request('Kip', crab, seven('plank')), id }, place),
  label: `Kip Can you help me make some things? planks ${words} ${PLACE_NAMES[place]}`,
  activity: { name: `ui.activity.${format}`, picture: <ActivityPicture format={format} /> },
});
const LOOK_ALIKES = [
  doing('a', 'tenframe-fill', 'Ten frames'),
  doing('b', 'balance', 'Make it balance'),
  doing('c', 'measure-length', 'How long is it?'),
];
async function expectToldApart(canvasElement: HTMLElement, captions: string[]) {
  const c = within(canvasElement);
  const cards = c.getAllByRole('listitem');
  await expect(cards).toHaveLength(2);
  await expect(
    cards.map((li) =>
      li.querySelector('.ni-place-tag [data-activity]')?.getAttribute('data-activity'),
    ),
  ).toEqual(['tenframe-fill', 'balance']);
  await expect(
    cards.flatMap((li) =>
      [...li.querySelectorAll('.ni-card__place .ni-caption')].map((x) => x.textContent?.trim()),
    ),
  ).toEqual(captions);
  const names = cards.map((li) => li.querySelector('[data-request]')?.getAttribute('aria-label'));
  await expect(new Set(names).size).toBe(2);
  await expectPartsApart(canvasElement);
}
export const LookAlikesToldApart: Story = {
  render: () => (
    <div data-testid="look-alikes">
      <InColumn requests={LOOK_ALIKES} at="960" mode="g" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expectToldApart(canvasElement, [
      'Ten frames',
      'Weigh Station and Lookout',
      'Make it balance',
      'Weigh Station and Lookout',
    ]);
    await expectColumnFits(canvasElement, 'g1-up');
  },
};
const TWO_JOBS: [ItemFormat, string][] = [
  ['tenframe-fill', 'Ten frames'],
  ['number-bond', 'Number bonds'],
];
/**
 * Ten pictures take two rows, which with two captions would cost the second card its place in the
 * 395 px a 960 × 650 screen gives (#363): set tight, both stand whole. Every material, since each
 * fills its cell differently: 22 px or more, and 8 px or more from the next, below it too. With
 * room for both cards as every closer set card stands, they are: there too 22 px or more.
 */
export const TwoRowsSetTight: Story = {
  render: () => (
    <div className="flex flex-wrap">
      {MATERIAL_IDS.map((art) => (
        <div key={art} data-asks={art}>
          <InColumn
            requests={TWO_JOBS.map(([format, words]) => ({
              ...doing(`${art} ${format}`, format, words, 'road-crew'),
              pictures: Array.from({ length: 10 }, () => `material/${art}`),
            }))}
            at="960"
            mode="g"
          />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const columns = [...canvasElement.querySelectorAll<HTMLElement>('[data-asks]')];
    await expect(columns).toHaveLength(MATERIAL_IDS.length);
    const list = (el: HTMLElement) => el.querySelector('[data-testid="requests"]') as HTMLElement;
    const setRoom = async (px: number) => {
      for (const el of columns) {
        const area = el.querySelector('[data-testid="column-area"]') as HTMLElement;
        area.style.height = `${area.offsetHeight + px - list(el).clientHeight}px`;
      }
      await frames(3);
    };
    await setRoom(395);
    for (const el of columns) {
      const what = el.dataset.asks as string;
      await expect(list(el).children, what).toHaveLength(2);
      await expect(list(el).querySelectorAll('[data-tight]'), what).toHaveLength(2);
      await expectColumnFits(el, 'g1-up');
      await expectPartsApart(el);
      for (const card of list(el).querySelectorAll('[data-request]')) {
        const pics = [...card.querySelectorAll('[data-picture]')].map(drawnBox);
        const top = pics[0]?.row;
        const above = Math.max(...pics.filter((p) => p.row === top).map((p) => p.bottom));
        const under = pics.filter((p) => p.row !== top);
        await expect(under, what).toHaveLength(3);
        await expect(
          Math.round(Math.min(...under.map((p) => p.top)) - above),
          `${what}: drawn gap between the rows`,
        ).toBeGreaterThanOrEqual(8);
      }
    }
    await setRoom(440);
    for (const el of columns) {
      await expect(list(el).children, el.dataset.asks).toHaveLength(2);
      await expect(list(el).querySelectorAll('[data-tight]'), el.dataset.asks).toHaveLength(0);
      await expectColumnFits(el, 'g1-up');
    }
  },
};
export const LookAlikesToldApartK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { textLabels: false } },
  render: () => (
    <div data-short-screen>
      <style>{'[data-short-screen] .ni-card[data-beside] { --target-icon: 84px; }'}</style>
      <InColumn
        requests={LOOK_ALIKES.map((r) => ({ ...r, pictures: r.pictures.slice(0, 4) }))}
        at="960"
        mode="k"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expectToldApart(canvasElement, []);
    await expectColumnFits(canvasElement, 'k');
  },
};

/** "1 more" is said from recorded clips when the island gives it a voice: the number, then "more". */
const sayMore = fn();
export const MoreSaysFromClips: Story = {
  parameters: { ui: { speakOnTap: true } },
  render: () => (
    <div className="bg-sea-light p-4">
      <div className="flex flex-col" style={{ width: 296, height: 452 }} data-testid="column-area">
        <RequestColumn
          requests={MOST}
          onPick={() => {}}
          onHear={() => {}}
          screenHeight={600}
          sayMore={sayMore}
        />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    sayMore.mockClear();
    await userEvent.click(within(canvasElement).getByRole('button', { name: '1 more' }));
    await expect(sayMore).toHaveBeenCalledWith(1);
  },
};

/**
 * A Puzzle Tower request's lone piece (#236). `LONE_PIECE_CLEAR` is what the card bubble's CSS
 * leaves: the drawn stitch's inset and width, plus 4 px clear, less the bubble's padding. A change of
 * that padding fails here by name. The piece's drawing stays 4 px inside the stitch.
 */
export const LonePieceClearsTheStitch: Story = {
  render: () => (
    <InColumn
      requests={[request('Tower', starfish, ['decor/sandcastle']), MOST[0] as RequestCardInfo]}
      at="1280"
      mode="g"
    />
  ),
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector('[data-request="Tower"]') as HTMLElement;
    const bubble = card.querySelector('.ni-bubble') as HTMLElement;
    const css = getComputedStyle(bubble);
    // The stitch as drawn (`::before`): its inset from the padding box and its width.
    const drawn = getComputedStyle(bubble, '::before');
    const stitch = Number.parseFloat(drawn.top) + Number.parseFloat(drawn.borderTopWidth);
    const pad = Math.min(Number.parseFloat(css.paddingTop), Number.parseFloat(css.paddingBottom));
    await expect(LONE_PIECE_CLEAR, `LONE_PIECE_CLEAR for a ${pad} px bubble pad`).toBe(
      stitch + 4 - pad,
    );
    // The piece shows once it is fitted to its cell.
    const svg = card.querySelector('[data-picture="decor/sandcastle"] svg') as SVGSVGElement;
    const holder = svg.parentElement as HTMLElement;
    for (let i = 0; i < 30 && holder.style.visibility === 'hidden'; i += 1)
      await new Promise((r) => requestAnimationFrame(r));
    await expect(holder.style.visibility, 'the piece is fitted').not.toBe('hidden');
    const ink = inkBox(svg);
    if (!ink) throw new Error('the piece draws nothing');
    const b = bubble.getBoundingClientRect();
    const edge = Number.parseFloat(css.borderTopWidth) + stitch;
    const clear = Math.min(
      ink.left - (b.left + edge),
      b.right - edge - ink.right,
      ink.top - (b.top + edge),
      b.bottom - edge - ink.bottom,
    );
    await expect(clear, 'the piece clear of the stitch').toBeGreaterThanOrEqual(4 - 0.5);
  },
};

/**
 * The speaker apart from the pick (#269, 06 §4): Tab reaches a card's pick and then its speaker,
 * and Enter and Space press each; a near miss beside or above the speaker finds no control and
 * starts nothing; the speaker only speaks and only the pick starts the job.
 * `requestReplay.browser.test.tsx` probes every px round the speaker at the three tablet sizes.
 */
const picked = fn();
const heard = fn();
async function expectReplayApart(canvasElement: HTMLElement) {
  picked.mockClear();
  heard.mockClear();
  const card = canvasElement.querySelector('[data-testid="requests"] > li') as HTMLElement;
  const pick = card.querySelector('button.ni-card__pick') as HTMLElement;
  const speaker = card.querySelector('.ni-card__speaker button') as HTMLElement;
  // The keyboard: the pick, then its speaker; Enter and Space press each, the names unchanged.
  (document.activeElement as HTMLElement | null)?.blur();
  await userEvent.tab();
  await expect(pick).toHaveFocus();
  await expect(pick.getAttribute('aria-label')).toBe('Kip Can you help me make some things?');
  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard(' ');
  await expect(picked.mock.calls).toEqual([['Kip'], ['Kip']]);
  await userEvent.tab();
  await expect(speaker).toHaveFocus();
  await expect(speaker.getAttribute('aria-label')).toBe('Hear it again');
  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard(' ');
  await expect(heard.mock.calls).toEqual([['Kip'], ['Kip']]);
  await expect(picked).toHaveBeenCalledTimes(2);
  // A near miss: what stands 6 px beside and above the speaker is no control and starts nothing.
  picked.mockClear();
  heard.mockClear();
  const s = speaker.getBoundingClientRect();
  const cx = s.left + s.width / 2;
  const cy = s.top + s.height / 2;
  for (const [x, y] of [
    [s.left - 6, cy],
    [cx, s.top - 6],
  ] as const) {
    const there = document.elementFromPoint(x, y) as HTMLElement;
    await expect(there.closest('button'), `a control at ${x}, ${y}`).toBeNull();
    await userEvent.click(there);
  }
  await expect(picked).not.toHaveBeenCalled();
  await expect(heard).not.toHaveBeenCalled();
  // The speaker's own edge only speaks; the bubble picks.
  const edge = document.elementFromPoint(s.left + 3, cy) as HTMLElement;
  await expect(edge.closest('button')).toBe(speaker);
  await userEvent.click(edge);
  await expect(heard.mock.calls).toEqual([['Kip']]);
  await expect(picked).not.toHaveBeenCalled();
  const b = (card.querySelector('.ni-bubble') as HTMLElement).getBoundingClientRect();
  const middle = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
  await expect(middle?.closest('button')).toBe(pick);
  await userEvent.click(middle as HTMLElement);
  await expect(picked.mock.calls).toEqual([['Kip']]);
  await expect(heard).toHaveBeenCalledTimes(1);
}
export const ReplayApartFromThePick: Story = {
  render: () => <InColumn requests={MOST} at="1280" mode="g" onPick={picked} onHear={heard} />,
  play: async ({ canvasElement }) => expectReplayApart(canvasElement),
};
export const ReplayApartFromThePickK: Story = {
  globals: { ageMode: 'k' },
  parameters: { ui: { textLabels: false } },
  render: () => <InColumn requests={MOST_K} at="1280" mode="k" onPick={picked} onHear={heard} />,
  play: async ({ canvasElement }) => expectReplayApart(canvasElement),
};

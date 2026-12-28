// Plays a request in a workshop (or on the pier) the way a child does, on the real clock: waits for
// each screen that takes the child's taps, answers through the real widget, and records what
// happened to each item. The answer is computed from the item: a planned wrong first try reveals
// it (the app logs the item only with a try: `attempt` → template, seed, params → the engine
// regenerates it, as the workshop specs do); a right first try reads it from the widget where the
// widget shows it (`READ_RIGHT`). Nothing here asserts elapsed time: waits are bounded by counts.
import type { GeneratedItem } from '@number-island/shared';
import type { Locator, Page } from '@playwright/test';
import { localEvents } from '../fixtures/localChild';
import { attemptItem } from '../fixtures/placementMirror';
import { answerByItem, answerWrong, READ_RIGHT } from './answer';

export type Screen = 'home' | 'summary' | 'feedback' | 'turn' | 'answer' | 'sunset';

export interface ItemLog {
  format: string;
  /** The first line of an error the script caught while answering. */
  error?: string;
  phase: 'answer' | 'turn';
  /** The plan: a wrong first try (to see the hint), or a right one. */
  plannedWrong: boolean;
  /** A right first try was planned but the widget does not show its answer. */
  opaque: boolean;
  /** What the app logged for each try of this item (true: correct). */
  tries: boolean[];
  /** The answer could not be entered from the item (the widget is not driven by this script). */
  unanswerable: boolean;
  /** The guide (or buddy) reacted on screen after the try: [right, wrong] counts. */
  reacted: { right: number; wrong: number; rightSeen: number; wrongSeen: number };
}

export interface RequestLog {
  workshop: string;
  requestId: string | null;
  items: ItemLog[];
  end: Screen | 'stuck';
  stuck?: string;
  /** The card picked shows the wanted workshop's material (no fallback to another card). */
  matched?: boolean;
}

const sleep = (page: Page, ms: number) => page.waitForTimeout(ms);

/** The screen now, or null while something plays (a demo, a line, a transition). */
export async function screenNow(page: Page): Promise<Screen | null> {
  return page.evaluate(() => {
    if (document.querySelector('[data-testid="sunset"]')) return 'sunset';
    if (document.querySelector('[data-testid="pier-summary"]')) return 'summary';
    if (document.querySelector('[data-testid="child-home"]')) return 'home';
    const phase = document.querySelector('[data-testid="pier"]')?.getAttribute('data-phase');
    return phase === 'feedback' || phase === 'turn' || phase === 'answer' ? phase : null;
  });
}

/**
 * Waits for a screen that takes the child's taps: closes a hint's picture, declines the break
 * offer. At most `polls` × 250 ms (a stuck screen is reported, never asserted on time).
 */
export async function nextScreen(page: Page, polls = 480): Promise<Screen | null> {
  const picture = page.getByRole('dialog', { name: 'A picture to help you' });
  const playMore = page.getByRole('button', { name: 'Play more', exact: true });
  for (let i = 0; i < polls; i += 1) {
    if (await playMore.isVisible().catch(() => false)) await playMore.click();
    if (await picture.isVisible().catch(() => false)) {
      await sleep(page, 1200);
      await picture
        .getByRole('button', { name: 'Okay!' })
        .click()
        .catch(() => {});
      continue;
    }
    const s = await screenNow(page);
    if (s) return s;
    await sleep(page, 250);
  }
  return null;
}

/** Presses Check where the widget has one (a choice widget may take its answer at the tap). */
export async function check(stage: Locator) {
  const button = stage.getByRole('button', { name: 'Check', exact: true });
  for (let i = 0; i < 8; i += 1) {
    if ((await button.count()) === 0) return;
    if (await button.isEnabled()) {
      await button.click();
      return;
    }
    await stage.page().waitForTimeout(250);
  }
}

/**
 * The item on screen, read from the play screen's React props (template, seed, params: the
 * presented item, which has no answer), so the engine can regenerate it for a right first try.
 * Script-only: the app exposes nothing for it. Null during a lesson step or when not found.
 */
async function presented(page: Page): Promise<{
  templateId: string;
  seed: number;
  params: Record<string, number | string | boolean>;
  widget?: Record<string, unknown>;
} | null> {
  return page
    .evaluate(() => {
      const el = document.querySelector('[data-testid="pier-stage"]');
      if (!el) return null;
      const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
      type Fiber = { memoizedProps?: Record<string, unknown>; return?: Fiber | null };
      let f = key ? ((el as unknown as Record<string, Fiber>)[key] ?? null) : null;
      for (let i = 0; f && i < 60; i += 1, f = f.return ?? null) {
        const it = f.memoizedProps?.item as
          | {
              templateId?: string;
              seed?: number;
              params?: Record<string, number | string | boolean>;
            }
          | undefined;
        if (it && typeof it.seed === 'number' && it.templateId && it.params)
          return {
            templateId: it.templateId,
            seed: it.seed,
            params: it.params,
            widget: (it as { widget?: Record<string, unknown> }).widget,
          };
      }
      return null;
    })
    .catch(() => null);
}

/**
 * The regenerated item with the cards as they are on screen. The play screen can show another
 * card set than the item regenerated from its template, seed and params (shape-sort, #35), so an
 * answer naming card ids is rebuilt on the shown cards.
 */
function withShownCards(item: GeneratedItem, shown?: Record<string, unknown>): GeneratedItem {
  type Card = { id: string; card?: Record<string, unknown> };
  const was = (item.widget as unknown as { cards?: Card[] }).cards;
  const now = shown?.cards as Card[] | undefined;
  if (!Array.isArray(was) || !Array.isArray(now)) return item;
  // What the card is, without its ids (a shape card repeats its own) and how it is drawn (a
  // shape's turn, size and fill; sorting rules read the shape and `props`).
  const key = (c?: Card) => {
    const { id: _id, rotationDeg: _r, scale: _s, color: _c, ...rest } = c?.card ?? {};
    return JSON.stringify(rest);
  };
  const regen = (id: string) => was.find((c) => c.id === id);
  const answer = item.answer as unknown as { kind: string; target?: Record<string, unknown> };
  const target = answer.target ? { ...answer.target } : undefined;
  // Find-all: every shown card that is one of the cards the regenerated item picks.
  if (target && Array.isArray(target.ids)) {
    const picked = new Set((target.ids as string[]).map((id) => key(regen(id))));
    target.ids = now.filter((c) => picked.has(key(c))).map((c) => c.id);
  }
  // Sort: the shown cards, each with what the bins' rules read (from a regenerated card that is
  // the same, else from the card itself).
  if (target && Array.isArray(target.cards)) {
    const read = new Map(
      (target.cards as { id: string; props: Record<string, unknown> }[]).map((c) => [
        key(regen(c.id)),
        c.props,
      ]),
    );
    target.cards = now.map((c) => {
      const own = c.card ?? {};
      return {
        id: c.id,
        props: read.get(key(c)) ?? {
          ...(typeof own.shape === 'string' ? { shape: own.shape } : {}),
          ...((own.props as Record<string, unknown>) ?? {}),
        },
      };
    });
  }
  return {
    ...item,
    widget: shown as unknown as GeneratedItem['widget'],
    answer: { ...answer, target } as unknown as GeneratedItem['answer'],
  };
}

async function attempts(page: Page) {
  return (await localEvents(page))
    .filter((e) => e.type === 'attempt')
    .map(
      (e) =>
        e.payload as {
          templateId: string;
          seed: number;
          params: Record<string, number | string | boolean>;
          correct: boolean;
        },
    );
}

/** Whether the guide or a buddy is on the stage now, and its mood. */
async function reaction(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const pier = document.querySelector('[data-testid="pier"]');
    if (!pier) return null;
    const who = pier.querySelector('[data-character="guide"], [data-buddy], [data-pebbling]');
    if (!who) return null;
    // Each drawing gets a number once: the same mood shown again (a think on the second wrong try
    // remounts the overlay) is a new reaction, not the old one still on screen.
    const tagged = who as Element & { __soakId?: number };
    const w = window as unknown as { __soakNext?: number };
    tagged.__soakId ??= w.__soakNext = (w.__soakNext ?? 0) + 1;
    return `${who.getAttribute('data-character') ?? who.getAttribute('data-buddy') ?? 'pebbling'}:${who.getAttribute('data-mood') ?? ''}#${tagged.__soakId}`;
  });
}

/** After a try: the cue it got, and whether a character showed up (or changed mood) for it. */
async function afterTry(
  page: Page,
  before: string | null,
): Promise<{ cue: string; moved: boolean; shown: boolean }> {
  const cue = page.getByTestId('pier-cue');
  let moved = false;
  let seen = 'none';
  let shown = false;
  for (let i = 0; i < 12; i += 1) {
    const r = await reaction(page);
    if (r !== null && r !== before) moved = true;
    seen = (await cue.getAttribute('data-cue').catch(() => null)) ?? 'none';
    // The cue as drawn: its badge's icon on screen, not only the status attribute.
    if (seen !== 'none' && !shown)
      shown = await cue
        .locator('svg')
        .first()
        .isVisible()
        .catch(() => false);
    if (seen !== 'none' && shown && (moved || i >= 6)) break;
    await sleep(page, 150);
  }
  return { cue: seen, moved, shown };
}

export interface PlayOptions {
  /** Every n-th answerable item is answered wrong first (3: one in three). */
  wrongEvery: number;
  /** Where to write a widget's markup when the script cannot answer it. */
  dump: (name: string, body: string) => void;
  /** Thinking time before the first tap on an item (ms). */
  think?: number;
  /** A frame for the contact sheet (the recording pass); the first of each label counts. */
  shot?: (label: string) => Promise<void>;
  /** After each item (the harness drains the probe). */
  tick?: () => Promise<void>;
  /** Stops on the screen after this many items (default: plays the request to its end). */
  items?: number;
}

/** Plays the request that is open until its parade (or the sunset), item by item. */
export async function playRequest(page: Page, opts: PlayOptions): Promise<RequestLog> {
  const pier = page.getByTestId('pier');
  const stage = page.getByTestId('pier-stage');
  const workshop = (await pier.getAttribute('data-workshop').catch(() => null)) ?? '?';
  const log: RequestLog = { workshop, requestId: null, items: [], end: 'stuck' };
  let answerable = 0;
  let lastKey = '';
  let repeats = 0;
  for (let guard = 0; guard < 120; guard += 1) {
    const screen = await nextScreen(page);
    if (screen === null) {
      log.stuck = 'no screen took taps';
      return log;
    }
    if (screen === 'summary' || screen === 'home' || screen === 'sunset') {
      log.end = screen;
      return log;
    }
    if (screen === 'feedback') {
      await sleep(page, 600);
      await page
        .getByRole('button', { name: 'Next', exact: true })
        .click()
        .catch(() => {});
      continue;
    }
    const format = (await stage.locator('.ni-widget').first().getAttribute('data-format')) ?? '?';
    const progress =
      (await page
        .getByTestId('pier-progress')
        .textContent()
        .catch(() => '')) ?? '';
    const key = `${screen}:${format}:${progress}:${(await attempts(page)).length}`;
    repeats = key === lastKey ? repeats + 1 : 0;
    lastKey = key;
    // A lesson's turn is tried again until the lesson shows its own solution: more room there.
    if (repeats >= (screen === 'turn' ? 10 : 6)) {
      opts.dump(`stuck-${workshop}-${format}`, await stage.innerHTML().catch(() => ''));
      log.stuck = `the ${format} item took no answer`;
      return log;
    }
    await sleep(page, opts.think ?? 1500);
    const item: ItemLog = {
      format,
      phase: screen,
      plannedWrong: false,
      opaque: false,
      tries: [],
      unanswerable: false,
      reacted: { right: 0, wrong: 0, rightSeen: 0, wrongSeen: 0 },
    };
    const tally = async (cue: string, moved: boolean, shown: boolean, triesBefore: number) => {
      // Only a Check that logged a try counts: a press that sent nothing (a used-up hop path) still
      // shows the previous try's cue, which is not a new wrong try to react to.
      let logged = false;
      for (let i = 0; i < 20 && !logged; i += 1) {
        logged = (await attempts(page)).length > triesBefore;
        if (!logged) await sleep(page, 150);
      }
      if (!logged) return;
      if (cue === 'right') await opts.shot?.('right');
      else if (cue !== 'none' && opts.shot) {
        await sleep(page, 1200);
        await opts.shot('wrong-hint');
      }
      if (cue === 'right') {
        if (shown) item.reacted.rightSeen += 1;
        if (moved) item.reacted.right += 1;
      } else if (cue !== 'none') {
        if (shown) item.reacted.wrongSeen += 1;
        if (moved) item.reacted.wrong += 1;
      }
    };
    const before = await attempts(page);
    if (screen === 'turn') {
      // A lesson's turn: the example shows what to do; a wrong turn is corrected by the demo.
      const read = READ_RIGHT[format];
      if (read) await read(stage).catch(() => answerWrong(stage, format));
      else await answerWrong(stage, format);
      await check(stage);
      log.items.push(item);
      continue;
    }
    answerable += 1;
    const read = READ_RIGHT[format];
    item.plannedWrong = answerable % opts.wrongEvery === 1 || opts.wrongEvery === 1;
    if (!item.plannedWrong && !read) item.opaque = true;
    if (answerable === 1) await opts.shot?.('first-problem');
    const r0 = await reaction(page);
    let readOk = false;
    // A right first try from the item on screen (regenerated by the engine), else from the widget.
    if (!item.plannedWrong) {
      const shown = await presented(page);
      let generated: GeneratedItem | null = null;
      try {
        generated = shown
          ? withShownCards(attemptItem(shown.templateId, shown.seed, shown.params), shown.widget)
          : null;
      } catch {
        generated = null;
      }
      if (generated) {
        readOk = await answerByItem(stage, generated).catch(() => false);
        if (readOk) item.opaque = false;
      }
    }
    if (!readOk && !item.plannedWrong && read) {
      readOk = await read(stage).then(
        () => true,
        () => false,
      );
      if (!readOk) item.opaque = true;
    }
    if (readOk) {
      await check(stage);
      const t = await afterTry(page, r0);
      await tally(t.cue, t.moved, t.shown, before.length);
    } else {
      await answerWrong(stage, format).catch((e: Error) => {
        item.error = e.message.split('\n')[0];
      });
      await check(stage);
      const t = await afterTry(page, r0);
      await tally(t.cue, t.moved, t.shown, before.length);
      // The try is logged just after its cue shows: wait for it (at most 20 polls).
      let tried = await attempts(page);
      for (let i = 0; i < 20 && tried.length <= before.length; i += 1) {
        await sleep(page, 150);
        tried = await attempts(page);
      }
      const last = tried.length > before.length ? tried.at(-1) : undefined;
      // A wrong try that turned out right (a blind guess can hit): nothing more to do.
      if (last && !last.correct) {
        const next = await nextScreen(page);
        if (next === 'answer') {
          let generated: GeneratedItem | null = null;
          try {
            generated = attemptItem(last.templateId, last.seed, last.params);
          } catch {
            generated = null;
          }
          await sleep(page, opts.think ?? 1500);
          const r1 = await reaction(page);
          const ok = generated ? await answerByItem(stage, generated).catch(() => false) : false;
          if (!ok) {
            item.unanswerable = true;
            opts.dump(
              `item-${workshop}-${format}-${last.templateId}`,
              `${JSON.stringify({ widget: generated?.widget, answer: generated?.answer })}\n\n${await stage.innerHTML().catch(() => '')}`,
            );
            await answerWrong(stage, format);
          }
          await check(stage);
          const t2 = await afterTry(page, r1);
          await tally(t2.cue, t2.moved, t2.shown, tried.length);
        }
      }
    }
    item.tries = (await attempts(page)).slice(before.length).map((a) => a.correct);
    log.items.push(item);
    await opts.tick?.();
    if (opts.items !== undefined && answerable >= opts.items) {
      log.end = (await nextScreen(page)) ?? 'stuck';
      return log;
    }
  }
  log.stuck = 'more than 120 screens in one request';
  return log;
}

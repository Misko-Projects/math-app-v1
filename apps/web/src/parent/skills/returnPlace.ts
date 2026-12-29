// Coming back in the Skills section (06 §3): a parent who left a page by a link and comes back, with
// a skill page's own Back link or the browser's Back, finds it where they left it, with focus on the
// link they opened. This page's memory only: a page load forgets it.

import type { StrandId } from '@number-island/shared';
import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

interface Place {
  y: number;
  /**
   * The link that was opened: its address, and the part of the page it was in (`data-part`). A page
   * can name one skill twice, in its path and in its lists, and either can come or go meanwhile.
   * `nth`: which of them it was, where one part has several (the header's two links to `/parent`).
   */
  href: string | null;
  part: string | null;
  nth: number;
}

/** By history entry (`location.key`): the page as it was when a link on it was last opened. */
const places = new Map<string, Place>();

/**
 * What a skill's page knows of the list it was opened from. It goes with every further skill page
 * opened from there, so their Back links lead to the same list.
 */
export interface FromList {
  strand: StrandId;
  /** The list's history entry. */
  key: string;
}

interface SkillsLocation {
  /** On a skill's page: the list this visit started from. */
  from?: FromList;
  /** On a list opened by a page's Back link: the history entry it takes its place from. */
  placeOf?: string;
}

function readState(state: unknown): SkillsLocation {
  return typeof state === 'object' && state !== null ? (state as SkillsLocation) : {};
}

const partOf = (link: Element) => link.closest('[data-part]')?.getAttribute('data-part') ?? null;

/** The links to an address in one part of the page, or all of them when that part has none. */
function linksTo(href: string | null, part: string | null): HTMLAnchorElement[] {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')].filter(
    (a) => a.getAttribute('href') === href,
  );
  const there = links.filter((a) => partOf(a) === part);
  return there.length > 0 ? there : links;
}

/** Its middle is above the window, behind the sticky header, or below the window. */
function hidden(link: Element): boolean {
  const r = link.getBoundingClientRect();
  const header = document.querySelector('header');
  const bar = !header || header.contains(link) ? 0 : header.getBoundingClientRect().bottom;
  const middle = (r.top + r.bottom) / 2;
  // The header can have scrolled away: then the window's own top counts.
  return middle <= Math.max(0, bar) || middle >= window.innerHeight;
}

/**
 * `ready`: the section's content is on the page. A page opened by a link starts at its top. One a
 * parent comes back to takes its place again, once: the same scroll position, and focus on the
 * link that was opened. When the middle of that link does not show there (the window has another
 * shape, or the lines above it have changed), the page scrolls to the link instead.
 */
export function useReturnPlace(ready: boolean) {
  const { key, state } = useLocation();
  const { from, placeOf } = readState(state);
  const opened = useNavigationType() === 'PUSH';
  const settled = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (!ready || settled.current === key) return;
    settled.current = key;
    const place = places.get(key) ?? (placeOf ? places.get(placeOf) : undefined);
    if (!place) {
      if (opened) window.scrollTo(0, 0);
      return;
    }
    window.scrollTo(0, place.y);
    const links = linksTo(place.href, place.part);
    const link = links[place.nth] ?? links[0];
    if (!link) return;
    link.focus({ preventScroll: true });
    // The browser puts its own scroll position back after this, so the last look is a frame later.
    requestAnimationFrame(() => {
      if (hidden(link)) link.scrollIntoView({ block: 'center' });
    });
  }, [ready, key, placeOf, opened]);

  // Any link that leaves the page counts, the parent area's own too. One opened in another tab or
  // window (a click with a modifier key) does not leave it. A layout effect, so that no link is on
  // the screen before it is heard.
  useLayoutEffect(() => {
    if (!ready) return;
    const onClick = (e: MouseEvent) => {
      const link =
        e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const href = link.getAttribute('href');
      const part = partOf(link);
      places.set(key, { y: window.scrollY, href, part, nth: linksTo(href, part).indexOf(link) });
    };
    // Before the router's own handler, which changes the page.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [ready, key]);
  return { key, from: from ?? null };
}

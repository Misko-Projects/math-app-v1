// Coming back in the Skills section (06 §3): a parent who opened a skill from a list and comes back,
// with the page's own Back link or the browser's Back, finds the list where they left it, with
// focus on the skill they opened. This page's memory only: a page load forgets it.

import type { StrandId } from '@number-island/shared';
import { useCallback, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

interface Place {
  y: number;
  /** The link that was opened: its address, and which of the links with that address it was. */
  href: string | null;
  nth: number;
}

/** By history entry (`location.key`): where the page was scrolled when a link on it was opened. */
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

/** A page can name one skill twice (its path and its lists). */
const linksTo = (href: string | null) =>
  [...document.querySelectorAll<HTMLAnchorElement>('main a')].filter(
    (a) => a.getAttribute('href') === href,
  );

/** Its middle is above the window, behind the sticky header, or below the window. */
function hidden(link: Element): boolean {
  const r = link.getBoundingClientRect();
  const bar = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
  const middle = (r.top + r.bottom) / 2;
  // The header can have scrolled away: then the window's own top counts.
  return middle <= Math.max(0, bar) || middle >= window.innerHeight;
}

export type Leave = (link: HTMLAnchorElement) => void;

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
    const links = linksTo(place.href);
    const link = links[place.nth] ?? links[0];
    if (!link) return;
    link.focus({ preventScroll: true });
    // The browser puts its own scroll position back after this, so the last look is a frame later.
    requestAnimationFrame(() => {
      if (hidden(link)) link.scrollIntoView({ block: 'center' });
    });
  }, [ready, key, placeOf, opened]);

  /** Call when a link to a skill is opened. */
  const leave: Leave = useCallback(
    (link) => {
      const href = link.getAttribute('href');
      places.set(key, { y: window.scrollY, href, nth: linksTo(href).indexOf(link) });
    },
    [key],
  );
  return { key, from: from ?? null, leave };
}

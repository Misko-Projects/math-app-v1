// Coming back in the Skills section (06 §3): a parent who opened a skill from a list and comes back,
// with the page's own Back link or the browser's Back, finds the list where they left it, with
// focus on the skill they opened. This page's memory only: a page load forgets it.

import type { StrandId } from '@number-island/shared';
import { useCallback, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

interface Place {
  y: number;
  /** The address of the link that was opened. */
  href: string;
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

/** Below the sticky header and inside the window, with room for the focus outline. */
function inView(link: Element): boolean {
  const r = link.getBoundingClientRect();
  const bar = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
  return r.top >= bar + 6 && r.bottom <= window.innerHeight - 6;
}

/**
 * `ready`: the section's content is on the page. A page opened by a link starts at its top. One a
 * parent comes back to takes its place again, once: the same scroll position, and focus on the
 * link that was opened. When that link is no longer in view there (the window has another shape,
 * or the lines above it have changed), the page scrolls to the link instead.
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
    // A skill's page can name one skill twice: the link in view there is the one that was opened.
    const links = [...document.querySelectorAll<HTMLAnchorElement>('main a')].filter(
      (a) => a.getAttribute('href') === place.href,
    );
    const link = links.find(inView) ?? links[0];
    if (!link) return;
    link.focus({ preventScroll: true });
    if (!inView(link)) link.scrollIntoView({ block: 'center' });
  }, [ready, key, placeOf, opened]);

  /** Call when a link to a skill is opened, with its address. */
  const leave = useCallback((href: string) => places.set(key, { y: window.scrollY, href }), [key]);
  return { key, from: from ?? null, leave };
}

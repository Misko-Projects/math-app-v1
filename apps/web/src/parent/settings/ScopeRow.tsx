// The Settings page's scope row (06 §3 Settings, #296): whose settings are in view, the child
// picker, the jumps and the save line. It stands under the title and is fixed to the top of the
// window once the page scrolls past it. Fixed by hand, because `position: sticky` does nothing here:
// RootLayout's wrapper hides its overflow, which makes it the scroll container of everything in it
// (the parent header scrolls away for the same reason).

import type { ChildProfile } from '@number-island/shared';
import { type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { inputClass } from '../kit';
import { idleLine, type SaveNote, SENT_WORDS, type Sent } from './saveLine';

export type Part = 'child' | 'family';

/** The headings of the page's two parts; a jump's heading is described by its part's. */
export const PART_HEADING: Record<Part, string> = {
  child: 'settings-for-child',
  family: 'settings-for-family',
};

export const JUMPS: readonly { id: string; label: string; part: Part }[] = [
  { id: 'settings-play-time', label: 'Play time', part: 'child' },
  { id: 'settings-moving-pieces', label: 'Moving pieces', part: 'child' },
  { id: 'settings-placement', label: 'Placement', part: 'child' },
  { id: PART_HEADING.family, label: 'Family', part: 'family' },
  { id: 'settings-sound', label: 'Sound', part: 'family' },
];

/** The room between the row and a heading or control scrolled to under it: its focus ring fits. */
const CLEAR_PX = 10;

/** A group or control that is on the page for every child: what a switch of child lines up on. */
export const place = (name: string) => ({ 'data-place': name });

/**
 * Follows the page under the row: whether the row is fixed, how tall it is, and which part it
 * names. The rule: the family's, once the family card's top edge is above the row's lower edge;
 * the child's until then.
 */
export function useScopeRow() {
  const page = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ fixed: false, height: 0, part: 'child' as Part });

  useLayoutEffect(() => {
    const look = () => {
      if (!slot.current || !row.current) return;
      const fixed = slot.current.getBoundingClientRect().top < 0;
      const height = row.current.offsetHeight;
      const bottom = (fixed ? 0 : slot.current.getBoundingClientRect().top) + height;
      const family = page.current?.querySelector('[data-part="family"]');
      const part =
        family && family.getBoundingClientRect().top < bottom ? ('family' as const) : 'child';
      setView((v) =>
        v.fixed === fixed && v.height === height && v.part === part ? v : { fixed, height, part },
      );
    };
    look();
    window.addEventListener('scroll', look, { passive: true });
    window.addEventListener('resize', look);
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(look);
    if (page.current) watch?.observe(page.current);
    if (row.current) watch?.observe(row.current);
    return () => {
      window.removeEventListener('scroll', look);
      window.removeEventListener('resize', look);
      watch?.disconnect();
    };
  }, []);

  // Whatever the browser scrolls to (a jump, a control reached by keyboard) stops below the row.
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.style.scrollPaddingTop = `${view.height + CLEAR_PX}px`;
    return () => {
      html.style.scrollPaddingTop = '';
    };
  }, [view.height]);

  // Another child's groups can be taller or shorter: what stood first under the row stays there.
  const held = useRef<{ name: string; top: number; y: number | null } | null>(null);
  const keepPlace = () => {
    held.current = null;
    if (!page.current || !row.current || !view.fixed) return;
    const edge = row.current.getBoundingClientRect().bottom;
    const all = [...page.current.querySelectorAll<HTMLElement>('[data-place]')].map((el) => ({
      name: el.dataset.place ?? '',
      top: el.getBoundingClientRect().top,
    }));
    const first =
      all.find((p) => p.top >= edge && p.top < window.innerHeight) ??
      all.filter((p) => p.top < edge).at(-1);
    if (first) held.current = { ...first, y: null };
  };
  /** Called with the new child on the page; `done` once nothing of it is still loading. */
  const returnToPlace = (done: boolean) => {
    const h = held.current;
    if (!h) return;
    // The page was scrolled meanwhile: it is the parent's again.
    if (h.y !== null && h.y !== window.scrollY) held.current = null;
    else {
      const el = [...(page.current?.querySelectorAll<HTMLElement>('[data-place]') ?? [])].find(
        (p) => p.dataset.place === h.name,
      );
      if (el) window.scrollBy(0, el.getBoundingClientRect().top - h.top);
      held.current = done ? null : { ...h, y: window.scrollY };
    }
  };
  return { page, slot, row, view, keepPlace, returnToPlace };
}

export function ScopeRow({
  slot,
  row,
  fixed,
  height,
  part,
  options,
  child,
  onChoose,
  note,
  paired,
}: {
  slot: RefObject<HTMLDivElement | null>;
  row: RefObject<HTMLDivElement | null>;
  fixed: boolean;
  height: number;
  part: Part;
  options: readonly ChildProfile[];
  child: ChildProfile | null;
  onChoose: (id: string) => void;
  note: SaveNote | null;
  paired: boolean | undefined;
}) {
  const family = part === 'family' || child === null;
  const several = options.length > 1;
  return (
    <div ref={slot} style={fixed ? { height } : undefined}>
      <div
        ref={row}
        data-testid="scope-row"
        className={[
          'z-20 border-b-2 py-1',
          fixed ? 'fixed inset-x-0 top-0 border-sand-deep bg-paper' : 'relative border-transparent',
        ].join(' ')}
      >
        <div className={`@container mx-auto max-w-5xl ${fixed ? 'px-6 max-[480px]:px-4' : ''}`}>
          {/* On a narrow screen the picker has its own line: only a name may be shortened. */}
          <div className="relative flex items-center gap-x-3 gap-y-[6px] @max-[30rem]:grid @max-[30rem]:grid-cols-[minmax(0,1fr)_auto] @max-[30rem]:items-baseline @max-[16rem]:gap-x-1.5 @min-[58rem]:items-baseline">
            <div className="flex min-w-0 items-baseline gap-x-3 @max-[30rem]:contents">
              <p
                className={`font-display text-lg font-bold @max-[16rem]:text-sm ${
                  family || several ? 'flex-none whitespace-nowrap' : 'min-w-0 truncate'
                }`}
                data-testid="scope"
              >
                {family ? 'For the family' : several ? 'For' : `For ${child.name}`}
              </p>
              {several ? (
                <div className="flex min-w-0 items-baseline gap-2 @max-[30rem]:order-last @max-[30rem]:col-span-2">
                  {/* Beside "For the family", the picker says what it picks. */}
                  {family ? <span aria-hidden="true">Child</span> : null}
                  {/* A real select, drawn by us: WebKit draws a box of its own behind the border. */}
                  <div className="relative flex w-64 min-w-0">
                    <select
                      aria-label="Child: whose settings"
                      value={child?.id ?? ''}
                      onChange={(e) => onChoose(e.target.value)}
                      className={`${inputClass} !min-h-[44px] min-w-0 appearance-none truncate !py-0 !pr-10 font-bold focus-visible:!-outline-offset-2 focus-visible:!ring-0 @max-[16rem]:!pr-6 @max-[16rem]:!pl-3 @max-[16rem]:!text-base`}
                    >
                      {options.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <Arrow className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 @max-[16rem]:right-2" />
                  </div>
                </div>
              ) : null}
            </div>
            <Jumps parts={child ? ['child', 'family'] : ['family']} />
          </div>
          <SaveLine note={note} options={options} paired={paired} />
        </div>
      </div>
    </div>
  );
}

/** The arrow of the picker and of "Go to". */
function Arrow({ up = false, className = '' }: { up?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 12 8" className={`h-2 w-3 flex-none ${className}`} aria-hidden="true">
      <path
        d={up ? 'M1.5 6.5 6 2l4.5 4.5' : 'M1.5 1.5 6 6l4.5-4.5'}
        className="fill-none stroke-current"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Puts focus on a heading, and the heading just under the row (the page's scroll padding). */
function jumpTo(id: string): void {
  const heading = document.getElementById(id);
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: 'start' });
}

/** The jumps: links in the row where there is room, else a list that "Go to" opens under it. */
function Jumps({ parts }: { parts: readonly Part[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape from the button or any link in it
    <div
      ref={box}
      className="ml-auto flex-none"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-paper px-4 font-display text-base font-bold @max-[16rem]:gap-1 @max-[16rem]:px-2 @max-[16rem]:text-sm whitespace-nowrap ring-2 ring-sand-deep ring-inset focus-visible:!-outline-offset-4 @min-[58rem]:hidden"
      >
        Go to
        <Arrow up={open} />
      </button>
      <nav
        id={listId}
        aria-label="Parts of Settings"
        className={`${open ? '' : 'hidden'} absolute top-full right-0 mt-1 rounded-2xl bg-paper p-2 shadow-ledge ring-2 ring-sand-deep @min-[58rem]:static @min-[58rem]:mt-0 @min-[58rem]:block @min-[58rem]:bg-transparent @min-[58rem]:p-0 @min-[58rem]:shadow-none @min-[58rem]:ring-0`}
      >
        <ul className="flex flex-col @min-[58rem]:flex-row">
          {JUMPS.filter((j) => parts.includes(j.part)).map((j) => (
            <li key={j.id}>
              <a
                href={`#${j.id}`}
                onClick={(e) => {
                  // Not a history entry: the browser's Back still leaves the page.
                  e.preventDefault();
                  setOpen(false);
                  jumpTo(j.id);
                }}
                className="flex min-h-[44px] items-center px-2.5 font-bold whitespace-nowrap underline decoration-2 underline-offset-4 focus-visible:!-outline-offset-4"
              >
                {j.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/**
 * What was saved, for whom, and whether it was sent. The row keeps room for the longest line with
 * the longest name from the start, so it never grows over what stands under it. On a phone at 200%
 * text, what was saved and for whom is read out but not drawn, so the row stays low.
 */
function SaveLine({
  note,
  options,
  paired,
}: {
  note: SaveNote | null;
  options: readonly ChildProfile[];
  paired: boolean | undefined;
}) {
  const longest = {
    what: 'making a look from a photo',
    child: [...options].sort((a, b) => b.name.length - a.name.length)[0] ?? null,
  };
  const every = [null, ...(Object.keys(SENT_WORDS) as Sent[])];
  return (
    <div className="grid text-sm leading-snug @max-[16rem]:text-[0.8125rem] @min-[40rem]:text-base">
      {every.map((sent) => (
        <p key={String(sent)} aria-hidden="true" className="invisible col-start-1 row-start-1">
          <SaveWords note={{ ...longest, sent }} />
        </p>
      ))}
      <p role="status" data-testid="save-line" className="col-start-1 row-start-1">
        {note ? <SaveWords note={note} /> : idleLine(paired)}
      </p>
    </div>
  );
}

function SaveWords({ note }: { note: SaveNote }) {
  const what = (
    <span className="@max-[16rem]:sr-only">
      {note.sent === null ? ' ' : ': '}
      {note.what}
      {note.child ? ` for ${note.child.name}` : ''}
    </span>
  );
  return note.sent === null ? (
    <>Couldn’t save{what}. Try again.</>
  ) : (
    <>
      Saved on this device{what}. {SENT_WORDS[note.sent]}
    </>
  );
}

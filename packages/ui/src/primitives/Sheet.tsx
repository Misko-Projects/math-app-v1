import type { NarrationKey } from '@number-island/shared';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNarrationText } from '../preferences/UiProvider';
import { IconButton } from './IconButton';
import { ArrowIcon, BackIcon, CloseIcon } from './icons';

export interface SheetProps {
  open: boolean;
  /** Called on the close button, Escape, or a tap on the backdrop. */
  onClose: () => void;
  /** Narration key naming the sheet (its accessible name). */
  label: NarrationKey;
  children?: ReactNode;
  /** A bottom sheet (default) or a centred card. */
  placement?: 'bottom' | 'center';
  /** Show the round close button (default true). */
  closeButton?: boolean;
  /**
   * Content centred in the header row over the content (a pager). The close button stands alone
   * at the row's right, so the two never read as one pair (#36).
   */
  header?: ReactNode;
  /** A key alone at the header row's left, across from the close button. */
  lead?: ReactNode;
  className?: string;
}

/**
 * A modal sheet on the native <dialog>: the page behind is inert, focus moves inside and returns
 * when it closes, and Escape closes it. Slides up from the bottom (a fade with reduced motion).
 */
export function Sheet({
  open,
  onClose,
  label,
  children,
  placement = 'bottom',
  closeButton = true,
  header,
  lead,
  className,
}: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const text = useNarrationText()(label);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!open) {
      if (dialog.open) dialog.close();
      return;
    }
    // Opened on the next frame, not in the commit that shows it: making the page inert restyles
    // all of it, and stacked on the commit that mounts the sheet (the island after placing a
    // building) that frame ran long (#34, as the arrival card). The sheet is the same, one frame
    // later. Closing stays immediate.
    const show = () => {
      if (dialog.isConnected && !dialog.open) dialog.showModal();
    };
    const frame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(show) : null;
    if (frame === null) show();
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={['ni-sheet', className].filter(Boolean).join(' ')}
      data-placement={placement}
      aria-label={text}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A click on the dialog element itself (not its card) is a click on the backdrop.
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
    >
      {open ? (
        <div className="ni-sheet__card">
          {placement === 'bottom' ? <div className="ni-sheet__grip" aria-hidden="true" /> : null}
          {header || closeButton ? (
            <div className="ni-sheet__header">
              {lead ? <div className="ni-sheet__header-lead">{lead}</div> : null}
              <div className="ni-sheet__header-mid">{header}</div>
              {closeButton ? (
                // A cross (#36) named "Close this" (#284): neither its picture nor its name is
                // like the arrow's to the page before, in the same row.
                <IconButton label="ui.sheet.close" icon={<CloseIcon />} onPress={onClose} />
              ) : null}
            </div>
          ) : null}
          {children}
        </div>
      ) : null}
    </dialog>
  );
}

/**
 * A sheet's pager (#36), for the header's middle: the previous and next arrows, which carry no
 * caption (the dots between them say what they do; their names stay for screen readers and their
 * spoken labels), and one dot per page.
 */
export function SheetPager({
  at,
  pages,
  onPage,
  testId,
}: {
  at: number;
  pages: number;
  onPage: (page: number) => void;
  /** The arrows' test ids: `<testId>-prev`, `<testId>-next`. */
  testId: string;
}) {
  const pager = useRef<HTMLDivElement>(null);
  // An arrow with nowhere left to go is disabled, which would drop the focus out of the sheet:
  // the other arrow takes it, so the keyboard goes on from the pager (#284).
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the page turns
  useLayoutEffect(() => {
    const on = document.activeElement;
    if (on?.matches(':disabled') && pager.current?.contains(on))
      pager.current.querySelector<HTMLElement>('button:enabled')?.focus();
  }, [at]);
  if (pages < 2) return null;
  return (
    <div className="ni-sheet__pager" ref={pager}>
      <IconButton
        label="ui.sheet.prev"
        icon={<BackIcon />}
        caption={false}
        disabled={at === 0}
        onPress={() => onPage(at - 1)}
        data={{ 'data-testid': `${testId}-prev` }}
      />
      <span className="ni-sheet__dots" role="img" aria-label={`${at + 1} / ${pages}`}>
        {Array.from({ length: pages }, (_, p) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: pages in order
          <span key={p} data-current={p === at || undefined} />
        ))}
      </span>
      <IconButton
        label="ui.btn.next"
        icon={<ArrowIcon />}
        caption={false}
        disabled={at === pages - 1}
        onPress={() => onPage(at + 1)}
        data={{ 'data-testid': `${testId}-next` }}
      />
    </div>
  );
}

const windowSize = () => (typeof window === 'undefined' ? '' : `${innerWidth}x${innerHeight}`);

/**
 * A sheet's pages at the size of the largest, so neither the sheet nor its pager moves while the
 * child pages (#36); a shorter page fills the room, which stays inside its cards. The pages are
 * laid out together in one cell once (hidden but the current one), whenever `measureKey` or the
 * window's size changes; then only the current page is drawn, at the tallest page's height.
 */
export function SheetPages({
  at,
  pages,
  measureKey,
}: {
  at: number;
  pages: readonly ReactNode[];
  /** Changes whenever what any page holds does. */
  measureKey: string;
}) {
  const cell = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(windowSize);
  const key = `${measureKey}|${pages.length}|${size}`;
  const [tallest, setTallest] = useState<{ key: string; height: number } | null>(null);
  const height = tallest?.key === key ? tallest.height : null;
  useEffect(() => {
    const resize = () => setSize(windowSize());
    addEventListener('resize', resize);
    return () => removeEventListener('resize', resize);
  }, []);
  // Measured once laid out: a sheet opens on the next frame, so the cell may have no size yet.
  useLayoutEffect(() => {
    const el = cell.current;
    if (height !== null || !el) return;
    const take = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 0) setTallest({ key, height: h });
    };
    take();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(take);
    ro.observe(el);
    return () => ro.disconnect();
  }, [height, key]);
  const page = (p: number) => (
    <div
      key={p}
      className="ni-sheet__page"
      data-current={p === at || undefined}
      inert={p !== at}
      aria-hidden={p !== at || undefined}
    >
      {pages[p]}
    </div>
  );
  return (
    <div
      ref={cell}
      className="ni-sheet__pages"
      style={height === null ? undefined : { minHeight: height }}
    >
      {height === null ? pages.map((_, p) => page(p)) : page(at)}
    </div>
  );
}

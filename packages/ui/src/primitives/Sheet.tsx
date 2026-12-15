import type { NarrationKey } from '@number-island/shared';
import { type ReactNode, useEffect, useRef } from 'react';
import { useNarrationText } from '../preferences/UiProvider';
import { IconButton } from './IconButton';
import { ArrowIcon, BackIcon } from './icons';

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
              <div className="ni-sheet__header-mid">{header}</div>
              {closeButton ? (
                <IconButton label="ui.btn.close" icon={<BackIcon />} onPress={onClose} />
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
  if (pages < 2) return null;
  return (
    <div className="ni-sheet__pager">
      <IconButton
        label="ui.build.prev"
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

/**
 * A sheet's pages, all laid in one cell: the sheet is as large as its largest page on every page,
 * so neither it nor its pager moves while the child pages (#36). Only the current page shows and
 * can be reached; each page fills the cell, so a shorter page leaves room inside its cards.
 */
export function SheetPages({ at, pages }: { at: number; pages: readonly ReactNode[] }) {
  return (
    <div className="ni-sheet__pages">
      {pages.map((content, p) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: pages in order
          key={p}
          className="ni-sheet__page"
          data-current={p === at || undefined}
          inert={p !== at}
          aria-hidden={p !== at || undefined}
        >
          {content}
        </div>
      ))}
    </div>
  );
}

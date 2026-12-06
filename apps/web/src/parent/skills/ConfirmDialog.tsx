// The override confirmation (06 §3 "with confirmation", §7): a modal dialog that says what the
// game will then do. Focus starts on Cancel (the confirm is never the default), Tab stays inside,
// Escape cancels; the caller returns focus to the button that opened it.

import { type KeyboardEvent, useEffect, useId, useRef } from 'react';

export function ConfirmDialog({
  title,
  lines,
  confirm,
  onCancel,
  onConfirm,
}: {
  title: string;
  lines: readonly string[];
  confirm: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const titleId = useId();
  const bodyId = useId();
  const box = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancel.current?.focus();
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...(box.current?.querySelectorAll<HTMLElement>('button') ?? [])];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onKeyDown={onKeyDown}
        className="ni-panel ni-parent-panel max-h-full w-full max-w-lg overflow-y-auto"
        data-tone="paper"
      >
        <h2 id={titleId} className="ni-panel__title">
          {title}
        </h2>
        <div id={bodyId} className="flex flex-col gap-3 text-lg">
          {lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button
            ref={cancel}
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-12 items-center rounded-full bg-paper px-5 font-display text-lg font-bold ring-2 ring-ink focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-12 items-center rounded-full bg-ink px-5 font-display text-lg font-bold text-cloud focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            {confirm}
          </button>
        </div>
      </div>
    </div>
  );
}

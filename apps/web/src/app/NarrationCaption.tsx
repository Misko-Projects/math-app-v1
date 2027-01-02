import type { AudioEvent, WebAudioManager } from '@number-island/ui';
import { useLayoutEffect, useRef, useState } from 'react';

type Line = Extract<AudioEvent, { type: 'line-start' }>;

/**
 * Mounted for this child before the screens that start narration, even while settings load.
 * The manager reports playback for both clips and local speech, including cancelled lines.
 * Never caption a request just because it was queued, or let an old end clear a newer line.
 */
export function NarrationCaption({ audio, enabled }: { audio: WebAudioManager; enabled: boolean }) {
  const [line, setLine] = useState<Line | null>(null);
  useLayoutEffect(
    () =>
      audio.subscribe((event) => {
        if (event.type === 'line-start') setLine(event);
        if (event.type === 'line-end') {
          setLine((active) => (active?.lineId === event.lineId ? null : active));
        }
      }),
    [audio],
  );
  return enabled && line?.text ? <Caption key={line.lineId} text={line.text} /> : null;
}

// The helper adds a final full stop when composing phrases. It is still the same line.
const words = (text: string) => text.trim().replace(/\s+/g, ' ').replace(/\.$/, '');

function Caption({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const caption = ref.current;
    const screen = caption?.parentElement;
    if (!caption || !screen) return;
    const match = words(text);
    let marked: HTMLElement | undefined;
    let modal: Element | null | undefined;

    // A bubble can change while speech continues (e.g. the next prompt arrives during
    // praise). Follow the visible words for just this line, without moving the widget or
    // making a second accessible announcement. A manual popover also clears a sheet's backdrop.
    const update = () => {
      const dialog = screen.querySelector('dialog[open]');
      // A newcomer can arrive while the guide is still greeting the child. The small
      // centered card leaves the guide's bubble visible through its transparent backdrop.
      const surface = dialog && !dialog.hasAttribute('data-residents') ? dialog : screen;
      const labels = surface.querySelectorAll<HTMLElement>(
        '.ni-bubble__text, .ni-story__line, .ni-caption, .ni-btn__label, .ni-number, h1, h2',
      );
      const existing = Array.from(labels).find(
        (el) =>
          (words(el.textContent) === match ||
            (el.matches('.ni-sunset .ni-bubble__text') && text.endsWith(` ${el.textContent}`))) &&
          !el.closest('.ni-visually-hidden, [hidden], [aria-hidden="true"], dialog:not([open])') &&
          (el.checkVisibility?.({ visibilityProperty: true }) ?? true),
      );
      // The recap and the already visible goodbye are spoken as one line.
      let remaining = text;
      if (existing) {
        remaining =
          words(existing.textContent) === match
            ? ''
            : text.slice(0, -existing.textContent.length).trimEnd();
      }
      if (existing === marked && modal === dialog && caption.textContent === remaining) return;
      marked?.removeAttribute('data-captioned');
      marked = existing;
      marked?.setAttribute('data-captioned', '');
      caption.hidePopover?.();
      modal = dialog;
      caption.textContent = remaining;
      if (remaining) caption.showPopover?.();
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(screen, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['open', 'hidden', 'aria-hidden'],
    });
    return () => {
      observer.disconnect();
      marked?.removeAttribute('data-captioned');
    };
  }, [text]);
  return <div ref={ref} className="ni-narration" popover="manual" aria-hidden="true" />;
}

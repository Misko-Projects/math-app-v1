// The kit's Sheet (the build sheet's frame) opens its modal on the frame after it shows, not in the
// commit that mounts it (#34): placing a building ended in one long frame with showModal in it.
import { Sheet, UiProvider } from '@number-island/ui';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** jsdom has no showModal/close: record the calls and mark the dialog open or closed. */
function stubDialog() {
  const proto = HTMLDialogElement.prototype as { showModal?: () => void; close?: () => void };
  const had = { showModal: proto.showModal, close: proto.close };
  const shown: number[] = [];
  proto.showModal = function (this: HTMLDialogElement) {
    shown.push(1);
    this.setAttribute('open', '');
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  const restore = () => {
    if (had.showModal) proto.showModal = had.showModal;
    else delete proto.showModal;
    if (had.close) proto.close = had.close;
    else delete proto.close;
  };
  return { shown, restore };
}

function frames() {
  const queued: FrameRequestCallback[] = [];
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    queued.push(cb);
    return queued.length;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    queued[id - 1] = () => {};
  });
  return () =>
    act(() => {
      for (const cb of queued.splice(0)) cb(0);
    });
}

const sheet = (open: boolean) => (
  <UiProvider ageMode="k">
    <Sheet open={open} onClose={() => {}} label="ui.btn.close">
      <p>inside</p>
    </Sheet>
  </UiProvider>
);

describe('<Sheet> opens on the next frame (#34)', () => {
  it('is not modal in the commit that shows it, and is on the next frame', () => {
    const { shown, restore } = stubDialog();
    const runFrames = frames();
    try {
      render(sheet(true));
      const dialog = document.querySelector('dialog') as HTMLDialogElement;
      expect(shown).toHaveLength(0);
      expect(dialog.open).toBe(false);
      runFrames();
      expect(shown).toHaveLength(1);
      expect(dialog.open).toBe(true);
    } finally {
      restore();
    }
  });

  it('closed before its frame, it never opens; closing an open sheet is immediate', () => {
    const { shown, restore } = stubDialog();
    const runFrames = frames();
    try {
      const view = render(sheet(true));
      view.rerender(sheet(false));
      runFrames();
      expect(shown).toHaveLength(0);
      view.rerender(sheet(true));
      runFrames();
      const dialog = document.querySelector('dialog') as HTMLDialogElement;
      expect(dialog.open).toBe(true);
      view.rerender(sheet(false));
      expect(dialog.open).toBe(false);
    } finally {
      restore();
    }
  });
});

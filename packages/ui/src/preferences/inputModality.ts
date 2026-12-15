// How the child last used the tablet: a touch or a mouse press, or a key (#36). A sheet or a card
// that opens moves the focus inside itself, and gives it back to its opener when it closes. After
// a touch the browser may still treat that moved focus as keyboard focus (WebKit does, after
// `showModal()`), and draw a heavy ring round a button nobody chose. `data-input` on the document
// lets the kit's CSS hide focus rings after a touch; the next key shows them again.

let tracked: Document | null = null;

/** Keeps `<html data-input="pointer" | "keyboard">` up to date; once per document. */
export function trackInputModality(doc: Document = document): void {
  if (tracked === doc) return;
  tracked = doc;
  const root = doc.documentElement;
  doc.addEventListener('pointerdown', () => root.setAttribute('data-input', 'pointer'), true);
  doc.addEventListener(
    'keydown',
    (e) => {
      // A modifier on its own (a screenshot, a shortcut) is not moving through the controls.
      if (e.key === 'Meta' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Shift') return;
      root.setAttribute('data-input', 'keyboard');
    },
    true,
  );
}

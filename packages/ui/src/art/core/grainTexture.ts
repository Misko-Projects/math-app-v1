/**
 * Whether an image file can be drawn, shared by every drawing that uses it. An SVG `<image>` whose
 * file does not load shows the browser's broken-image icon, and inside a pattern that icon repeats
 * over the whole shape (#390). So a drawing leaves the image out until the file has loaded and
 * decoded, and shows its plain colour until then, or for good if it never does.
 */
export interface Texture {
  /** True once the file has loaded and decoded. */
  usable: () => boolean;
  /**
   * Calls `onChange` whenever `usable()` changes. Asks for the file if it is not there yet, so a
   * drawing that appears after a failure tries again; a failure by itself never does.
   */
  subscribe: (onChange: () => void) => () => void;
  /** A drawing could not show the file after all. */
  failed: () => void;
}

/** `load` settles when the file is ready to draw, or rejects. */
export function createTexture(load: () => Promise<unknown>): Texture {
  let usable = false;
  let loading = false;
  const drawings = new Set<() => void>();

  const set = (next: boolean) => {
    if (usable === next) return;
    usable = next;
    for (const onChange of [...drawings]) onChange();
  };
  const ask = () => {
    if (usable || loading) return;
    loading = true;
    load().then(
      () => {
        loading = false;
        set(true);
      },
      () => {
        loading = false;
      },
    );
  };

  return {
    usable: () => usable,
    subscribe: (onChange) => {
      drawings.add(onChange);
      ask();
      return () => drawings.delete(onChange);
    },
    failed: () => set(false),
  };
}

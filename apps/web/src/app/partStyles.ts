// A part loaded on demand never shows without its styles (#378; 02 §6b).
//
// The bundler's import helper asks for a part's stylesheet once per address. When that fails it
// rejects that one import, and from then on takes the address for loaded: a workshop whose styles
// failed while the app was idle (`lazyRoutes.ts`) opened later without them, and without an error.
//
// The helper asks `import.meta.resolve` for every address each time a part is loaded. So a
// stylesheet that failed gets a new address here, for the same file: a fragment, which neither the
// server nor the service worker's file list sees. The next load asks for it again, and rejects when
// it fails again, as for any part that cannot load (`moduleReload.ts`).
//
// Removing the failed tag instead is not enough, in Chromium or WebKit. The helper keeps its own
// list of the addresses it has asked for (`seen`), out of reach from here. A failed one stays in
// it, and is passed over before the helper looks at the tags in the page: the part opens without
// its styles.

/**
 * Call it once, before the first part is loaded. `meta` is that of the entry chunk, which holds the
 * helper and this file (02 §6b "One initial file").
 */
export function askAgainForFailedStyles(meta: ImportMeta = import.meta): void {
  /** How often each stylesheet failed, by its address without the fragment. */
  const failures = new Map<string, number>();
  const resolve: ImportMeta['resolve'] =
    meta.resolve ?? ((specifier) => new URL(specifier, meta.url).href);
  meta.resolve = (specifier) => {
    const address = resolve(specifier);
    const failed = failures.get(address);
    return failed ? `${address}#again-${failed}` : address;
  };
  // An `error` event does not bubble, but it is captured on its way to the tag. That comes before
  // the helper hears of it, so whoever loads the part next gets the new address.
  document.addEventListener(
    'error',
    ({ target }) => {
      if (!(target instanceof HTMLLinkElement) || target.rel !== 'stylesheet') return;
      const address = target.href.replace(/#.*/, '');
      failures.set(address, (failures.get(address) ?? 0) + 1);
    },
    true,
  );
}

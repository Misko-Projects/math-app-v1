import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Every place a drag can begin honours the child's motor settings (06 §7, #270). A drag begins in
// one of two ways:
// - through the shared primitive `useDragToTarget` (packages/ui/src/interaction), which reads
//   `tapOnly` and `snapRadiusPx` from `UiProvider` itself; or
// - through a surface's own pointer handling: a pointer-move listener, the kit's
//   `useSurfacePointer` or `useGrabUnderFinger`, or native HTML drag and drop.
// A file of the second kind must read the `tapOnly` preference (so no drag starts in tap-only
// mode), or be listed below with the reason it needs none. A new custom drag surface that does
// neither fails here instead of silently ignoring the setting. Snap distances: see the PR table
// for #270 and `scaledReach` (packages/ui/src/interaction/snap.ts).

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = ['packages/ui/src', 'apps/web/src'];

/** A file that handles pointer moves itself (or native drag and drop). */
const DRAG_START = [
  /addEventListener\(\s*['"]pointermove['"]/,
  /\bonPointerMove\s*[=:]/,
  /\buseSurfacePointer\(/,
  /\buseGrabUnderFinger\(/,
  /\bonDragStart\b/,
  /\sdraggable(?:=\{true\}|="true")/,
];

/** Pointer-move handling that begins no drag of its own, and why. */
const NO_DRAG_OF_ITS_OWN: Record<string, string> = {
  'packages/ui/src/widgets/kit/gridWork.tsx':
    '`useSurfacePointer` itself: every caller passes `drag` from the tap-only setting (checked below).',
  'packages/ui/src/widgets/kit/grab.ts':
    '`useGrabUnderFinger` itself: it only draws a piece its caller picked up; every caller guards on tap-only (checked below).',
  'packages/ui/src/widgets/shape-compose/FillOutline.tsx':
    'follows the finger only during a `useDragToTarget` drag, which never starts in tap-only mode.',
  'packages/ui/src/widgets/shape-compose/PlaceRelative.tsx':
    'follows the finger only during a `useDragToTarget` drag, which never starts in tap-only mode.',
};

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(path));
    else if (
      /\.(ts|tsx)$/.test(entry.name) &&
      !/\.(test|stories|browser\.test)\.tsx?$/.test(entry.name) &&
      !path.includes('test-support')
    )
      out.push(path);
  }
  return out;
}

const files = SOURCES.flatMap(sourceFiles).map((f) => ({
  path: relative(root, join(root, f)).replaceAll('\\', '/'),
  text: readFileSync(join(root, f), 'utf8'),
}));
const dragSurfaces = files.filter((f) => DRAG_START.some((re) => re.test(f.text)));

describe('drag surfaces honour the motor settings (06 §7, #270)', () => {
  it('finds the known custom drag surfaces (the scan still works)', () => {
    const found = dragSurfaces.map((f) => f.path);
    for (const known of [
      'apps/web/src/island/decorate/DecorTray.tsx',
      'packages/ui/src/widgets/fraction-cut/FractionCutWidget.tsx',
      'packages/ui/src/widgets/fraction-line/FractionLineWidget.tsx',
      'packages/ui/src/widgets/pattern-extend/PatternExtendWidget.tsx',
      'packages/ui/src/widgets/rekenrek/RekenrekWidget.tsx',
      'packages/ui/src/widgets/array-build/ArrayBuildWidget.tsx',
      ...Object.keys(NO_DRAG_OF_ITS_OWN),
    ])
      expect(found).toContain(known);
  });

  it('every custom drag surface reads tap-only, or begins no drag of its own', () => {
    const silent = dragSurfaces
      .filter((f) => !(f.path in NO_DRAG_OF_ITS_OWN))
      .filter((f) => !/\btapOnly\b/.test(f.text))
      .map((f) => f.path);
    expect(silent).toEqual([]);
  });

  it('every listed exception still handles pointer moves (no stale entries)', () => {
    const found = new Set(dragSurfaces.map((f) => f.path));
    expect(Object.keys(NO_DRAG_OF_ITS_OWN).filter((p) => !found.has(p))).toEqual([]);
  });

  it('every `useSurfacePointer` caller sets `drag` from tap-only', () => {
    const callers = files.filter(
      (f) => /\buseSurfacePointer\(/.test(f.text) && !f.path.endsWith('kit/gridWork.tsx'),
    );
    expect(callers.length).toBeGreaterThan(0);
    for (const c of callers) expect(c.text, c.path).toMatch(/drag:\s*!\s*[\w.]*tapOnly/);
  });

  it('every `useGrabUnderFinger` start is guarded by tap-only', () => {
    const callers = files.filter(
      (f) => /\.start\(/.test(f.text) && /useGrabUnderFinger\(/.test(f.text),
    );
    expect(callers.length).toBeGreaterThan(0);
    for (const c of callers)
      for (const line of c.text.split('\n').filter((l) => /\bgrab\.start\(/.test(l)))
        expect(line, c.path).toMatch(/!\s*[\w.]*tapOnly/);
  });

  it('a press on a shared-primitive piece never starts a text selection', () => {
    // In tap-only play the drag handler stands aside; without this a mouse press-and-drag selected
    // text and scrolled the page (the e2e parent-motor-settings spec shows it in a real browser).
    const css = readFileSync(join(root, 'packages/ui/src/styles/primitives.css'), 'utf8');
    const rule = /\n\.ni-draggable \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/\buser-select:\s*none;/);
    expect(rule).toMatch(/-webkit-user-select:\s*none;/);
  });
});

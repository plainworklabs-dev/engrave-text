/**
 * Lazy loader for HarfBuzz (harfbuzzjs: HarfBuzz compiled to WebAssembly).
 *
 * HarfBuzz is the reference OpenType shaping engine (used by Chrome, Firefox,
 * Android, and by Inkscape through Pango). It handles Arabic joining,
 * ligatures, contextual alternates, cursive attachment and mark positioning
 * exactly as browsers do. See docs/DECISIONS.md for why it was chosen over
 * opentype.js and fontkit.
 *
 * The module initialises its WASM (~440 KB) with a top-level await when first
 * imported, so we import it dynamically: the page can render before the WASM
 * has downloaded.
 */
export type HarfBuzz = typeof import('harfbuzzjs');

let promise: Promise<HarfBuzz> | undefined;

export function loadHarfBuzz(): Promise<HarfBuzz> {
  promise ??= import('harfbuzzjs');
  return promise;
}

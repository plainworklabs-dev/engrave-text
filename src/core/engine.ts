/**
 * Public entry point of the core: text + font + options -> engraving geometry.
 *
 * Everything in src/core is framework-free and runs in the browser (main
 * thread or a Web Worker) and in Node (tests, scripts/make-kit.ts).
 */
import type { EngraveFont } from './font';
import { buildGeometry, type Geometry, type GeometryOptions } from './geometry';
import { describeMissing, layoutText, type LayoutOptions, type MissingChar, type TextLayout } from './layout';
import { convertDigits, normalizeText, removeArabicMarks, type DigitStyle } from './text';

export interface EngraveOptions extends LayoutOptions, GeometryOptions {
  digits: DigitStyle;
  /** Drop Arabic harakat/tashkeel before shaping. */
  removeMarks: boolean;
}

/**
 * Defaults chosen for ring engraving with MagicART (see docs/DECISIONS.md):
 * 3 mm ink height, 0.005 mm curve tolerance (5 micrometres, invisible next to
 * a 0.1 mm cutter), overlaps merged, no margin (the engraving software
 * positions the drawing itself).
 */
export const DEFAULT_OPTIONS: EngraveOptions = Object.freeze({
  digits: 'keep',
  removeMarks: false,
  align: 'center',
  lineSpacing: 1,
  direction: 'auto',
  sizeMode: 'height',
  size: 3,
  tolerance: 0.005,
  merge: true,
  mirror: false,
  margin: 0,
}) as EngraveOptions;

export interface EngraveResult {
  /** The text actually shaped (after normalisation and digit conversion). */
  text: string;
  layout: TextLayout;
  geometry: Geometry;
  missing: MissingChar[];
  /** Human-readable warnings (English), e.g. missing letters. */
  warnings: string[];
}

export function prepareText(text: string, opts: Pick<EngraveOptions, 'digits' | 'removeMarks'>): string {
  let t = convertDigits(normalizeText(text), opts.digits);
  if (opts.removeMarks) t = removeArabicMarks(t);
  return t;
}

export function engrave(text: string, font: EngraveFont, options: Partial<EngraveOptions> = {}): EngraveResult {
  const opts: EngraveOptions = { ...DEFAULT_OPTIONS, ...options };
  const prepared = prepareText(text, opts);
  const layout = layoutText(prepared, font, opts);
  const geometry = buildGeometry(layout, opts);
  return {
    text: prepared,
    layout,
    geometry,
    missing: layout.missing,
    warnings: describeMissing(layout.missing, prepared),
  };
}

/**
 * Helpers shared by all exporters.
 *
 * HARD RULES for every exported file (see CLAUDE.md, "MagicART lessons"):
 * - ASCII only. No text, labels, metadata or comments in non-Latin scripts.
 *   (Inkscape's DXF export crashed because the Arabic text was hidden in an
 *   aria-label and was read with the wrong Windows code page.)
 * - Decimal point is always "." regardless of the user's locale.
 * - No exponent notation (1e-7) and no "-0".
 * - Deterministic output, so golden files can test it.
 */

/** Formats a number with at most `decimals` decimals, always with a ".": 2 -> "2.0", 1.25 -> "1.25". */
export function fmt(n: number, decimals = 4): string {
  if (!Number.isFinite(n)) throw new Error(`Cannot export non-finite number ${n}`);
  const p = 10 ** decimals;
  let r = Math.round(n * p) / p;
  if (r === 0) r = 0; // turns -0 into 0
  let s = r.toFixed(decimals); // toFixed never uses exponents for |n| < 1e21 and is locale-independent
  s = s.replace(/0+$/, '');
  if (s.endsWith('.')) s += '0';
  return s;
}

/** Like {@link fmt} but without a forced ".0" for whole numbers (SVG, PDF). */
export function fmtShort(n: number, decimals = 4): string {
  const s = fmt(n, decimals);
  return s.endsWith('.0') ? s.slice(0, -2) : s;
}

/** Throws if `s` contains anything other than printable ASCII, CR, LF or TAB. */
export function assertAscii(s: string, what: string): string {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c > 0x7e || (c < 0x20 && c !== 0x0a && c !== 0x0d && c !== 0x09)) {
      throw new Error(`${what} output contains a non-ASCII character (code ${c}) at offset ${i}`);
    }
  }
  return s;
}

/** Keeps only [a-z0-9-] so file names are always ASCII and safe on every OS. */
export function asciiSlug(s: string): string {
  return (
    s
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'font'
  );
}

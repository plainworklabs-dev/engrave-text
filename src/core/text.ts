/**
 * Text preparation before shaping: normalisation and digit-style conversion.
 */

/**
 * Digit styles the user can choose.
 * - keep:    leave digits exactly as typed
 * - western: 0123456789                (U+0030..U+0039)
 * - arabic:  ٠١٢٣٤٥٦٧٨٩                (Arabic-Indic, U+0660..U+0669)
 * - persian: ۰۱۲۳۴۵۶۷۸۹                (Extended Arabic-Indic / Eastern Arabic, U+06F0..U+06F9)
 */
export type DigitStyle = 'keep' | 'western' | 'arabic' | 'persian';

export const DIGIT_STYLES: readonly DigitStyle[] = ['keep', 'western', 'arabic', 'persian'];

const ZERO: Record<Exclude<DigitStyle, 'keep'>, number> = {
  western: 0x30,
  arabic: 0x660,
  persian: 0x6f0,
};

/** Returns 0-9 if `cp` is a digit in any supported style, otherwise -1. */
export function digitValue(cp: number): number {
  if (cp >= 0x30 && cp <= 0x39) return cp - 0x30;
  if (cp >= 0x660 && cp <= 0x669) return cp - 0x660;
  if (cp >= 0x6f0 && cp <= 0x6f9) return cp - 0x6f0;
  return -1;
}

/** Converts every supported digit in `text` to `style`. */
export function convertDigits(text: string, style: DigitStyle): string {
  if (style === 'keep') return text;
  const zero = ZERO[style];
  let out = '';
  for (const ch of text) {
    const d = digitValue(ch.codePointAt(0)!);
    out += d >= 0 ? String.fromCodePoint(zero + d) : ch;
  }
  return out;
}

/**
 * Normalises user input:
 * - Unicode NFC (so composed/decomposed input shapes the same)
 * - CRLF / CR to LF
 * - tabs to spaces
 */
export function normalizeText(text: string): string {
  return text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
}

/**
 * Removes Arabic harakat/tashkeel (short vowels, shadda, sukun, tanwin,
 * superscript alef, Quranic marks). Tiny engravings often look cleaner without them.
 */
export function removeArabicMarks(text: string): string {
  return text.replace(/[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۤۧۨ-ۭ]/g, '');
}

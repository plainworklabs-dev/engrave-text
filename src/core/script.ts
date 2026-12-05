/**
 * Unicode script detection, used to split a line into runs that each go to
 * HarfBuzz with one script (HarfBuzz picks its shaper, e.g. the Arabic
 * joining shaper, from the run's script).
 *
 * Uses the JS regex Unicode property escapes (`\p{Script=...}`), so no
 * Unicode data tables need to be shipped.
 */

/** ISO 15924 tags for "Common" (digits, punctuation, spaces) and "Inherited" (combining marks). */
export const COMMON = 'Zyyy';
export const INHERITED = 'Zinh';
export const UNKNOWN = 'Zzzz';

/** Scripts we recognise explicitly; anything else maps to {@link UNKNOWN}. */
const SCRIPTS: ReadonlyArray<readonly [tag: string, name: string, re: RegExp]> = [
  ['Arab', 'Arabic', /\p{Script=Arabic}/u],
  ['Hebr', 'Hebrew', /\p{Script=Hebrew}/u],
  ['Latn', 'Latin', /\p{Script=Latin}/u],
  ['Grek', 'Greek', /\p{Script=Greek}/u],
  ['Cyrl', 'Cyrillic', /\p{Script=Cyrillic}/u],
  ['Armn', 'Armenian', /\p{Script=Armenian}/u],
  ['Syrc', 'Syriac', /\p{Script=Syriac}/u],
  ['Thaa', 'Thaana', /\p{Script=Thaana}/u],
  ['Geor', 'Georgian', /\p{Script=Georgian}/u],
  ['Deva', 'Devanagari', /\p{Script=Devanagari}/u],
  ['Thai', 'Thai', /\p{Script=Thai}/u],
  ['Hani', 'Han', /\p{Script=Han}/u],
  ['Hira', 'Hiragana', /\p{Script=Hiragana}/u],
  ['Kana', 'Katakana', /\p{Script=Katakana}/u],
  ['Hang', 'Hangul', /\p{Script=Hangul}/u],
  ['Ethi', 'Ethiopic', /\p{Script=Ethiopic}/u],
];
const COMMON_RE = /\p{Script=Common}/u;
const INHERITED_RE = /\p{Script=Inherited}/u;

const cache = new Map<number, string>();

/** ISO 15924 script tag of a code point (Common/Inherited included). */
export function scriptOf(cp: number): string {
  let tag = cache.get(cp);
  if (tag !== undefined) return tag;
  const ch = String.fromCodePoint(cp);
  tag = UNKNOWN;
  if (COMMON_RE.test(ch)) tag = COMMON;
  else if (INHERITED_RE.test(ch)) tag = INHERITED;
  else {
    for (const [t, , re] of SCRIPTS) {
      if (re.test(ch)) {
        tag = t;
        break;
      }
    }
  }
  cache.set(cp, tag);
  return tag;
}

/** Human-readable English script name for a tag (for warnings). */
export function scriptName(tag: string): string {
  for (const [t, name] of SCRIPTS) if (t === tag) return name;
  if (tag === COMMON) return 'Common';
  if (tag === INHERITED) return 'Inherited';
  return 'Other';
}

/** True for scripts that are written right-to-left. */
export function isRtlScript(tag: string): boolean {
  return tag === 'Arab' || tag === 'Hebr' || tag === 'Syrc' || tag === 'Thaa';
}

/**
 * The script with the most letters in `text` (Common/Inherited ignored), or
 * null if there are no letters. Ties go to the script that appears first.
 * Used to open the matching tab of the font picker.
 */
export function dominantScript(text: string): string | null {
  const counts = new Map<string, number>();
  for (const ch of text) {
    const tag = scriptOf(ch.codePointAt(0)!);
    if (tag === COMMON || tag === INHERITED || tag === UNKNOWN) continue;
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  let best: string | null = null;
  for (const [tag, n] of counts) if (best === null || n > counts.get(best)!) best = tag;
  return best;
}

/**
 * Resolves a script tag for every UTF-16 index of `text`:
 * Inherited marks take the script of the previous character; Common
 * characters take the previous real script, or else the next one.
 */
export function resolveScripts(text: string): string[] {
  const n = text.length;
  const raw: string[] = new Array<string>(n);
  for (let i = 0; i < n; ) {
    const cp = text.codePointAt(i)!;
    const len = cp > 0xffff ? 2 : 1;
    const tag = scriptOf(cp);
    for (let k = 0; k < len; k++) raw[i + k] = tag;
    i += len;
  }
  // Forward pass: Inherited and Common take the last real script seen.
  const out = raw.slice();
  let last: string | null = null;
  for (let i = 0; i < n; i++) {
    const t = out[i]!;
    if (t === COMMON || t === INHERITED) {
      if (last) out[i] = last;
    } else last = t;
  }
  // Backward pass: leading Common/Inherited take the first real script.
  let next: string | null = null;
  for (let i = n - 1; i >= 0; i--) {
    const t = out[i]!;
    if (t === COMMON || t === INHERITED) {
      if (next) out[i] = next;
    } else next = t;
  }
  return out;
}

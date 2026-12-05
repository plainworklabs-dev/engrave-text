import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadFont, type EngraveFont } from '../src/core/font';

const FONTS_DIR = fileURLToPath(new URL('../public/fonts/', import.meta.url));

const cache = new Map<string, Promise<EngraveFont>>();

/** Loads a bundled font by its path under public/fonts, e.g. "aref-ruqaa/ArefRuqaa-Regular.ttf". */
export function testFont(relPath: string, key = relPath.split('/')[0]!): Promise<EngraveFont> {
  let p = cache.get(relPath);
  if (!p) {
    p = readFile(FONTS_DIR + relPath).then((bytes) => loadFont(bytes, { key }));
    cache.set(relPath, p);
  }
  return p;
}

export const RUQAA = 'aref-ruqaa/ArefRuqaa-Regular.ttf';
export const AMIRI = 'amiri/Amiri-Regular.ttf';

/** Sample texts used across tests (generic phrases, no personal names). */
export const SAMPLES = {
  /** "Love forever" */
  loveForever: 'حب إلى الأبد',
  /** "In the name of God" style phrase with many joins */
  joins: 'بسم الله',
  /** Arabic word + Western digits */
  arabicWithYear: 'مبروك 2025',
  /** With harakat (marks) */
  withMarks: 'مُبَارَك',
} as const;

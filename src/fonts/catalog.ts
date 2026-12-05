/**
 * Bundled fonts. Every font here MUST be under the SIL Open Font License (or
 * another licence that allows redistribution), and its licence file MUST sit
 * next to it in public/fonts/<folder>/. Never add paid or unclear-licence
 * fonts: users can load those themselves (they never leave their browser).
 *
 * How to add a font: see docs/FONTS.md.
 */
import { loadFont, type EngraveFont } from '../core/font';

export interface BundledFont {
  /** Stable ASCII id; also used in exported file names. */
  key: string;
  /** Name shown in the picker. */
  label: string;
  /** Short style description shown in the picker. */
  style: string;
  /** Scripts the font covers (ISO 15924), used to suggest fonts. */
  scripts: string[];
  /** Path under public/ */
  file: string;
  /** Licence file under public/ */
  license: string;
}

export const BUNDLED_FONTS: readonly BundledFont[] = [
  {
    key: 'aref-ruqaa',
    label: 'Aref Ruqaa',
    style: 'Arabic Ruqaa calligraphy',
    scripts: ['Arab', 'Latn'],
    file: 'fonts/aref-ruqaa/ArefRuqaa-Regular.ttf',
    license: 'fonts/aref-ruqaa/OFL.txt',
  },
  {
    key: 'aref-ruqaa-bold',
    label: 'Aref Ruqaa Bold',
    style: 'Arabic Ruqaa calligraphy, bold',
    scripts: ['Arab', 'Latn'],
    file: 'fonts/aref-ruqaa/ArefRuqaa-Bold.ttf',
    license: 'fonts/aref-ruqaa/OFL.txt',
  },
  {
    key: 'amiri',
    label: 'Amiri',
    style: 'Arabic Naskh, classic book style',
    scripts: ['Arab', 'Latn'],
    file: 'fonts/amiri/Amiri-Regular.ttf',
    license: 'fonts/amiri/OFL.txt',
  },
  {
    key: 'amiri-bold',
    label: 'Amiri Bold',
    style: 'Arabic Naskh, bold',
    scripts: ['Arab', 'Latn'],
    file: 'fonts/amiri/Amiri-Bold.ttf',
    license: 'fonts/amiri/OFL.txt',
  },
];

/** Public URL of a file under public/, relative to the page (works under any sub-path). */
export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`;
}

const loaded = new Map<string, Promise<EngraveFont>>();

/** Downloads (once) and loads a bundled font. Cached for the session; the service worker caches it across visits. */
export function loadBundledFont(font: BundledFont): Promise<EngraveFont> {
  let p = loaded.get(font.key);
  if (!p) {
    p = fetch(assetUrl(font.file))
      .then((r) => {
        if (!r.ok) throw new Error(`Could not download the font ${font.label} (HTTP ${r.status}).`);
        return r.arrayBuffer();
      })
      .then((bytes) => loadFont(bytes, { key: font.key, family: font.label }));
    p.catch(() => loaded.delete(font.key)); // allow a retry after a network error
    loaded.set(font.key, p);
  }
  return p;
}

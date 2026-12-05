/**
 * Bundled fonts, grouped for the picker (Arabic / Hebrew / English).
 *
 * Every font here MUST be under the SIL Open Font License (or another licence
 * that allows redistribution), and its licence file MUST sit next to it in
 * public/fonts/<id>/. Never add paid or unclear-licence fonts: users can load
 * those themselves with "My fonts" (they never leave their browser).
 *
 * Each family lists its files. A static file has one weight; a variable file
 * covers a weight range and the picker offers the standard weights inside it
 * (from Light up; thinner weights are too fine to engrave). tests/catalog.test.ts
 * checks every entry against the real font files.
 *
 * How to add a font: see docs/FONTS.md.
 */
import { loadFont, type EngraveFont } from '../core/font';

export type FontGroup = 'arabic' | 'hebrew' | 'english';

export const FONT_GROUPS: readonly { id: FontGroup; label: string; script: string }[] = [
  { id: 'arabic', label: 'Arabic', script: 'Arab' },
  { id: 'hebrew', label: 'Hebrew', script: 'Hebr' },
  { id: 'english', label: 'English', script: 'Latn' },
];

export interface FontFile {
  /** Path under public/ */
  file: string;
  /** Static weight (e.g. 400), or the [min, max] wght range of a variable font. */
  weight: number | readonly [number, number];
  italic?: boolean;
}

export interface FontFamily {
  /** Stable ASCII id; also the folder name and the start of exported file names. */
  id: string;
  /** Name shown in the picker. */
  name: string;
  /** Short style description shown in the picker. */
  style: string;
  /** Picker tabs the family appears in (first = main one). */
  groups: readonly FontGroup[];
  /** Licence file under public/ */
  license: string;
  files: readonly FontFile[];
}

const f = (id: string, name: string, style: string, groups: FontGroup[], files: [string, FontFile['weight'], boolean?][]): FontFamily => ({
  id,
  name,
  style,
  groups,
  license: `fonts/${id}/OFL.txt`,
  files: files.map(([file, weight, italic]) => ({ file: `fonts/${id}/${file}`, weight, ...(italic ? { italic } : {}) })),
});

export const FONT_FAMILIES: readonly FontFamily[] = [
  // Arabic
  f('aref-ruqaa', 'Aref Ruqaa', 'Ruqaa calligraphy', ['arabic'], [['ArefRuqaa-Regular.ttf', 400], ['ArefRuqaa-Bold.ttf', 700]]),
  f('amiri', 'Amiri', 'Naskh, classic book style', ['arabic'], [['Amiri-Regular.ttf', 400], ['Amiri-Bold.ttf', 700]]),
  f('noto-naskh-arabic', 'Noto Naskh Arabic', 'Naskh, clear and simple', ['arabic'], [['NotoNaskhArabic-Variable.ttf', [400, 700]]]),
  f('mirza', 'Mirza', 'Naskh, elegant display', ['arabic'], [['Mirza-Regular.ttf', 400], ['Mirza-Bold.ttf', 700]]),
  f('noto-nastaliq-urdu', 'Noto Nastaliq', 'Nastaliq (Persian calligraphy)', ['arabic'], [['NotoNastaliqUrdu-Variable.ttf', [400, 700]]]),
  f('reem-kufi', 'Reem Kufi', 'Kufi, geometric', ['arabic'], [['ReemKufi-Variable.ttf', [400, 700]]]),
  f('qahiri', 'Qahiri', 'Kufi, Fatimid style', ['arabic'], [['Qahiri-Regular.ttf', 400]]),
  f('el-messiri', 'El Messiri', 'Modern, rounded', ['arabic'], [['ElMessiri-Variable.ttf', [400, 700]]]),
  f('cairo', 'Cairo', 'Modern sans', ['arabic'], [['Cairo-Variable.ttf', [200, 1000]]]),
  f('lemonada', 'Lemonada', 'Playful, rounded', ['arabic'], [['Lemonada-Variable.ttf', [300, 700]]]),
  f('katibeh', 'Katibeh', 'Calligraphic display', ['arabic'], [['Katibeh-Regular.ttf', 400]]),
  f('rakkas', 'Rakkas', 'Bold display', ['arabic'], [['Rakkas-Regular.ttf', 400]]),
  // Hebrew
  f('frank-ruhl-libre', 'Frank Ruhl Libre', 'Classic serif', ['hebrew'], [['FrankRuhlLibre-Variable.ttf', [300, 900]]]),
  f('david-libre', 'David Libre', 'Serif (David)', ['hebrew'], [['DavidLibre-Regular.ttf', 400], ['DavidLibre-Medium.ttf', 500], ['DavidLibre-Bold.ttf', 700]]),
  f('noto-serif-hebrew', 'Noto Serif Hebrew', 'Serif, clear', ['hebrew'], [['NotoSerifHebrew-Variable.ttf', [100, 900]]]),
  f('bona-nova', 'Bona Nova', 'Elegant serif (Hebrew, Latin)', ['hebrew', 'english'], [['BonaNova-Regular.ttf', 400], ['BonaNova-Bold.ttf', 700], ['BonaNova-Italic.ttf', 400, true]]),
  f('bellefair', 'Bellefair', 'Elegant, high contrast', ['hebrew'], [['Bellefair-Regular.ttf', 400]]),
  f('suez-one', 'Suez One', 'Bold serif display', ['hebrew'], [['SuezOne-Regular.ttf', 400]]),
  f('heebo', 'Heebo', 'Modern sans', ['hebrew'], [['Heebo-Variable.ttf', [100, 900]]]),
  f('assistant', 'Assistant', 'Sans, light and clean', ['hebrew'], [['Assistant-Variable.ttf', [200, 800]]]),
  f('rubik', 'Rubik', 'Rounded sans (Hebrew, Arabic, Latin)', ['hebrew', 'arabic', 'english'], [['Rubik-Variable.ttf', [300, 900]]]),
  f('secular-one', 'Secular One', 'Bold sans display', ['hebrew'], [['SecularOne-Regular.ttf', 400]]),
  f('karantina', 'Karantina', 'Condensed display', ['hebrew'], [['Karantina-Light.ttf', 300], ['Karantina-Regular.ttf', 400], ['Karantina-Bold.ttf', 700]]),
  f('amatic-sc', 'Amatic SC', 'Hand-drawn, tall (Hebrew, Latin)', ['hebrew', 'english'], [['AmaticSC-Regular.ttf', 400], ['AmaticSC-Bold.ttf', 700]]),
  f('gveret-levin', 'Gveret Levin', 'Handwriting', ['hebrew'], [['GveretLevin-Regular.ttf', 400]]),
  // English
  f('great-vibes', 'Great Vibes', 'Flowing script', ['english'], [['GreatVibes-Regular.ttf', 400]]),
  f('pinyon-script', 'Pinyon Script', 'Formal copperplate script', ['english'], [['PinyonScript-Regular.ttf', 400]]),
  f('alex-brush', 'Alex Brush', 'Brush script', ['english'], [['AlexBrush-Regular.ttf', 400]]),
  f('allura', 'Allura', 'Elegant script', ['english'], [['Allura-Regular.ttf', 400]]),
  f('parisienne', 'Parisienne', 'Casual script', ['english'], [['Parisienne-Regular.ttf', 400]]),
  f('italianno', 'Italianno', 'Italic calligraphy', ['english'], [['Italianno-Regular.ttf', 400]]),
  f('petit-formal-script', 'Petit Formal Script', 'Formal script, sturdy', ['english'], [['PetitFormalScript-Regular.ttf', 400]]),
  f('dancing-script', 'Dancing Script', 'Lively script', ['english'], [['DancingScript-Variable.ttf', [400, 700]]]),
  f('sacramento', 'Sacramento', 'Monoline script', ['english'], [['Sacramento-Regular.ttf', 400]]),
  f('cinzel', 'Cinzel', 'Engraved Roman capitals', ['english'], [['Cinzel-Variable.ttf', [400, 900]]]),
  f('cinzel-decorative', 'Cinzel Decorative', 'Decorative capitals', ['english'], [['CinzelDecorative-Regular.ttf', 400], ['CinzelDecorative-Bold.ttf', 700], ['CinzelDecorative-Black.ttf', 900]]),
  f('cormorant-garamond', 'Cormorant Garamond', 'Classic serif', ['english'], [['CormorantGaramond-Variable.ttf', [300, 700]], ['CormorantGaramond-Italic-Variable.ttf', [300, 700], true]]),
  f('playfair-display', 'Playfair Display', 'High-contrast serif', ['english'], [['PlayfairDisplay-Variable.ttf', [400, 900]], ['PlayfairDisplay-Italic-Variable.ttf', [400, 900], true]]),
  f('montserrat', 'Montserrat', 'Geometric sans', ['english'], [['Montserrat-Variable.ttf', [100, 900]]]),
  f('josefin-sans', 'Josefin Sans', 'Elegant geometric sans', ['english'], [['JosefinSans-Variable.ttf', [100, 700]]]),
];

export const DEFAULT_FONT_KEY = 'aref-ruqaa';

const WEIGHT_NAMES: Record<number, string> = {
  100: 'Thin',
  200: 'ExtraLight',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
  900: 'Black',
  1000: 'ExtraBlack',
};

/** The lightest weight offered for variable fonts: thinner strokes are too fine to engrave. */
export const MIN_OFFERED_WEIGHT = 300;

export function weightName(weight: number): string {
  return WEIGHT_NAMES[weight] ?? String(weight);
}

export function styleLabel(weight: number, italic: boolean): string {
  if (!italic) return weightName(weight);
  return weight === 400 ? 'Italic' : `${weightName(weight)} Italic`;
}

/** Standard weights (100 steps) offered for a variable wght range. */
export function weightStops(min: number, max: number): number[] {
  const stops: number[] = [];
  for (let w = 100; w <= 1000; w += 100) if (w >= Math.max(min, MIN_OFFERED_WEIGHT) && w <= max) stops.push(w);
  return stops.length > 0 ? stops : [Math.min(max, Math.max(min, 400))];
}

/** One choosable style of a family: a file plus (for variable fonts) a weight. */
export interface FontStyle {
  /** Unique ASCII key, e.g. "cairo" (Regular) or "cairo-bold"; used in settings and file names. */
  key: string;
  label: string;
  weight: number;
  italic: boolean;
  file: string;
  /** Variation settings for variable files. */
  variations?: Record<string, number>;
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** All styles of a family, upright first, then by weight. */
export function familyStyles(family: FontFamily): FontStyle[] {
  const styles: FontStyle[] = [];
  for (const file of family.files) {
    const italic = file.italic ?? false;
    const variable = typeof file.weight !== 'number';
    const weights = typeof file.weight === 'number' ? [file.weight] : weightStops(file.weight[0], file.weight[1]);
    for (const weight of weights) {
      const label = styleLabel(weight, italic);
      styles.push({
        key: weight === 400 && !italic ? family.id : `${family.id}-${slug(label)}`,
        label,
        weight,
        italic,
        file: file.file,
        ...(variable ? { variations: { wght: weight } } : {}),
      });
    }
  }
  return styles.sort((a, b) => Number(a.italic) - Number(b.italic) || a.weight - b.weight);
}

/** The style shown by default: upright, closest to Regular (400). */
export function defaultStyle(styles: readonly FontStyle[]): FontStyle {
  const upright = styles.filter((s) => !s.italic);
  const pool = upright.length > 0 ? upright : styles;
  return pool.reduce((best, s) => (Math.abs(s.weight - 400) < Math.abs(best.weight - 400) ? s : best), pool[0]!);
}

const STYLE_INDEX = new Map<string, { family: FontFamily; style: FontStyle }>();
for (const family of FONT_FAMILIES) {
  for (const style of familyStyles(family)) STYLE_INDEX.set(style.key, { family, style });
}

/** Looks up a bundled style by key (e.g. from saved settings). */
export function findBundledStyle(key: string): { family: FontFamily; style: FontStyle } | undefined {
  return STYLE_INDEX.get(key);
}

/** Public URL of a file under public/, relative to the page (works under any sub-path). */
export function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`;
}

const fileBytes = new Map<string, Promise<ArrayBuffer>>();
const loaded = new Map<string, Promise<EngraveFont>>();

function fetchFontFile(path: string, familyName: string): Promise<ArrayBuffer> {
  let p = fileBytes.get(path);
  if (!p) {
    p = fetch(assetUrl(path)).then((r) => {
      if (!r.ok) throw new Error(`Could not download the font ${familyName} (HTTP ${r.status}). Check the internet connection and try again.`);
      return r.arrayBuffer();
    });
    p.catch(() => fileBytes.delete(path)); // allow a retry after a network error
    fileBytes.set(path, p);
  }
  return p;
}

/** Downloads (once per file) and loads one style of a bundled family. Cached for the session. */
export function loadBundledStyle(family: FontFamily, style: FontStyle): Promise<EngraveFont> {
  let p = loaded.get(style.key);
  if (!p) {
    // HarfBuzz copies the bytes into its own memory, so one download serves every weight of a file.
    p = fetchFontFile(style.file, family.name).then((bytes) =>
      loadFont(bytes, { key: style.key, family: family.name, ...(style.variations ? { variations: style.variations } : {}) }),
    );
    p.catch(() => loaded.delete(style.key));
    loaded.set(style.key, p);
  }
  return p;
}

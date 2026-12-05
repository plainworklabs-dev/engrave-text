/**
 * Font loading: bytes -> a HarfBuzz face/font plus cached glyph outlines.
 *
 * Fonts come from the bundled set (public/fonts) or from the user's computer.
 * They are only ever held in the browser (memory, and IndexedDB for "My fonts"):
 * never uploaded anywhere.
 *
 * Variable fonts: one file holds a range of weights (and sometimes widths).
 * `variations` picks a point in that range (e.g. { wght: 700 } for Bold).
 * Shaping (advances, mark positions) and outlines both use that point, and the
 * outline cache belongs to one EngraveFont, so each weight is a separate
 * EngraveFont.
 */
import type { Face, Font } from 'harfbuzzjs';
import { loadHarfBuzz, type HarfBuzz } from './hb';
import { commandsBBox } from './outline';
import type { BBox, PathCmd } from './types';
import { decodeWoff, sniffFontContainer } from './woff';

export type FontLoadErrorCode = 'unsupported-format' | 'woff2-not-supported' | 'invalid-font';

export class FontLoadError extends Error {
  constructor(
    readonly code: FontLoadErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'FontLoadError';
  }
}

export interface GlyphOutline {
  /** Outline commands in font units (y up). */
  cmds: PathCmd[];
  /** Exact ink bounds in font units, or null for empty glyphs (e.g. space). */
  bbox: BBox | null;
}

/** A variation axis of a variable font (user-scale values, e.g. wght 100..900). */
export interface FontAxis {
  tag: string;
  min: number;
  default: number;
  max: number;
}

export interface EngraveFont {
  /** Stable identifier (ASCII), e.g. "aref-ruqaa-regular". Used in file names. */
  readonly key: string;
  /** Display name. May be non-ASCII; never written into output files. */
  readonly family: string;
  /** Style name from the font itself, e.g. "Bold" (may be empty). */
  readonly subfamily: string;
  readonly hb: HarfBuzz;
  readonly face: Face;
  readonly font: Font;
  /** Units per em. */
  readonly upem: number;
  /** Horizontal line metrics in font units (descender is negative). */
  readonly ascender: number;
  readonly descender: number;
  readonly lineGap: number;
  /** Code points the font maps to glyphs (its cmap). */
  readonly unicodes: ReadonlySet<number>;
  /** Variation axes (empty for static fonts). Hidden axes are left out. */
  readonly axes: readonly FontAxis[];
  /** The variation settings actually applied (clamped to the axes' ranges). */
  readonly variations: Readonly<Record<string, number>>;
  /** Outline of a glyph, cached. */
  outline(gid: number): GlyphOutline;
}

export interface LoadFontOptions {
  key: string;
  /** Display name; defaults to the font's own family name. */
  family?: string;
  /** Face index inside a TrueType Collection (.ttc). */
  index?: number;
  /** Variable-font settings, e.g. { wght: 700 }. Unknown axes are ignored. */
  variations?: Record<string, number>;
}

/** Converts any supported container (TTF/OTF/TTC/WOFF) to raw sfnt bytes. */
export async function toSfnt(data: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  switch (sniffFontContainer(bytes)) {
    case 'ttf':
    case 'otf':
    case 'ttc':
      return bytes;
    case 'woff':
      return decodeWoff(bytes);
    case 'woff2':
      throw new FontLoadError(
        'woff2-not-supported',
        'WOFF2 fonts (.woff2, made for websites) are not supported. Please use the TTF or OTF version of this font.',
      );
    default:
      throw new FontLoadError('unsupported-format', 'This file is not a font we can read (expected TTF, OTF, TTC or WOFF).');
  }
}

/**
 * Number of fonts in a file: the count from a TrueType Collection header
 * ("ttcf", numFonts at byte 8), or 1 for a single font.
 */
export function fontCountInFile(bytes: Uint8Array): number {
  if (sniffFontContainer(bytes) !== 'ttc' || bytes.length < 12) return 1;
  const n = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(8);
  return n > 0 && n < 1000 ? n : 1;
}

function readName(face: Face, ids: number[]): string {
  for (const id of ids) {
    try {
      const name = face.getName(id, 'en').trim();
      if (name) return name;
    } catch {
      // name not present in this language; try the next id
    }
  }
  return '';
}

export async function loadFont(data: ArrayBuffer | Uint8Array, opts: LoadFontOptions): Promise<EngraveFont> {
  const hb = await loadHarfBuzz();
  const sfnt = await toSfnt(data);
  const count = fontCountInFile(sfnt);
  const index = opts.index ?? 0;
  if (index < 0 || index >= count) {
    throw new FontLoadError('invalid-font', `This font collection has ${count} fonts; font number ${index + 1} does not exist.`);
  }
  const face = new hb.Face(new hb.Blob(sfnt), index);
  const upem = face.upem;
  if (!upem) throw new FontLoadError('invalid-font', 'This font file appears to be damaged (no units-per-em).');

  const axes: FontAxis[] = Object.values(face.getAxisInfos())
    .filter((a) => (a.flags & 1) === 0)
    .map((a) => ({ tag: a.tag, min: a.min, default: a.default, max: a.max }));

  const variations: Record<string, number> = {};
  for (const [tag, value] of Object.entries(opts.variations ?? {})) {
    const axis = axes.find((a) => a.tag === tag);
    if (axis) variations[tag] = Math.min(axis.max, Math.max(axis.min, value));
  }

  const font = new hb.Font(face);
  if (Object.keys(variations).length > 0) {
    font.setVariations(Object.entries(variations).map(([tag, value]) => new hb.Variation(tag, value)));
  }
  const extents = font.hExtents();
  const unicodes = new Set(face.collectUnicodes());
  if (unicodes.size === 0) throw new FontLoadError('invalid-font', 'This font has no character map, so it cannot be used for text.');

  // 16/17 = typographic family/subfamily; 1/2 = legacy family/subfamily.
  const family = opts.family || readName(face, [16, 1]) || opts.key;
  const subfamily = readName(face, [17, 2]);

  const outlines = new Map<number, GlyphOutline>();
  return {
    key: opts.key,
    family,
    subfamily,
    hb,
    face,
    font,
    upem,
    ascender: extents.ascender,
    descender: extents.descender,
    lineGap: extents.lineGap,
    unicodes,
    axes,
    variations,
    outline(gid: number): GlyphOutline {
      let o = outlines.get(gid);
      if (!o) {
        const cmds = font.glyphToJson(gid) as PathCmd[];
        o = { cmds, bbox: commandsBBox(cmds) };
        outlines.set(gid, o);
      }
      return o;
    },
  };
}

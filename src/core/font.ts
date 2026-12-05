/**
 * Font loading: bytes -> a HarfBuzz face/font plus cached glyph outlines.
 *
 * Fonts come from the bundled set (public/fonts) or from the user's computer.
 * They are only ever held in memory in the browser: never uploaded anywhere.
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

export interface EngraveFont {
  /** Stable identifier (ASCII), e.g. "aref-ruqaa-regular". Used in file names. */
  readonly key: string;
  /** Display name. May be non-ASCII; never written into output files. */
  readonly family: string;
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
  /** Outline of a glyph, cached. */
  outline(gid: number): GlyphOutline;
}

export interface LoadFontOptions {
  key: string;
  /** Display name; defaults to the font's own family name. */
  family?: string;
  /** Face index inside a TrueType Collection (.ttc). */
  index?: number;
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
      throw new FontLoadError('woff2-not-supported', 'WOFF2 fonts are not supported yet. Please use the TTF or OTF version of this font.');
    default:
      throw new FontLoadError('unsupported-format', 'This file is not a font we can read (expected TTF, OTF, TTC or WOFF).');
  }
}

export async function loadFont(data: ArrayBuffer | Uint8Array, opts: LoadFontOptions): Promise<EngraveFont> {
  const hb = await loadHarfBuzz();
  const sfnt = await toSfnt(data);
  const face = new hb.Face(new hb.Blob(sfnt), opts.index ?? 0);
  const upem = face.upem;
  if (!upem) throw new FontLoadError('invalid-font', 'This font file appears to be damaged (no units-per-em).');
  const font = new hb.Font(face);
  const extents = font.hExtents();
  const unicodes = new Set(face.collectUnicodes());
  if (unicodes.size === 0) throw new FontLoadError('invalid-font', 'This font has no character map, so it cannot be used for text.');

  let family = opts.family;
  if (!family) {
    try {
      family = face.getName(16, 'en') || face.getName(1, 'en') || opts.key;
    } catch {
      family = opts.key;
    }
  }

  const outlines = new Map<number, GlyphOutline>();
  return {
    key: opts.key,
    family,
    hb,
    face,
    font,
    upem,
    ascender: extents.ascender,
    descender: extents.descender,
    lineGap: extents.lineGap,
    unicodes,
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

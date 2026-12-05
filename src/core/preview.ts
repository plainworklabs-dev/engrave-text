/**
 * Fast vector preview of text in a font, for the font picker.
 *
 * Unlike buildGeometry() this keeps the curves and does not merge overlaps:
 * the SVG fill rule "nonzero" already paints overlapping pieces correctly, so
 * the picture is identical and much cheaper to make (no flattening, no union).
 * The shapes come from the same shaping (layoutText) as the exported file.
 *
 * Units: 1 em = 1000, y pointing down (SVG), origin at the ink's top-left.
 */
import type { EngraveFont } from './font';
import { layoutInkBBox } from './geometry';
import { layoutText, type LayoutOptions, type MissingChar } from './layout';

export interface TextPreview {
  /** SVG path data. */
  d: string;
  width: number;
  height: number;
  missing: MissingChar[];
}

const UNITS_PER_EM = 1000;

function num(n: number): string {
  const r = Math.round(n * 10) / 10;
  return Object.is(r, -0) ? '0' : String(r);
}

/** When nothing visible is drawn (empty text, or only missing letters), `d` is empty and the size is 0. */
export function textPreview(text: string, font: EngraveFont, opts: LayoutOptions): TextPreview {
  const layout = layoutText(text, font, opts);
  const ink = layoutInkBBox(layout);
  if (!ink) return { d: '', width: 0, height: 0, missing: layout.missing };
  const parts: string[] = [];
  for (const g of layout.glyphs) {
    const k = UNITS_PER_EM / g.font.upem;
    const ox = (g.x - ink.minX) * UNITS_PER_EM;
    const oy = (ink.maxY - g.y) * UNITS_PER_EM;
    const X = (x: number) => num(ox + x * k);
    const Y = (y: number) => num(oy - y * k);
    for (const c of g.font.outline(g.gid).cmds) {
      const v = c.values;
      switch (c.type) {
        case 'M':
        case 'L':
          parts.push(`${c.type}${X(v[0]!)} ${Y(v[1]!)}`);
          break;
        case 'Q':
          parts.push(`Q${X(v[0]!)} ${Y(v[1]!)} ${X(v[2]!)} ${Y(v[3]!)}`);
          break;
        case 'C':
          parts.push(`C${X(v[0]!)} ${Y(v[1]!)} ${X(v[2]!)} ${Y(v[3]!)} ${X(v[4]!)} ${Y(v[5]!)}`);
          break;
        case 'Z':
          parts.push('Z');
          break;
      }
    }
  }
  return {
    d: parts.join(''),
    width: (ink.maxX - ink.minX) * UNITS_PER_EM,
    height: (ink.maxY - ink.minY) * UNITS_PER_EM,
    missing: layout.missing,
  };
}

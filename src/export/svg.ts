/**
 * SVG writer, designed to import at the right size in engraving software.
 *
 * Why the defaults (see docs/MAGICART.md, "SVG came in tiny and blobby"):
 * - width/height carry real units ("mm") AND the viewBox uses the same
 *   numbers, so 1 user unit = 1 mm. Importers that ignore the units still
 *   see millimetre-sized numbers.
 * - One <path> with only absolute M / L / Z commands (curves already
 *   flattened), no transforms, no CSS, no <text>, no metadata.
 * - fill-rule="nonzero" (holes are wound opposite to outers, so nonzero and
 *   evenodd both render them correctly).
 *
 * The `units` option exists to diagnose importers (MagicART kit).
 */
import type { Geometry } from '../core/geometry';
import type { PathCmd } from '../core/types';
import { assertAscii, fmtShort } from './common';

export type SvgUnits = 'mm' | 'px' | 'pt' | 'none';

export interface SvgOptions {
  /** Unit of width/height. "px" = 96 per inch, "pt" = 72 per inch, "none" = viewBox only. Default "mm". */
  units?: SvgUnits;
  /** "fill": filled shapes (default). "outline": hairline strokes, no fill (for laser cutting). */
  style?: 'fill' | 'outline';
}

const UNIT_PER_MM: Record<SvgUnits, number> = { mm: 1, px: 96 / 25.4, pt: 72 / 25.4, none: 1 };

function header(widthMm: number, heightMm: number, units: SvgUnits): string {
  const k = UNIT_PER_MM[units];
  const w = fmtShort(widthMm * k);
  const h = fmtShort(heightMm * k);
  const size = units === 'none' ? '' : ` width="${w}${units}" height="${h}${units}"`;
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n' +
    `<svg xmlns="http://www.w3.org/2000/svg" version="1.1"${size} viewBox="0 0 ${w} ${h}">\n`
  );
}

function paint(style: 'fill' | 'outline', k: number): string {
  return style === 'outline'
    ? `fill="none" stroke="#000000" stroke-width="${fmtShort(0.01 * k)}"`
    : 'fill="#000000" fill-rule="nonzero" stroke="none"';
}

/** Flattened geometry -> SVG. */
export function writeSvg(geom: Geometry, opts: SvgOptions = {}): string {
  const units = opts.units ?? 'mm';
  const k = UNIT_PER_MM[units];
  const X = (x: number) => fmtShort(x * k);
  const Y = (y: number) => fmtShort((geom.height - y) * k); // SVG is y-down
  const d = geom.rings
    .map((ring) => 'M' + ring.map((p, i) => (i === 0 ? '' : 'L') + X(p.x) + ' ' + Y(p.y)).join(' ') + 'Z')
    .join(' ');
  const svg = header(geom.width, geom.height, units) + `<path d="${d}" ${paint(opts.style ?? 'fill', k)}/>\n</svg>\n`;
  return assertAscii(svg, 'SVG');
}

export type CurveMode = 'cubic' | 'quadratic';

/**
 * Curve-preserving SVG from outline commands already in mm (y up).
 * Diagnostic only: shows whether an importer handles Bezier commands.
 * Quadratic commands are kept as Q, or converted to C when mode is "cubic".
 */
export function writeSvgCurves(cmds: PathCmd[], widthMm: number, heightMm: number, mode: CurveMode): string {
  const X = (x: number) => fmtShort(x);
  const Y = (y: number) => fmtShort(heightMm - y);
  const parts: string[] = [];
  let cx = 0;
  let cy = 0;
  for (const c of cmds) {
    const v = c.values;
    switch (c.type) {
      case 'M':
      case 'L':
        parts.push(`${c.type}${X(v[0]!)} ${Y(v[1]!)}`);
        cx = v[0]!;
        cy = v[1]!;
        break;
      case 'Q':
        if (mode === 'quadratic') parts.push(`Q${X(v[0]!)} ${Y(v[1]!)} ${X(v[2]!)} ${Y(v[3]!)}`);
        else {
          // Exact degree elevation: C1 = P0 + 2/3 (Q - P0), C2 = P2 + 2/3 (Q - P2)
          const c1x = cx + (2 / 3) * (v[0]! - cx), c1y = cy + (2 / 3) * (v[1]! - cy);
          const c2x = v[2]! + (2 / 3) * (v[0]! - v[2]!), c2y = v[3]! + (2 / 3) * (v[1]! - v[3]!);
          parts.push(`C${X(c1x)} ${Y(c1y)} ${X(c2x)} ${Y(c2y)} ${X(v[2]!)} ${Y(v[3]!)}`);
        }
        cx = v[2]!;
        cy = v[3]!;
        break;
      case 'C':
        parts.push(`C${X(v[0]!)} ${Y(v[1]!)} ${X(v[2]!)} ${Y(v[3]!)} ${X(v[4]!)} ${Y(v[5]!)}`);
        cx = v[4]!;
        cy = v[5]!;
        break;
      case 'Z':
        parts.push('Z');
        break;
    }
  }
  const svg = header(widthMm, heightMm, 'mm') + `<path d="${parts.join(' ')}" ${paint('fill', 1)}/>\n</svg>\n`;
  return assertAscii(svg, 'SVG');
}

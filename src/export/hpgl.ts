/**
 * HP-GL (PLT) writer for plotter-style engravers and cutters.
 *
 * - 40 plotter units per mm (1 unit = 0.025 mm, the HP-GL standard).
 *   That is coarse for very small text: below about 3 mm, prefer DXF.
 * - IN (initialise), PA (absolute coordinates), SP1 (pen 1), then for each
 *   ring: PU to its first point, PD through every point and back to the start.
 * - Ends with PU and SP0 (put the pen away).
 * - Everything on one line, ";" separated, like Inkscape's HPGL output.
 */
import type { Geometry } from '../core/geometry';
import { assertAscii } from './common';

export const HPGL_UNITS_PER_MM = 40;

const unit = (mm: number): number => {
  const v = Math.round(mm * HPGL_UNITS_PER_MM);
  return v === 0 ? 0 : v; // no "-0"
};

export function writeHpgl(geom: Geometry): string {
  let out = 'IN;PA;SP1;';
  for (const ring of geom.rings) {
    // Convert to plotter units and drop points that collapse onto the previous one.
    const pts: Array<[number, number]> = [];
    for (const p of ring) {
      const q: [number, number] = [unit(p.x), unit(p.y)];
      const last = pts[pts.length - 1];
      if (!last || last[0] !== q[0] || last[1] !== q[1]) pts.push(q);
    }
    while (pts.length > 1 && pts[0]![0] === pts[pts.length - 1]![0] && pts[0]![1] === pts[pts.length - 1]![1]) pts.pop();
    if (pts.length < 2) continue;
    const [first, ...rest] = pts;
    out += `PU${first![0]},${first![1]};PD${[...rest, first!].map((q) => `${q[0]},${q[1]}`).join(',')};`;
  }
  out += 'PU;SP0;';
  return assertAscii(out, 'HPGL');
}

/**
 * Converts glyph outline commands (font units, curves) into flattened rings
 * (output units, straight segments), and measures exact outline bounds.
 *
 * The transform is applied to the control points BEFORE flattening. This is
 * exact for affine transforms, and it means `tolerance` is measured in output
 * units (mm), which is what matters for engraving.
 */
import { addCubicToBBox, addPointToBBox, addQuadToBBox, emptyBBox, flattenCubic, flattenQuad, isEmptyBBox } from './bezier';
import { cleanRing } from './ring';
import type { BBox, PathCmd, Pt, Ring, Transform } from './types';

/** Points closer than this (in output units) are merged when cleaning rings. */
export const RING_EPSILON = 1e-5;

/** Exact bounding box of an outline (font units), or null if it draws nothing. */
export function commandsBBox(cmds: PathCmd[]): BBox | null {
  const b = emptyBBox();
  let cx = 0;
  let cy = 0;
  for (const c of cmds) {
    const v = c.values;
    switch (c.type) {
      case 'M':
      case 'L':
        cx = v[0]!;
        cy = v[1]!;
        addPointToBBox(b, cx, cy);
        break;
      case 'Q':
        addPointToBBox(b, cx, cy);
        addQuadToBBox(b, cx, cy, v[0]!, v[1]!, v[2]!, v[3]!);
        cx = v[2]!;
        cy = v[3]!;
        break;
      case 'C':
        addPointToBBox(b, cx, cy);
        addCubicToBBox(b, cx, cy, v[0]!, v[1]!, v[2]!, v[3]!, v[4]!, v[5]!);
        cx = v[4]!;
        cy = v[5]!;
        break;
      case 'Z':
        break;
    }
  }
  return isEmptyBBox(b) ? null : b;
}

/**
 * Flattens outline commands into closed rings.
 * @param cmds      Outline in font units.
 * @param t         Transform from font units to output units.
 * @param tolerance Max distance (output units) between curve and chords.
 */
export function commandsToRings(cmds: PathCmd[], t: Transform, tolerance: number): Ring[] {
  const rings: Ring[] = [];
  let cur: Pt[] | null = null;
  let cx = 0;
  let cy = 0;
  const X = (x: number) => t.sx * x + t.tx;
  const Y = (y: number) => t.sy * y + t.ty;

  const finish = () => {
    if (cur) {
      const cleaned = cleanRing(cur, RING_EPSILON);
      if (cleaned) rings.push(cleaned);
    }
    cur = null;
  };

  for (const c of cmds) {
    const v = c.values;
    switch (c.type) {
      case 'M':
        finish();
        cx = X(v[0]!);
        cy = Y(v[1]!);
        cur = [{ x: cx, y: cy }];
        break;
      case 'L':
        if (!cur) cur = [{ x: cx, y: cy }];
        cx = X(v[0]!);
        cy = Y(v[1]!);
        cur.push({ x: cx, y: cy });
        break;
      case 'Q': {
        if (!cur) cur = [{ x: cx, y: cy }];
        const x1 = X(v[0]!), y1 = Y(v[1]!), x2 = X(v[2]!), y2 = Y(v[3]!);
        flattenQuad(cur, cx, cy, x1, y1, x2, y2, tolerance);
        cx = x2;
        cy = y2;
        break;
      }
      case 'C': {
        if (!cur) cur = [{ x: cx, y: cy }];
        const x1 = X(v[0]!), y1 = Y(v[1]!), x2 = X(v[2]!), y2 = Y(v[3]!), x3 = X(v[4]!), y3 = Y(v[5]!);
        flattenCubic(cur, cx, cy, x1, y1, x2, y2, x3, y3, tolerance);
        cx = x3;
        cy = y3;
        break;
      }
      case 'Z':
        finish();
        break;
    }
  }
  finish();
  return rings;
}

/** Applies a transform to outline commands (keeps curves). Used for curve-preserving output. */
export function transformCommands(cmds: PathCmd[], t: Transform): PathCmd[] {
  return cmds.map((c) => ({
    type: c.type,
    values: c.values.map((v, i) => (i % 2 === 0 ? t.sx * v + t.tx : t.sy * v + t.ty)),
  }));
}

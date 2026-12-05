/**
 * Polygon boolean operations (Clipper2, via @countertype/clipper2-ts).
 *
 * Why: overlapping glyph pieces (Arabic joins, Ruqaa stacks, script-font
 * swashes, harakat touching letters) must become ONE clean outline. Otherwise
 * the engraving machine's fill engraves overlaps twice or leaves gaps.
 *
 * Clipper works on integers. We scale millimetres by {@link CLIPPER_SCALE}
 * (1 unit = 0.1 micrometre), which is far below any machine's resolution and
 * keeps coordinates well inside JavaScript's safe-integer range.
 *
 * This module is the ONLY place that imports Clipper, so the library can be
 * swapped (e.g. for clipper2-wasm) without touching anything else.
 */
import { Clipper64, ClipType, FillRule, PolyTree64 } from '@countertype/clipper2-ts';
import type { PolyPath64, Path64 } from '@countertype/clipper2-ts';
import { orient, signedArea } from './ring';
import type { Ring } from './types';

/** Integer units per millimetre inside Clipper. */
export const CLIPPER_SCALE = 10_000;

function toPath64(ring: Ring): Path64 {
  return ring.map((p) => ({ x: Math.round(p.x * CLIPPER_SCALE), y: Math.round(p.y * CLIPPER_SCALE) }));
}

function fromPath64(path: Path64): Ring {
  return path.map((p) => ({ x: p.x / CLIPPER_SCALE, y: p.y / CLIPPER_SCALE }));
}

/**
 * Makes a glyph's rings use our orientation convention (outer CCW).
 * TrueType fonts draw outer contours clockwise, CFF fonts counter-clockwise.
 * A glyph's total signed area has the sign of its outer contours, so if it is
 * negative we reverse every ring of that glyph. This MUST run per glyph before
 * a NonZero union of glyphs from fonts with different conventions; otherwise
 * an overlap of a CW and a CCW shape would cancel out instead of merging.
 */
export function normalizeGlyphOrientation(rings: Ring[]): Ring[] {
  let total = 0;
  for (const r of rings) total += signedArea(r);
  return total < 0 ? rings.map((r) => r.slice().reverse()) : rings;
}

/**
 * Union of all rings with the NonZero fill rule.
 * Returns clean rings: each outer contour (CCW) followed by its holes (CW),
 * then any islands inside those holes, recursively. Top-level shapes are
 * sorted left-to-right (then bottom-to-top) so output order is stable.
 */
export function unionRings(rings: Ring[]): Ring[] {
  if (rings.length === 0) return [];
  const clipper = new Clipper64();
  clipper.addSubject(rings.map(toPath64));
  const tree = new PolyTree64();
  clipper.execute(ClipType.Union, FillRule.NonZero, tree);

  const out: Ring[] = [];
  const walk = (node: PolyPath64) => {
    const children: PolyPath64[] = [];
    for (let i = 0; i < node.count; i++) children.push(node.child(i));
    if (node === tree) children.sort(compareByPosition);
    for (const child of children) {
      const poly = child.poly;
      if (poly && poly.length >= 3) out.push(orient(fromPath64(poly), !child.isHole));
      walk(child);
    }
  };
  walk(tree);
  return out;
}

function compareByPosition(a: PolyPath64, b: PolyPath64): number {
  const pa = minXY(a.poly ?? []);
  const pb = minXY(b.poly ?? []);
  return pa.x - pb.x || pa.y - pb.y;
}

function minXY(path: Path64): { x: number; y: number } {
  let x = Infinity;
  let y = Infinity;
  for (const p of path) {
    if (p.x < x) x = p.x;
    if (p.y < y) y = p.y;
  }
  return { x, y };
}

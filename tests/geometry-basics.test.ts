import { describe, expect, it } from 'vitest';
import { addCubicToBBox, addQuadToBBox, emptyBBox, flattenCubic, flattenQuad } from '../src/core/bezier';
import { normalizeGlyphOrientation, unionRings } from '../src/core/boolean';
import { cleanRing, signedArea } from '../src/core/ring';
import type { Pt, Ring } from '../src/core/types';

const rect = (x0: number, y0: number, x1: number, y1: number): Ring => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

/** Distance from point p to segment ab. */
function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function maxDeviation(curve: (t: number) => Pt, poly: Pt[]): number {
  let worst = 0;
  for (let i = 0; i <= 2000; i++) {
    const p = curve(i / 2000);
    let best = Infinity;
    for (let k = 0; k + 1 < poly.length; k++) best = Math.min(best, distToSegment(p, poly[k]!, poly[k + 1]!));
    worst = Math.max(worst, best);
  }
  return worst;
}

describe('Bezier flattening', () => {
  it('keeps a quadratic within tolerance', () => {
    for (const tol of [0.05, 0.005, 0.001]) {
      const pts: Pt[] = [{ x: 0, y: 0 }];
      flattenQuad(pts, 0, 0, 1, 2, 2, 0, tol);
      const q = (t: number) => ({ x: 2 * t, y: 4 * t * (1 - t) });
      expect(maxDeviation(q, pts)).toBeLessThanOrEqual(tol * 1.0001);
      expect(pts[pts.length - 1]).toEqual({ x: 2, y: 0 });
    }
  });

  it('keeps a cubic within tolerance', () => {
    for (const tol of [0.05, 0.005, 0.001]) {
      const pts: Pt[] = [{ x: 0, y: 0 }];
      flattenCubic(pts, 0, 0, 0, 3, 3, -3, 3, 0, tol);
      const c = (t: number) => {
        const mt = 1 - t;
        return { x: 3 * mt * t * t * 3 + t * t * t * 3, y: 3 * mt * mt * t * 3 + 3 * mt * t * t * -3 };
      };
      expect(maxDeviation(c, pts)).toBeLessThanOrEqual(tol * 1.0001);
    }
  });

  it('uses fewer segments for coarser tolerance', () => {
    const fine: Pt[] = [];
    const coarse: Pt[] = [];
    flattenQuad(fine, 0, 0, 5, 10, 10, 0, 0.001);
    flattenQuad(coarse, 0, 0, 5, 10, 10, 0, 0.1);
    expect(fine.length).toBeGreaterThan(coarse.length);
  });
});

describe('exact Bezier bounding boxes', () => {
  it('finds the true top of a quadratic arch (not the control point)', () => {
    const b = emptyBBox();
    b.minX = b.maxX = 0;
    b.minY = b.maxY = 0;
    addQuadToBBox(b, 0, 0, 1, 2, 2, 0);
    expect(b.maxY).toBeCloseTo(1, 12); // control point is at 2, curve peaks at 1
    expect(b.maxX).toBe(2);
  });

  it('finds cubic extrema', () => {
    const b = emptyBBox();
    b.minX = b.maxX = 0;
    b.minY = b.maxY = 0;
    addCubicToBBox(b, 0, 0, 0, 3, 3, -3, 3, 0);
    expect(b.maxY).toBeGreaterThan(0.8);
    expect(b.maxY).toBeLessThan(3);
    expect(b.minY).toBeLessThan(-0.8);
  });
});

describe('rings', () => {
  it('computes signed area with CCW positive', () => {
    expect(signedArea(rect(0, 0, 2, 3))).toBe(6);
    expect(signedArea(rect(0, 0, 2, 3).reverse())).toBe(-6);
  });

  it('cleans duplicate and closing points', () => {
    const r = cleanRing([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 0 }], 1e-9);
    expect(r).toHaveLength(3);
    expect(cleanRing([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }], 1e-9)).toBeNull(); // zero area
  });
});

describe('union (merge overlaps)', () => {
  const area = (rs: Ring[]) => rs.reduce((s, r) => s + signedArea(r), 0);

  it('merges two overlapping squares into one outline', () => {
    const out = unionRings([rect(0, 0, 2, 2), rect(1, 1, 3, 3)]);
    expect(out).toHaveLength(1);
    expect(area(out)).toBeCloseTo(7, 6);
    expect(signedArea(out[0]!)).toBeGreaterThan(0); // outer is CCW
  });

  it('keeps holes as clockwise rings', () => {
    const outer = rect(0, 0, 10, 10);
    const hole = rect(3, 3, 7, 7).reverse();
    const out = unionRings([outer, hole]);
    expect(out).toHaveLength(2);
    expect(signedArea(out[0]!)).toBeCloseTo(100, 6);
    expect(signedArea(out[1]!)).toBeCloseTo(-16, 6);
  });

  it('fills a hole that another shape covers', () => {
    const out = unionRings([rect(0, 0, 10, 10), rect(3, 3, 7, 7).reverse(), rect(2, 2, 8, 8)]);
    expect(out).toHaveLength(1);
    expect(area(out)).toBeCloseTo(100, 6);
  });

  it('orders separate shapes left to right', () => {
    const out = unionRings([rect(10, 0, 11, 1), rect(0, 0, 1, 1), rect(5, 0, 6, 1)]);
    expect(out.map((r) => Math.min(...r.map((p) => p.x)))).toEqual([0, 5, 10]);
  });

  it('normalises clockwise (TrueType-style) glyphs so overlaps merge instead of cancelling', () => {
    const ttGlyph = [rect(0, 0, 2, 2).reverse()]; // TrueType outer contours are clockwise
    const cffGlyph = [rect(1, 0, 3, 2)]; // CFF outer contours are counter-clockwise
    const merged = unionRings([...normalizeGlyphOrientation(ttGlyph), ...normalizeGlyphOrientation(cffGlyph)]);
    expect(merged).toHaveLength(1);
    expect(area(merged)).toBeCloseTo(6, 6);
  });
});

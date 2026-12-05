/**
 * Bezier helpers: exact bounding boxes and curve flattening.
 *
 * Flattening uses a closed-form segment count derived from the maximum of the
 * second derivative (the same bound as Wang's formula). For a curve split into
 * n uniform steps, the distance between the curve and its chords is at most
 *   quadratic: |P0 - 2P1 + P2| / (4 n^2)
 *   cubic:     3 * max(|P0 - 2P1 + P2|, |P1 - 2P2 + P3|) / (4 n^2)
 * so we pick the smallest n that keeps that bound under `tolerance`.
 * The result is deterministic (important for golden-file tests) and needs no
 * recursion.
 *
 * The curve's x/y extreme points are always included as vertices, so the
 * flattened outline has exactly the same bounding box as the true curve: a
 * text exported at "3 mm" is exactly 3 mm tall in the file.
 */
import type { BBox, Pt } from './types';

/** Upper limit on segments per curve, as a guard against absurd input. */
const MAX_SEGMENTS = 512;

export function emptyBBox(): BBox {
  return { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
}

export function isEmptyBBox(b: BBox): boolean {
  return !(b.minX <= b.maxX && b.minY <= b.maxY);
}

export function addPointToBBox(b: BBox, x: number, y: number): void {
  if (x < b.minX) b.minX = x;
  if (x > b.maxX) b.maxX = x;
  if (y < b.minY) b.minY = y;
  if (y > b.maxY) b.maxY = y;
}

function addX(b: BBox, x: number): void {
  if (x < b.minX) b.minX = x;
  if (x > b.maxX) b.maxX = x;
}

function addY(b: BBox, y: number): void {
  if (y < b.minY) b.minY = y;
  if (y > b.maxY) b.maxY = y;
}

/** Value of a 1-D quadratic Bezier at t. */
function quadAt(p0: number, p1: number, p2: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * p0 + 2 * mt * t * p1 + t * t * p2;
}

/** Value of a 1-D cubic Bezier at t. */
function cubicAt(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

/** Interior extremum parameters (0 < t < 1) of a 1-D quadratic. */
function quadExtrema(p0: number, p1: number, p2: number): number[] {
  const d = p0 - 2 * p1 + p2;
  if (d === 0) return [];
  const t = (p0 - p1) / d;
  return t > 0 && t < 1 ? [t] : [];
}

/** Interior extremum parameters (0 < t < 1) of a 1-D cubic. */
function cubicExtrema(p0: number, p1: number, p2: number, p3: number): number[] {
  // B'(t)/3 = A t^2 + B t + C with:
  const a = p1 - p0;
  const b = p2 - p1;
  const c = p3 - p2;
  const A = a - 2 * b + c;
  const B = 2 * (b - a);
  const C = a;
  const out: number[] = [];
  const EPS = 1e-12;
  if (Math.abs(A) < EPS) {
    if (Math.abs(B) > EPS) out.push(-C / B);
  } else {
    const disc = B * B - 4 * A * C;
    if (disc >= 0) {
      const s = Math.sqrt(disc);
      out.push((-B + s) / (2 * A), (-B - s) / (2 * A));
    }
  }
  return out.filter((t) => t > 0 && t < 1);
}

/**
 * Extends `b` with the exact extent of a quadratic Bezier.
 * The start point (x0, y0) must already be included by the caller.
 */
export function addQuadToBBox(
  b: BBox,
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
): void {
  addPointToBBox(b, x2, y2);
  for (const t of quadExtrema(x0, x1, x2)) addX(b, quadAt(x0, x1, x2, t));
  for (const t of quadExtrema(y0, y1, y2)) addY(b, quadAt(y0, y1, y2, t));
}

/**
 * Extends `b` with the exact extent of a cubic Bezier.
 * The start point (x0, y0) must already be included by the caller.
 */
export function addCubicToBBox(
  b: BBox,
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  x3: number, y3: number,
): void {
  addPointToBBox(b, x3, y3);
  for (const t of cubicExtrema(x0, x1, x2, x3)) addX(b, cubicAt(x0, x1, x2, x3, t));
  for (const t of cubicExtrema(y0, y1, y2, y3)) addY(b, cubicAt(y0, y1, y2, y3, t));
}

/** Number of chords needed so a quadratic stays within `tolerance` of its chords. */
export function quadSegments(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  tolerance: number,
): number {
  const dd = Math.hypot(x0 - 2 * x1 + x2, y0 - 2 * y1 + y2);
  const n = Math.ceil(Math.sqrt(dd / (4 * tolerance)));
  return Math.min(MAX_SEGMENTS, Math.max(1, n));
}

/** Number of chords needed so a cubic stays within `tolerance` of its chords. */
export function cubicSegments(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  x3: number, y3: number,
  tolerance: number,
): number {
  const d1 = Math.hypot(x0 - 2 * x1 + x2, y0 - 2 * y1 + y2);
  const d2 = Math.hypot(x1 - 2 * x2 + x3, y1 - 2 * y2 + y3);
  const n = Math.ceil(Math.sqrt((3 * Math.max(d1, d2)) / (4 * tolerance)));
  return Math.min(MAX_SEGMENTS, Math.max(1, n));
}

/**
 * Interior sample parameters: n uniform steps plus the given extrema, sorted,
 * without near-duplicates. Adding points never increases the chord error.
 */
function sampleParams(n: number, extrema: number[]): number[] {
  const ts: number[] = [];
  for (let i = 1; i < n; i++) ts.push(i / n);
  ts.push(...extrema);
  ts.sort((a, b) => a - b);
  const out: number[] = [];
  for (const t of ts) if (t > 1e-9 && t < 1 - 1e-9 && (out.length === 0 || t - out[out.length - 1]! > 1e-9)) out.push(t);
  return out;
}

/**
 * Appends points approximating a quadratic Bezier to `out`.
 * The start point is NOT appended (it is the previous point); the end point is.
 */
export function flattenQuad(
  out: Pt[],
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  tolerance: number,
): void {
  const n = quadSegments(x0, y0, x1, y1, x2, y2, tolerance);
  for (const t of sampleParams(n, [...quadExtrema(x0, x1, x2), ...quadExtrema(y0, y1, y2)])) {
    out.push({ x: quadAt(x0, x1, x2, t), y: quadAt(y0, y1, y2, t) });
  }
  out.push({ x: x2, y: y2 });
}

/**
 * Appends points approximating a cubic Bezier to `out`.
 * The start point is NOT appended (it is the previous point); the end point is.
 */
export function flattenCubic(
  out: Pt[],
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  x3: number, y3: number,
  tolerance: number,
): void {
  const n = cubicSegments(x0, y0, x1, y1, x2, y2, x3, y3, tolerance);
  for (const t of sampleParams(n, [...cubicExtrema(x0, x1, x2, x3), ...cubicExtrema(y0, y1, y2, y3)])) {
    out.push({ x: cubicAt(x0, x1, x2, x3, t), y: cubicAt(y0, y1, y2, y3, t) });
  }
  out.push({ x: x3, y: y3 });
}

/**
 * Small polygon (ring) utilities: area, orientation, clean-up, bounds.
 * See {@link Ring} for conventions (closed implicitly, outer = CCW).
 */
import { addPointToBBox, emptyBBox } from './bezier';
import type { BBox, Ring } from './types';

/** Signed area (shoelace). Positive = counter-clockwise in a y-up system. */
export function signedArea(ring: Ring): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const p = ring[j]!;
    const q = ring[i]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

export function reverseRing(ring: Ring): Ring {
  return ring.slice().reverse();
}

/** Returns the ring with the requested orientation (copying only if needed). */
export function orient(ring: Ring, counterClockwise: boolean): Ring {
  const ccw = signedArea(ring) > 0;
  return ccw === counterClockwise ? ring : reverseRing(ring);
}

/**
 * Removes consecutive points closer than `epsilon` (and a last point equal to
 * the first). Returns null when fewer than 3 points or no area remain.
 */
export function cleanRing(ring: Ring, epsilon: number): Ring | null {
  const out: Ring = [];
  for (const p of ring) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - p.x) <= epsilon && Math.abs(last.y - p.y) <= epsilon) continue;
    out.push(p);
  }
  while (out.length > 1) {
    const first = out[0]!;
    const last = out[out.length - 1]!;
    if (Math.abs(last.x - first.x) <= epsilon && Math.abs(last.y - first.y) <= epsilon) out.pop();
    else break;
  }
  if (out.length < 3) return null;
  if (Math.abs(signedArea(out)) <= epsilon * epsilon) return null;
  return out;
}

export function ringsBBox(rings: Ring[]): BBox {
  const b = emptyBBox();
  for (const r of rings) for (const p of r) addPointToBBox(b, p.x, p.y);
  return b;
}

export function countVertices(rings: Ring[]): number {
  let n = 0;
  for (const r of rings) n += r.length;
  return n;
}

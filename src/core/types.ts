/**
 * Shared geometry types for the core pipeline.
 *
 * Conventions used everywhere in `src/core` and `src/export`:
 * - Output geometry is in **millimetres**, **y axis pointing up** (CAD/DXF convention).
 *   Exporters that need y-down (SVG, PNG) flip it themselves.
 * - A {@link Ring} is a closed polygon. The closing edge is implicit: the first
 *   point is NOT repeated at the end.
 * - Orientation: outer contours are counter-clockwise (positive signed area),
 *   holes are clockwise (negative signed area).
 */

export interface Pt {
  x: number;
  y: number;
}

/** Closed polygon; last point connects back to the first (not repeated). */
export type Ring = Pt[];

export interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * One outline drawing command, as produced by HarfBuzz's draw API.
 * Values are absolute coordinates in font units (y up).
 * - M: [x, y]
 * - L: [x, y]
 * - Q: [cx, cy, x, y]              (quadratic Bezier, TrueType outlines)
 * - C: [c1x, c1y, c2x, c2y, x, y]  (cubic Bezier, CFF/OpenType outlines)
 * - Z: []                          (close the current contour)
 */
export interface PathCmd {
  type: 'M' | 'L' | 'Q' | 'C' | 'Z';
  values: number[];
}

/** Simple axis-aligned affine transform: x' = sx * x + tx, y' = sy * y + ty. */
export interface Transform {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
}

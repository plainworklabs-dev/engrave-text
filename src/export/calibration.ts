/**
 * Calibration shape for checking an importer's scale and fill handling:
 * a 20 x 10 mm rectangle with a centred 10 x 5 mm rectangular hole.
 * If the engraving software reports exactly 20.00 x 10.00 mm and leaves the
 * hole empty when filling, units and holes are handled correctly.
 */
import type { Geometry } from '../core/geometry';
import type { Ring } from '../core/types';

export function calibrationGeometry(): Geometry {
  const outer: Ring = [
    { x: 0, y: 0 },
    { x: 20, y: 0 },
    { x: 20, y: 10 },
    { x: 0, y: 10 },
  ]; // counter-clockwise
  const hole: Ring = [
    { x: 5, y: 2.5 },
    { x: 5, y: 7.5 },
    { x: 15, y: 7.5 },
    { x: 15, y: 2.5 },
  ]; // clockwise
  return { rings: [outer, hole], width: 20, height: 10, inkWidth: 20, inkHeight: 10, margin: 0, vertexCount: 8 };
}

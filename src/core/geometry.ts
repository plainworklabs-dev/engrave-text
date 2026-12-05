/**
 * Positioned glyphs -> final engraving geometry in millimetres.
 *
 *  1. Exact ink bounding box of all glyphs (Bezier extrema, not control points).
 *  2. Scale so the ink box has the requested height (or width) in mm.
 *  3. Transform each glyph outline to mm and flatten its curves with a
 *     tolerance given in mm.
 *  4. Normalise each glyph's orientation, then (optionally) merge everything
 *     with a NonZero union, giving clean outer contours + holes.
 *  5. Optional mirror.
 *
 * The ink box's lower-left corner ends up at (margin, margin), so the whole
 * drawing (with margins) spans (0, 0) .. (width, height).
 */
import { addPointToBBox, emptyBBox, isEmptyBBox } from './bezier';
import { normalizeGlyphOrientation, unionRings } from './boolean';
import type { TextLayout } from './layout';
import { commandsToRings, transformCommands } from './outline';
import { countVertices, reverseRing } from './ring';
import type { BBox, PathCmd, Ring, Transform } from './types';

export type SizeMode = 'height' | 'width';

export interface GeometryOptions {
  /** Which ink dimension `size` sets. */
  sizeMode: SizeMode;
  /** Target ink height or width in mm. */
  size: number;
  /** Max curve-to-chord distance in mm when flattening curves. */
  tolerance: number;
  /** Merge overlapping pieces (NonZero union) into clean outlines. */
  merge: boolean;
  /** Mirror horizontally (e.g. for stamps or engraving from the back). */
  mirror: boolean;
  /** Empty space around the ink, in mm. */
  margin: number;
}

export interface Geometry {
  /** Closed rings in mm, y up. Outer contours CCW, holes CW. */
  rings: Ring[];
  /** Drawing size in mm including margins. */
  width: number;
  height: number;
  /** Ink size in mm (without margins). */
  inkWidth: number;
  inkHeight: number;
  margin: number;
  vertexCount: number;
}

export const EMPTY_GEOMETRY: Geometry = Object.freeze({
  rings: [],
  width: 0,
  height: 0,
  inkWidth: 0,
  inkHeight: 0,
  margin: 0,
  vertexCount: 0,
}) as Geometry;

/** Ink bounding box of a layout, in em units, or null if nothing is drawn. */
export function layoutInkBBox(layout: TextLayout): BBox | null {
  const b = emptyBBox();
  for (const g of layout.glyphs) {
    const bb = g.font.outline(g.gid).bbox;
    if (!bb) continue;
    const u = g.font.upem;
    addPointToBBox(b, g.x + bb.minX / u, g.y + bb.minY / u);
    addPointToBBox(b, g.x + bb.maxX / u, g.y + bb.maxY / u);
  }
  return isEmptyBBox(b) ? null : b;
}

interface Placement {
  /** mm per em. */
  scale: number;
  ink: BBox;
  /** Per glyph: font units -> mm. */
  transforms: Transform[];
}

function place(layout: TextLayout, opts: GeometryOptions): Placement | null {
  const ink = layoutInkBBox(layout);
  if (!ink) return null;
  const inkW = ink.maxX - ink.minX;
  const inkH = ink.maxY - ink.minY;
  const ref = opts.sizeMode === 'width' ? inkW : inkH;
  if (!(ref > 0) || !(opts.size > 0)) return null;
  const scale = opts.size / ref;
  const transforms = layout.glyphs.map((g) => ({
    sx: scale / g.font.upem,
    sy: scale / g.font.upem,
    tx: (g.x - ink.minX) * scale + opts.margin,
    ty: (g.y - ink.minY) * scale + opts.margin,
  }));
  return { scale, ink, transforms };
}

/** Builds the final flattened (and optionally merged) geometry. */
export function buildGeometry(layout: TextLayout, opts: GeometryOptions): Geometry {
  const p = place(layout, opts);
  if (!p) return EMPTY_GEOMETRY;

  let rings: Ring[] = [];
  layout.glyphs.forEach((g, i) => {
    const glyphRings = commandsToRings(g.font.outline(g.gid).cmds, p.transforms[i]!, opts.tolerance);
    rings.push(...normalizeGlyphOrientation(glyphRings));
  });

  if (opts.merge) rings = unionRings(rings);

  const inkWidth = (p.ink.maxX - p.ink.minX) * p.scale;
  const inkHeight = (p.ink.maxY - p.ink.minY) * p.scale;
  const width = inkWidth + 2 * opts.margin;
  const height = inkHeight + 2 * opts.margin;

  if (opts.mirror) {
    rings = rings.map((r) => reverseRing(r.map((pt) => ({ x: width - pt.x, y: pt.y }))));
  }

  return { rings, width, height, inkWidth, inkHeight, margin: opts.margin, vertexCount: countVertices(rings) };
}

/**
 * Glyph outlines transformed to mm but NOT flattened or merged (curves kept).
 * Used for diagnostic exports (e.g. SVG with Bezier curves in the MagicART kit).
 */
export function buildCurveOutlines(layout: TextLayout, opts: GeometryOptions): { cmds: PathCmd[]; width: number; height: number } {
  const p = place(layout, opts);
  if (!p) return { cmds: [], width: 0, height: 0 };
  const cmds: PathCmd[] = [];
  layout.glyphs.forEach((g, i) => cmds.push(...transformCommands(g.font.outline(g.gid).cmds, p.transforms[i]!)));
  return {
    cmds,
    width: (p.ink.maxX - p.ink.minX) * p.scale + 2 * opts.margin,
    height: (p.ink.maxY - p.ink.minY) * p.scale + 2 * opts.margin,
  };
}

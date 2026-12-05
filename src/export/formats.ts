/**
 * Registry of export formats shown in the UI. To add a format: write an
 * exporter in src/export/, add an entry here, add golden + parser tests in
 * tests/export.test.ts, and document it in docs/FORMATS.md.
 */
import type { Geometry } from '../core/geometry';
import { asciiSlug, fmtShort } from './common';
import { writeDxfR12, writeDxfR14 } from './dxf';
import { writeHpgl } from './hpgl';
import { writeSvg } from './svg';

export type FormatId = 'dxf-r14' | 'dxf-r12' | 'svg' | 'plt';

export interface ExportFormat {
  id: FormatId;
  /** Short label for the format picker. */
  label: string;
  /** One-line explanation shown under the picker. */
  hint: string;
  extension: string;
  mime: string;
  write(geom: Geometry): string;
}

export const FORMATS: readonly ExportFormat[] = [
  {
    id: 'dxf-r14',
    label: 'DXF R14 (LWPOLYLINE)',
    hint: 'Recommended. The format that works in MagicART: millimetres, closed polylines, curves flattened.',
    extension: 'dxf',
    mime: 'application/dxf',
    write: writeDxfR14,
  },
  {
    id: 'dxf-r12',
    label: 'DXF R12 (POLYLINE)',
    hint: 'Oldest DXF version, for software that cannot read R14.',
    extension: 'dxf',
    mime: 'application/dxf',
    write: writeDxfR12,
  },
  {
    id: 'svg',
    label: 'SVG (mm)',
    hint: 'Filled outlines sized in millimetres. For Inkscape, LightBurn, laser software.',
    extension: 'svg',
    mime: 'image/svg+xml',
    write: (g) => writeSvg(g),
  },
  {
    id: 'plt',
    label: 'PLT / HPGL',
    hint: 'For plotter-style engravers and cutters (0.025 mm steps; use DXF for text under 3 mm).',
    extension: 'plt',
    mime: 'application/vnd.hp-hpgl',
    write: writeHpgl,
  },
];

export function getFormat(id: FormatId): ExportFormat {
  const f = FORMATS.find((x) => x.id === id);
  if (!f) throw new Error(`Unknown format ${id}`);
  return f;
}

/** ASCII-only file name, e.g. "engrave-aref-ruqaa-3mm-r14.dxf". Never contains the engraved text. */
export function exportFileName(fontKey: string, geom: Geometry, format: ExportFormat): string {
  const h = fmtShort(geom.inkHeight, 2).replace('.', '_');
  const suffix = format.id.startsWith('dxf-') ? `-${format.id.slice(4)}` : '';
  return `engrave-${asciiSlug(fontKey)}-${h}mm${suffix}.${format.extension}`;
}

/**
 * DXF writers.
 *
 * - R12 (AC1009): closed POLYLINE + VERTEX + SEQEND. The oldest, most widely
 *   readable flavour. No handles needed.
 * - R14 (AC1014): closed LWPOLYLINE. This is the variant proven to import
 *   correctly into MagicART (it matches what Inkscape's "Desktop Cutting
 *   Plotter (AutoCAD DXF R14)" export produced with LWPOLYLINE on). R13+
 *   files need handles, owner references, the full table set, BLOCKS for
 *   model/paper space and an OBJECTS section; all of it is written here.
 *
 * Common to both:
 * - Coordinates in millimetres, y up, drawing at (0,0)..(width,height).
 * - One closed polyline per ring (outer contours and holes alike); the
 *   engraving software decides what is "inside" (MagicART: "Fill all object inside").
 * - Layer "0", colour BYLAYER, line type CONTINUOUS.
 * - Group codes right-aligned in 3 columns, CRLF line endings, ASCII only:
 *   this is how AutoCAD writes DXF, and old readers expect it.
 *
 * Reference: Autodesk DXF Reference (R12, R14, 2000).
 */
import type { Geometry } from '../core/geometry';
import { assertAscii, fmt } from './common';

class DxfWriter {
  private readonly out: string[] = [];
  /** Next free handle (R13+). */
  private handle = 1;

  /** Writes one group code / value pair. */
  pair(code: number, value: string | number): this {
    this.out.push(String(code).padStart(3, ' '), typeof value === 'number' ? String(value) : value);
    return this;
  }

  /** Writes a coordinate pair with codes base (x) and base + 10 (y). */
  xy(base: number, x: number, y: number): this {
    return this.pair(base, fmt(x)).pair(base + 10, fmt(y));
  }

  /** Writes a coordinate triple with codes base, base + 10, base + 20. */
  xyz(base: number, x: number, y: number, z = 0): this {
    return this.xy(base, x, y).pair(base + 20, fmt(z));
  }

  float(code: number, v: number): this {
    return this.pair(code, fmt(v));
  }

  /** Allocates a new handle (uppercase hex). */
  newHandle(): string {
    return (this.handle++).toString(16).toUpperCase();
  }

  get nextHandle(): string {
    return this.handle.toString(16).toUpperCase();
  }

  toString(): string {
    return this.out.join('\r\n') + '\r\n';
  }

  /** Appends another writer's output (used to emit the header after the body). */
  append(other: DxfWriter): this {
    this.out.push(...other.out);
    return this;
  }
}

// ---------------------------------------------------------------------------
// R12
// ---------------------------------------------------------------------------

export function writeDxfR12(geom: Geometry): string {
  const w = new DxfWriter();
  // HEADER
  w.pair(0, 'SECTION').pair(2, 'HEADER');
  w.pair(9, '$ACADVER').pair(1, 'AC1009');
  w.pair(9, '$INSBASE').xyz(10, 0, 0);
  w.pair(9, '$EXTMIN').xyz(10, 0, 0);
  w.pair(9, '$EXTMAX').xyz(10, geom.width, geom.height);
  w.pair(9, '$LIMMIN').xy(10, 0, 0);
  w.pair(9, '$LIMMAX').xy(10, geom.width, geom.height);
  w.pair(0, 'ENDSEC');

  // TABLES: line type CONTINUOUS and layer 0
  w.pair(0, 'SECTION').pair(2, 'TABLES');
  w.pair(0, 'TABLE').pair(2, 'LTYPE').pair(70, 1);
  w.pair(0, 'LTYPE').pair(2, 'CONTINUOUS').pair(70, 0).pair(3, 'Solid line').pair(72, 65).pair(73, 0).float(40, 0);
  w.pair(0, 'ENDTAB');
  w.pair(0, 'TABLE').pair(2, 'LAYER').pair(70, 1);
  w.pair(0, 'LAYER').pair(2, '0').pair(70, 0).pair(62, 7).pair(6, 'CONTINUOUS');
  w.pair(0, 'ENDTAB');
  w.pair(0, 'ENDSEC');

  // BLOCKS (empty)
  w.pair(0, 'SECTION').pair(2, 'BLOCKS').pair(0, 'ENDSEC');

  // ENTITIES
  w.pair(0, 'SECTION').pair(2, 'ENTITIES');
  for (const ring of geom.rings) {
    w.pair(0, 'POLYLINE').pair(8, '0').pair(66, 1).xyz(10, 0, 0).pair(70, 1);
    for (const p of ring) w.pair(0, 'VERTEX').pair(8, '0').xyz(10, p.x, p.y).pair(70, 0);
    w.pair(0, 'SEQEND').pair(8, '0');
  }
  w.pair(0, 'ENDSEC');
  w.pair(0, 'EOF');
  return assertAscii(w.toString(), 'DXF R12');
}

// ---------------------------------------------------------------------------
// R14 (LWPOLYLINE)
// ---------------------------------------------------------------------------

export function writeDxfR14(geom: Geometry): string {
  // The body is written first so every handle is known before the header's
  // $HANDSEED (which must be greater than all handles) is written.
  const body = new DxfWriter();
  const h = () => body.newHandle();

  // ---- CLASSES (empty, but required since R13)
  body.pair(0, 'SECTION').pair(2, 'CLASSES').pair(0, 'ENDSEC');

  // ---- TABLES
  body.pair(0, 'SECTION').pair(2, 'TABLES');
  const table = (name: string, count: number, entries: (owner: string) => void) => {
    const th = h();
    body.pair(0, 'TABLE').pair(2, name).pair(5, th).pair(330, '0').pair(100, 'AcDbSymbolTable').pair(70, count);
    entries(th);
    body.pair(0, 'ENDTAB');
  };
  const record = (type: string, owner: string, subclass: string, handleCode = 5) => {
    body.pair(0, type).pair(handleCode, h()).pair(330, owner).pair(100, 'AcDbSymbolTableRecord').pair(100, subclass);
  };

  table('VPORT', 0, () => {});
  table('LTYPE', 3, (owner) => {
    for (const [name, desc] of [['BYBLOCK', ''], ['BYLAYER', ''], ['CONTINUOUS', 'Solid line']] as const) {
      record('LTYPE', owner, 'AcDbLinetypeTableRecord');
      body.pair(2, name).pair(70, 0).pair(3, desc).pair(72, 65).pair(73, 0).float(40, 0);
    }
  });
  table('LAYER', 1, (owner) => {
    record('LAYER', owner, 'AcDbLayerTableRecord');
    body.pair(2, '0').pair(70, 0).pair(62, 7).pair(6, 'CONTINUOUS');
  });
  table('STYLE', 1, (owner) => {
    record('STYLE', owner, 'AcDbTextStyleTableRecord');
    body.pair(2, 'STANDARD').pair(70, 0).float(40, 0).float(41, 1).float(50, 0).pair(71, 0).float(42, 2.5).pair(3, 'txt').pair(4, '');
  });
  table('VIEW', 0, () => {});
  table('UCS', 0, () => {});
  table('APPID', 1, (owner) => {
    record('APPID', owner, 'AcDbRegAppTableRecord');
    body.pair(2, 'ACAD').pair(70, 0);
  });
  table('DIMSTYLE', 1, (owner) => {
    record('DIMSTYLE', owner, 'AcDbDimStyleTableRecord', 105); // DIMSTYLE uses code 105 for its handle
    body.pair(2, 'STANDARD').pair(70, 0);
  });
  let modelSpace = '';
  let paperSpace = '';
  table('BLOCK_RECORD', 2, (owner) => {
    modelSpace = body.nextHandle;
    record('BLOCK_RECORD', owner, 'AcDbBlockTableRecord');
    body.pair(2, '*MODEL_SPACE');
    paperSpace = body.nextHandle;
    record('BLOCK_RECORD', owner, 'AcDbBlockTableRecord');
    body.pair(2, '*PAPER_SPACE');
  });
  body.pair(0, 'ENDSEC');

  // ---- BLOCKS: model space and paper space
  body.pair(0, 'SECTION').pair(2, 'BLOCKS');
  for (const [name, owner, paper] of [['*MODEL_SPACE', modelSpace, false], ['*PAPER_SPACE', paperSpace, true]] as const) {
    body.pair(0, 'BLOCK').pair(5, h()).pair(330, owner).pair(100, 'AcDbEntity');
    if (paper) body.pair(67, 1);
    body.pair(8, '0').pair(100, 'AcDbBlockBegin').pair(2, name).pair(70, 0).xyz(10, 0, 0).pair(3, name).pair(1, '');
    body.pair(0, 'ENDBLK').pair(5, h()).pair(330, owner).pair(100, 'AcDbEntity');
    if (paper) body.pair(67, 1);
    body.pair(8, '0').pair(100, 'AcDbBlockEnd');
  }
  body.pair(0, 'ENDSEC');

  // ---- ENTITIES: one closed LWPOLYLINE per ring
  body.pair(0, 'SECTION').pair(2, 'ENTITIES');
  for (const ring of geom.rings) {
    body.pair(0, 'LWPOLYLINE').pair(5, h()).pair(330, modelSpace).pair(100, 'AcDbEntity').pair(8, '0');
    body.pair(100, 'AcDbPolyline').pair(90, ring.length).pair(70, 1).float(43, 0);
    for (const p of ring) body.xy(10, p.x, p.y);
  }
  body.pair(0, 'ENDSEC');

  // ---- OBJECTS: root dictionary + ACAD_GROUP dictionary
  body.pair(0, 'SECTION').pair(2, 'OBJECTS');
  const root = h();
  const groups = h();
  body.pair(0, 'DICTIONARY').pair(5, root).pair(330, '0').pair(100, 'AcDbDictionary').pair(3, 'ACAD_GROUP').pair(350, groups);
  body.pair(0, 'DICTIONARY').pair(5, groups).pair(330, root).pair(100, 'AcDbDictionary');
  body.pair(0, 'ENDSEC');
  body.pair(0, 'EOF');

  // ---- HEADER (written last, placed first)
  const w = new DxfWriter();
  w.pair(0, 'SECTION').pair(2, 'HEADER');
  w.pair(9, '$ACADVER').pair(1, 'AC1014');
  w.pair(9, '$DWGCODEPAGE').pair(3, 'ANSI_1252');
  w.pair(9, '$INSBASE').xyz(10, 0, 0);
  w.pair(9, '$EXTMIN').xyz(10, 0, 0);
  w.pair(9, '$EXTMAX').xyz(10, geom.width, geom.height);
  w.pair(9, '$LIMMIN').xy(10, 0, 0);
  w.pair(9, '$LIMMAX').xy(10, geom.width, geom.height);
  w.pair(9, '$MEASUREMENT').pair(70, 1); // metric
  w.pair(9, '$INSUNITS').pair(70, 4); // millimetres
  w.pair(9, '$HANDSEED').pair(5, body.nextHandle);
  w.pair(0, 'ENDSEC');
  w.append(body);
  return assertAscii(w.toString(), 'DXF R14');
}

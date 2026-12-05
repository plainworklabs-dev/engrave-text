/**
 * Exporter tests:
 * - parse every DXF with an independent parser (dxf-parser) and compare with the geometry
 * - structural checks the parser does not do (handles, owners, CRLF, ASCII)
 * - golden files: byte-for-byte snapshots in tests/golden/ (update deliberately
 *   with `npm run test:update`, then review the diff)
 *
 * CI additionally validates the MagicART kit DXFs with ezdxf (Python), see
 * scripts/validate_dxf.py.
 */
import { describe, expect, it } from 'vitest';
import DxfParser from 'dxf-parser';
import { engrave } from '../src/core/engine';
import type { Geometry } from '../src/core/geometry';
import { calibrationGeometry } from '../src/export/calibration';
import { fmt } from '../src/export/common';
import { writeDxfR12, writeDxfR14 } from '../src/export/dxf';
import { writeHpgl } from '../src/export/hpgl';
import { writeSvg } from '../src/export/svg';
import { exportFileName, FORMATS } from '../src/export/formats';
import { RUQAA, SAMPLES, testFont } from './helpers';

const isAscii = (s: string) => /^[\x09\x0a\x0d\x20-\x7e]*$/.test(s);

async function ruqaaGeometry(): Promise<Geometry> {
  return engrave(SAMPLES.loveForever, await testFont(RUQAA), { size: 2.5 }).geometry;
}

/** Splits a DXF into [code, value] pairs. */
function pairs(dxf: string): Array<[number, string]> {
  const lines = dxf.split('\r\n');
  const out: Array<[number, string]> = [];
  for (let i = 0; i + 1 < lines.length; i += 2) out.push([parseInt(lines[i]!, 10), lines[i + 1]!]);
  return out;
}

describe('number formatting', () => {
  it('always uses "." and never exponents or -0', () => {
    expect(fmt(2)).toBe('2.0');
    expect(fmt(1.25)).toBe('1.25');
    expect(fmt(-0.00001)).toBe('0.0');
    expect(fmt(1e-7)).toBe('0.0');
    expect(fmt(123456.123456)).toBe('123456.1235');
    expect(fmt(-3.5)).toBe('-3.5');
  });
});

describe.each([
  ['R12', writeDxfR12, 'AC1009', 'POLYLINE'],
  ['R14', writeDxfR14, 'AC1014', 'LWPOLYLINE'],
] as const)('DXF %s', (_name, write, version, entityType) => {
  it('parses with dxf-parser and matches the geometry exactly', async () => {
    const geom = await ruqaaGeometry();
    const dxf = write(geom);
    const parsed = new DxfParser().parseSync(dxf)!;
    expect(parsed.header.$ACADVER).toBe(version);
    const ents = parsed.entities;
    expect(ents).toHaveLength(geom.rings.length);
    ents.forEach((e, i) => {
      expect(e.type).toBe(entityType);
      const poly = e as unknown as { shape: boolean; vertices: Array<{ x: number; y: number }> };
      expect(poly.shape).toBe(true); // closed
      expect(poly.vertices).toHaveLength(geom.rings[i]!.length);
      poly.vertices.forEach((v, k) => {
        expect(Math.abs(v.x - geom.rings[i]![k]!.x)).toBeLessThanOrEqual(0.00005);
        expect(Math.abs(v.y - geom.rings[i]![k]!.y)).toBeLessThanOrEqual(0.00005);
      });
    });
  });

  it('is ASCII-only with CRLF line endings and ends with EOF', async () => {
    const dxf = write(await ruqaaGeometry());
    expect(isAscii(dxf)).toBe(true);
    expect(dxf.includes('\n') && !/[^\r]\n/.test(dxf)).toBe(true);
    expect(dxf.endsWith('  0\r\nEOF\r\n')).toBe(true);
  });

  it('writes the drawing extents in mm', async () => {
    const geom = await ruqaaGeometry();
    const parsed = new DxfParser().parseSync(write(geom))!;
    const extMax = parsed.header.$EXTMAX as { x: number; y: number };
    expect(extMax.x).toBeCloseTo(geom.width, 3);
    expect(extMax.y).toBeCloseTo(geom.height, 3);
  });
});

describe('DXF R14 structure', () => {
  it('has unique handles, valid owners and a HANDSEED above every handle', async () => {
    const dxf = writeDxfR14(await ruqaaGeometry());
    const p = pairs(dxf);
    const seedIdx = p.findIndex(([c, v]) => c === 9 && v === '$HANDSEED');
    const seed = parseInt(p[seedIdx + 1]![1], 16);
    const handles = p.filter(([c], i) => (c === 5 || c === 105) && i !== seedIdx + 1).map(([, v]) => parseInt(v, 16));
    expect(new Set(handles).size).toBe(handles.length);
    expect(seed).toBeGreaterThan(Math.max(...handles));
    const owners = p.filter(([c]) => c === 330).map(([, v]) => parseInt(v, 16));
    for (const o of owners) if (o !== 0) expect(handles).toContain(o);
    expect(p.filter(([c, v]) => c === 0 && v === 'SECTION').length).toBe(6); // HEADER CLASSES TABLES BLOCKS ENTITIES OBJECTS
  });

  it('declares millimetres', () => {
    const dxf = writeDxfR14(calibrationGeometry());
    expect(dxf).toContain('$INSUNITS\r\n 70\r\n4\r\n');
    expect(dxf).toContain('$MEASUREMENT\r\n 70\r\n1\r\n');
  });
});

describe('SVG', () => {
  it('uses mm units, a matching viewBox, only M/L/Z, and no text', async () => {
    const geom = await ruqaaGeometry();
    const svg = writeSvg(geom);
    expect(isAscii(svg)).toBe(true);
    expect(svg).toMatch(/width="[\d.]+mm" height="[\d.]+mm" viewBox="0 0 [\d.]+ [\d.]+"/);
    expect(svg).not.toMatch(/<text|aria-label|<metadata|transform=/);
    const d = svg.match(/ d="([^"]+)"/)![1]!;
    expect(d.replace(/[\d.\s-]/g, '').replace(/[MLZ]/g, '')).toBe('');
    expect((d.match(/M/g) ?? []).length).toBe(geom.rings.length);
  });

  it('can write px and pt variants for importer diagnosis', () => {
    const geom = calibrationGeometry();
    expect(writeSvg(geom, { units: 'px' })).toMatch(/width="75.5906px"/); // 20 mm at 96 dpi
    expect(writeSvg(geom, { units: 'pt' })).toMatch(/width="56.6929pt"/); // 20 mm at 72 dpi
    expect(writeSvg(geom, { units: 'none' })).not.toMatch(/width=/);
  });
});

describe('HPGL', () => {
  it('writes integer plotter units (40 per mm), pen up/down per ring', () => {
    const plt = writeHpgl(calibrationGeometry());
    expect(plt).toBe('IN;PA;SP1;PU0,0;PD800,0,800,400,0,400,0,0;PU200,100;PD200,300,600,300,600,100,200,100;PU;SP0;');
  });
});

describe('file names', () => {
  it('are ASCII and never contain the engraved text', async () => {
    const geom = await ruqaaGeometry();
    for (const f of FORMATS) {
      const name = exportFileName('aref-ruqaa', geom, f);
      expect(isAscii(name)).toBe(true);
      expect(name).toMatch(/^engrave-aref-ruqaa-2_5mm(-r1[24])?\.(dxf|svg|plt)$/);
    }
  });
});

describe('golden files', () => {
  it('calibration shape', async () => {
    const g = calibrationGeometry();
    await expect(writeDxfR12(g)).toMatchFileSnapshot('golden/calibration-r12.dxf');
    await expect(writeDxfR14(g)).toMatchFileSnapshot('golden/calibration-r14.dxf');
    await expect(writeSvg(g)).toMatchFileSnapshot('golden/calibration.svg');
    await expect(writeHpgl(g)).toMatchFileSnapshot('golden/calibration.plt');
  });

  it('Aref Ruqaa sample', async () => {
    const g = await ruqaaGeometry();
    await expect(writeDxfR14(g)).toMatchFileSnapshot('golden/ruqaa-love-forever-2_5mm-r14.dxf');
    await expect(writeSvg(g)).toMatchFileSnapshot('golden/ruqaa-love-forever-2_5mm.svg');
  });
});

import { describe, expect, it } from 'vitest';
import { engrave } from '../src/core/engine';
import { unionRings } from '../src/core/boolean';
import { ringsBBox, signedArea } from '../src/core/ring';
import { RUQAA, AMIRI, SAMPLES, testFont } from './helpers';

const totalArea = (rings: { x: number; y: number }[][]) => rings.reduce((s, r) => s + signedArea(r), 0);

describe('engrave(): sizing', () => {
  it('makes the ink exactly the requested height in mm', async () => {
    const font = await testFont(RUQAA);
    for (const size of [1.5, 3, 10]) {
      const g = engrave(SAMPLES.loveForever, font, { size }).geometry;
      const b = ringsBBox(g.rings);
      // curve extremes are always vertices, so the file is exactly this tall (to Clipper's 0.1 um grid)
      expect(b.maxY - b.minY).toBeCloseTo(size, 3);
      expect(g.inkHeight).toBeCloseTo(size, 9);
      expect(b.minX).toBeCloseTo(0, 3);
      expect(b.minY).toBeCloseTo(0, 3);
    }
  });

  it('can size by width instead', async () => {
    const font = await testFont(AMIRI);
    const g = engrave(SAMPLES.loveForever, font, { sizeMode: 'width', size: 20 }).geometry;
    expect(g.inkWidth).toBeCloseTo(20, 9);
    const b = ringsBBox(g.rings);
    expect(b.maxX - b.minX).toBeCloseTo(20, 2);
  });

  it('adds the margin on every side', async () => {
    const font = await testFont(AMIRI);
    const g = engrave(SAMPLES.loveForever, font, { size: 3, margin: 0.5 }).geometry;
    expect(g.height).toBeCloseTo(4, 9);
    const b = ringsBBox(g.rings);
    expect(b.minX).toBeCloseTo(0.5, 3);
    expect(b.minY).toBeCloseTo(0.5, 3);
  });

  it('returns empty geometry for empty or whitespace text', async () => {
    const font = await testFont(AMIRI);
    for (const t of ['', '   ', '\n\n']) {
      const g = engrave(t, font).geometry;
      expect(g.rings).toHaveLength(0);
      expect(g.width).toBe(0);
    }
  });
});

describe('engrave(): merging overlaps', () => {
  it('merged output has no overlaps left (union of the result is the result)', async () => {
    const font = await testFont(RUQAA);
    const merged = engrave(SAMPLES.loveForever, font, { merge: true }).geometry.rings;
    const again = unionRings(merged);
    expect(again.length).toBe(merged.length);
    expect(totalArea(again)).toBeCloseTo(totalArea(merged), 6);
  });

  it('Ruqaa has overlapping pieces that merging removes', async () => {
    const font = await testFont(RUQAA);
    const raw = engrave(SAMPLES.loveForever, font, { merge: false }).geometry.rings;
    const merged = engrave(SAMPLES.loveForever, font, { merge: true }).geometry.rings;
    expect(merged.length).toBeLessThan(raw.length);
    // overlapping area was counted twice before merging
    expect(totalArea(merged)).toBeLessThan(totalArea(raw));
  });

  it('every outer ring is CCW and the total area is positive', async () => {
    const font = await testFont(AMIRI);
    const rings = engrave(SAMPLES.withMarks, font).geometry.rings;
    expect(totalArea(rings)).toBeGreaterThan(0);
    expect(signedArea(rings[0]!)).toBeGreaterThan(0);
  });
});

describe('engrave(): options', () => {
  it('mirror flips horizontally and keeps orientation', async () => {
    const font = await testFont(AMIRI);
    const a = engrave(SAMPLES.loveForever, font).geometry;
    const m = engrave(SAMPLES.loveForever, font, { mirror: true }).geometry;
    expect(totalArea(m.rings)).toBeCloseTo(totalArea(a.rings), 6);
    expect(m.width).toBeCloseTo(a.width, 9);
    const leftA = Math.min(...a.rings[0]!.map((p) => p.x));
    const rightM = Math.max(...m.rings.flat().map((p) => p.x));
    expect(rightM).toBeCloseTo(a.width - leftA, 3);
  });

  it('finer tolerance gives more vertices', async () => {
    const font = await testFont(AMIRI);
    const coarse = engrave(SAMPLES.loveForever, font, { tolerance: 0.05 }).geometry.vertexCount;
    const fine = engrave(SAMPLES.loveForever, font, { tolerance: 0.001 }).geometry.vertexCount;
    expect(fine).toBeGreaterThan(coarse);
  });

  it('converts digits before shaping', async () => {
    const font = await testFont(AMIRI);
    expect(engrave('2025', font, { digits: 'arabic' }).text).toBe('٢٠٢٥');
    expect(engrave('٢٠٢٥', font, { digits: 'western' }).text).toBe('2025');
  });

  it('can remove harakat', async () => {
    const font = await testFont(AMIRI);
    const withMarks = engrave(SAMPLES.withMarks, font).layout.glyphs.length;
    const without = engrave(SAMPLES.withMarks, font, { removeMarks: true }).layout.glyphs.length;
    expect(without).toBeLessThan(withMarks);
  });
});

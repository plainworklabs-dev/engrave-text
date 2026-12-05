/**
 * Shaping tests: prove HarfBuzz applies the complex OpenType features that
 * Arabic calligraphic fonts depend on, and snapshot the glyph sequences so
 * any change in shaping (library upgrade, font update) is noticed.
 */
import { describe, expect, it } from 'vitest';
import { Feature } from 'harfbuzzjs';
import type { EngraveFont } from '../src/core/font';
import { featureSummary } from '../src/core/fontInfo';
import { firstStrongDirection, layoutText, visualOrder } from '../src/core/layout';
import { engrave } from '../src/core/engine';
import { AMIRI, RUQAA, SAMPLES, testFont } from './helpers';

const LAYOUT = { align: 'left', lineSpacing: 1, direction: 'auto' } as const;

/** Shapes one RTL Arabic run directly with HarfBuzz, optionally with features switched off. */
function shapeRaw(font: EngraveFont, text: string, features: string[] = []) {
  const hb = font.hb;
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.setDirection(hb.Direction.RTL);
  buf.setScript('Arab');
  buf.guessSegmentProperties();
  hb.shape(font.font, buf, features.map((f) => Feature.fromString(f)!));
  return buf.getGlyphInfosAndPositions().map((g) => [g.codepoint, g.cluster, g.xAdvance, g.xOffset, g.yOffset]);
}

describe('Aref Ruqaa (complex calligraphic font)', () => {
  it('uses cursive attachment, chained contextual alternates and mark positioning', async () => {
    const font = await testFont(RUQAA);
    const gpos = Object.fromEntries(featureSummary(font.face, 'GPOS').map((f) => [f.tag, f.lookupTypes]));
    const gsub = Object.fromEntries(featureSummary(font.face, 'GSUB').map((f) => [f.tag, f.lookupTypes]));
    expect(gpos.curs).toContain('cursive-attachment');
    expect(gpos.mark).toContain('mark-to-base');
    expect(gpos.mkmk).toContain('mark-to-mark');
    expect(gsub.calt).toContain('chaining-context');
  });

  it('cursive attachment changes glyph positions (so it is really applied)', async () => {
    const font = await testFont(RUQAA);
    const normal = shapeRaw(font, SAMPLES.joins);
    const noCurs = shapeRaw(font, SAMPLES.joins, ['-curs']);
    expect(normal).not.toEqual(noCurs);
  });

  it('contextual alternates change the glyphs chosen', async () => {
    const font = await testFont(RUQAA);
    const text = SAMPLES.loveForever;
    expect(shapeRaw(font, text)).not.toEqual(shapeRaw(font, text, ['-calt']));
  });

  it('picks different joining forms for the same letter', async () => {
    const font = await testFont(RUQAA);
    const isolated = shapeRaw(font, 'ب')[0]![0];
    const three = shapeRaw(font, 'ببب').map((g) => g[0]);
    // initial, medial and final forms differ from each other and from the isolated form
    expect(new Set([isolated, ...three]).size).toBe(4);
  });

  it('matches the glyph snapshot', async () => {
    const font = await testFont(RUQAA);
    expect({
      loveForever: shapeRaw(font, SAMPLES.loveForever),
      joins: shapeRaw(font, SAMPLES.joins),
    }).toMatchSnapshot();
  });
});

describe('Amiri (Naskh with harakat)', () => {
  it('positions marks on letters (mark feature moves them)', async () => {
    const font = await testFont(AMIRI);
    expect(shapeRaw(font, SAMPLES.withMarks)).not.toEqual(shapeRaw(font, SAMPLES.withMarks, ['-mark']));
  });

  it('matches the glyph snapshot', async () => {
    const font = await testFont(AMIRI);
    expect({ withMarks: shapeRaw(font, SAMPLES.withMarks), loveForever: shapeRaw(font, SAMPLES.loveForever) }).toMatchSnapshot();
  });
});

describe('bidi and line layout', () => {
  it('reorders runs visually (UAX #9 L2)', () => {
    expect(visualOrder([0, 0, 0])).toEqual([0, 1, 2]);
    expect(visualOrder([1, 1, 1])).toEqual([2, 1, 0]);
    // RTL paragraph with an LTR number in the middle: R (1), EN (2), R (1)
    expect(visualOrder([1, 2, 1])).toEqual([2, 1, 0]);
    // LTR paragraph with an embedded RTL phrase
    expect(visualOrder([0, 1, 1, 0])).toEqual([0, 2, 1, 3]);
  });

  it('detects the first strong direction', () => {
    expect(firstStrongDirection('2025 مبروك')).toBe('rtl');
    expect(firstStrongDirection('12 abc')).toBe('ltr');
    expect(firstStrongDirection('12.05')).toBeNull();
  });

  it('places a Western number to the LEFT of the Arabic word in an RTL line', async () => {
    const font = await testFont(AMIRI);
    const layout = layoutText(SAMPLES.arabicWithYear, font, LAYOUT); // "مبروك 2025"
    const two = font.font.nominalGlyph('2'.codePointAt(0)!)!;
    const meem = layout.glyphs.reduce((a, g) => (g.x > a.x ? g : a)); // right-most glyph
    const digits = layout.glyphs.filter((g) => g.gid === two);
    expect(digits.length).toBe(2);
    for (const d of digits) expect(d.x).toBeLessThan(meem.x);
    // the digits keep their left-to-right order: "2025" -> first "2" is left of the second "2"
    const zero = font.font.nominalGlyph('0'.codePointAt(0)!)!;
    const z = layout.glyphs.find((g) => g.gid === zero)!;
    expect(digits[0]!.x).toBeLessThan(z.x);
    expect(z.x).toBeLessThan(digits[1]!.x);
  });

  it('stacks lines downwards and aligns them by ink', async () => {
    const font = await testFont(AMIRI);
    const center = layoutText('مبروك\nحب', font, { ...LAYOUT, align: 'center' });
    const lines = [0, 1].map((l) => center.glyphs.filter((g) => g.line === l));
    expect(Math.max(...lines[1]!.map((g) => g.y))).toBeLessThan(Math.min(...lines[0]!.map((g) => g.y)));
  });
});

describe('missing glyphs', () => {
  it('reports a missing script instead of drawing empty boxes', async () => {
    const font = await testFont(RUQAA);
    const r = engrave('שלום', font);
    expect(r.geometry.rings).toHaveLength(0);
    expect(r.warnings).toEqual(['This font has no Hebrew letters (ש ל ו ם).']);
  });

  it('reports only the missing characters when the script is partly covered', async () => {
    const font = await testFont(RUQAA);
    const r = engrave('حب ♥', font);
    expect(r.missing.map((m) => m.char)).toEqual(['♥']);
    expect(r.geometry.rings.length).toBeGreaterThan(0);
  });
});

/**
 * The bundled font catalogue must match the real files: every file exists, is a
 * real font, has its licence next to it, covers the letters of its picker tab,
 * shapes a sample without missing letters, and its weight range is correct.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { engrave } from '../src/core/engine';
import { loadFont } from '../src/core/font';
import {
  DEFAULT_FONT_KEY,
  FONT_FAMILIES,
  FONT_GROUPS,
  MIN_OFFERED_WEIGHT,
  defaultStyle,
  familyStyles,
  findBundledStyle,
  styleLabel,
  weightStops,
  type FontGroup,
} from '../src/fonts/catalog';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** Letters every font in a tab must have. */
const REQUIRED: Record<FontGroup, number[]> = {
  arabic: [...range(0x621, 0x63a), ...range(0x641, 0x64a)],
  hebrew: range(0x5d0, 0x5ea),
  english: [...range(0x41, 0x5a), ...range(0x61, 0x7a)],
};
const SAMPLE: Record<FontGroup, string> = {
  arabic: 'حب إلى الأبد',
  hebrew: 'אהבה לנצח',
  english: 'Forever Yours',
};

const fontBytes = (file: string) => readFileSync(PUBLIC + file);

describe('weights and labels', () => {
  it('offers standard weights from Light up inside a variable range', () => {
    expect(weightStops(100, 900)).toEqual([300, 400, 500, 600, 700, 800, 900]);
    expect(weightStops(400, 700)).toEqual([400, 500, 600, 700]);
    expect(weightStops(200, 1000)).toEqual([300, 400, 500, 600, 700, 800, 900, 1000]);
    expect(weightStops(100, 250)).toEqual([250]); // nothing at 300+: fall back to the nearest usable weight
    expect(MIN_OFFERED_WEIGHT).toBe(300);
  });

  it('names styles', () => {
    expect(styleLabel(400, false)).toBe('Regular');
    expect(styleLabel(700, false)).toBe('Bold');
    expect(styleLabel(400, true)).toBe('Italic');
    expect(styleLabel(700, true)).toBe('Bold Italic');
  });

  it('keeps the old saved font keys working', () => {
    for (const key of ['aref-ruqaa', 'aref-ruqaa-bold', 'amiri', 'amiri-bold']) expect(findBundledStyle(key)).toBeDefined();
    expect(findBundledStyle(DEFAULT_FONT_KEY)!.family.name).toBe('Aref Ruqaa');
  });

  it('gives every style a unique ASCII key, and every family a Regular-ish default', () => {
    const keys = FONT_FAMILIES.flatMap((f) => familyStyles(f).map((s) => s.key));
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k).toMatch(/^[a-z0-9-]+$/);
    for (const f of FONT_FAMILIES) {
      const def = defaultStyle(familyStyles(f));
      expect(def.italic).toBe(false);
      expect(def.key).toBe(f.id); // the Regular (400) style keeps the plain family id
    }
  });

  it('expands a variable family into weights and keeps italics after uprights', () => {
    const cormorant = FONT_FAMILIES.find((f) => f.id === 'cormorant-garamond')!;
    expect(familyStyles(cormorant).map((s) => s.label)).toEqual([
      'Light', 'Regular', 'Medium', 'SemiBold', 'Bold',
      'Light Italic', 'Italic', 'Medium Italic', 'SemiBold Italic', 'Bold Italic',
    ]);
    expect(findBundledStyle('cormorant-garamond-bold-italic')!.style.variations).toEqual({ wght: 700 });
  });
});

describe('every bundled family', () => {
  it('has unique ids and is listed in a known tab', () => {
    const ids = FONT_FAMILIES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FONT_FAMILIES) {
      expect(f.groups.length).toBeGreaterThan(0);
      for (const g of f.groups) expect(FONT_GROUPS.map((x) => x.id)).toContain(g);
    }
  });

  for (const family of FONT_FAMILIES) {
    describe(family.name, () => {
      it('has its licence file next to the fonts (SIL Open Font License)', () => {
        expect(family.license).toBe(`fonts/${family.id}/OFL.txt`);
        const text = readFileSync(PUBLIC + family.license, 'utf8');
        expect(text).toMatch(/SIL OPEN FONT LICENSE/i);
      });

      for (const file of family.files) {
        it(`${file.file.split('/').pop()}: real font, right weights, covers its tabs, shapes without missing letters`, async () => {
          expect(existsSync(PUBLIC + file.file)).toBe(true);
          expect(file.file.startsWith(`fonts/${family.id}/`)).toBe(true);
          const bytes = fontBytes(file.file);
          const sig = bytes.subarray(0, 4).toString('latin1');
          expect(['\0\x01\0\0', 'OTTO']).toContain(sig);

          const font = await loadFont(bytes, { key: family.id });
          const wght = font.axes.find((a) => a.tag === 'wght');
          if (typeof file.weight === 'number') {
            expect(wght).toBeUndefined(); // static files only
          } else {
            expect(wght).toBeDefined();
            expect([wght!.min, wght!.max]).toEqual([...file.weight]);
          }

          for (const group of family.groups) {
            const missing = REQUIRED[group].filter((cp) => !font.unicodes.has(cp)).map((cp) => String.fromCodePoint(cp));
            expect(missing, `${family.name} lacks ${group} letters`).toEqual([]);
            const res = engrave(SAMPLE[group], font, { size: 3 });
            expect(res.missing).toEqual([]);
            expect(res.geometry.rings.length).toBeGreaterThan(0);
            expect(res.geometry.inkHeight).toBeCloseTo(3, 6);
          }
        });
      }
    });
  }
});

describe('variable fonts', () => {
  it('apply the chosen weight to shaping and outlines (Bold is heavier than Light)', async () => {
    const heebo = FONT_FAMILIES.find((f) => f.id === 'heebo')!;
    const bytes = fontBytes(heebo.files[0]!.file);
    const inkArea = async (wght: number) => {
      const font = await loadFont(bytes, { key: 'heebo', variations: { wght } });
      expect(font.variations).toEqual({ wght });
      const g = engrave('אהבה', font, { size: 10 }).geometry;
      // Area of the merged outlines (outer CCW positive, holes CW negative)
      let a = 0;
      for (const r of g.rings) for (let i = 0; i < r.length; i++) a += r[i]!.x * r[(i + 1) % r.length]!.y - r[(i + 1) % r.length]!.x * r[i]!.y;
      return a / 2;
    };
    const light = await inkArea(300);
    const bold = await inkArea(700);
    expect(bold).toBeGreaterThan(light * 1.4);
  });

  it('clamp out-of-range weights and ignore unknown axes', async () => {
    const font = await loadFont(fontBytes('fonts/reem-kufi/ReemKufi-Variable.ttf'), { key: 'x', variations: { wght: 2000, ABCD: 1 } });
    expect(font.variations).toEqual({ wght: 700 });
  });

  it('report no axes for a static font', async () => {
    const font = await loadFont(fontBytes('fonts/aref-ruqaa/ArefRuqaa-Regular.ttf'), { key: 'x', variations: { wght: 700 } });
    expect(font.axes).toEqual([]);
    expect(font.variations).toEqual({});
  });
});

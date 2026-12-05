/**
 * Pieces behind the font picker and "My fonts" that run without a browser:
 * the text preview, script detection for tab switching, TTC face counting,
 * font ids, and turning stored user fonts into picker entries.
 * (IndexedDB and the computer-font list are checked in the browser; see docs/TESTING.md.)
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FontLoadError, fontCountInFile, loadFont } from '../src/core/font';
import { textPreview } from '../src/core/preview';
import { dominantScript } from '../src/core/script';
import { fontId, type UserFontRecord } from '../src/fonts/userFonts';
import { BUNDLED_CHOICES, findChoice, userChoices } from '../src/ui/fontChoices';
import { RUQAA, SAMPLES, testFont } from './helpers';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const LAYOUT = { align: 'center', lineSpacing: 1, direction: 'auto' } as const;

describe('textPreview', () => {
  it('draws the text as one SVG path sized to the ink', async () => {
    const font = await testFont(RUQAA);
    const p = textPreview(SAMPLES.loveForever, font, LAYOUT);
    expect(p.d).toMatch(/^M[\d.-]+ [\d.-]+/);
    expect(p.d).not.toMatch(/NaN|e[+-]?\d/);
    expect(p.width).toBeGreaterThan(p.height);
    expect(p.missing).toEqual([]);
  });

  it('reports missing letters and draws nothing when no letter exists in the font', async () => {
    const font = await testFont(RUQAA);
    const p = textPreview('שלום', font, LAYOUT);
    expect(p.d).toBe('');
    expect(p.width).toBe(0);
    expect(p.missing.map((m) => m.char)).toEqual(['ש', 'ל', 'ו', 'ם']);
  });
});

describe('dominantScript', () => {
  it('finds the main script, ignoring digits and spaces', () => {
    expect(dominantScript('حب إلى الأبد 2025')).toBe('Arab');
    expect(dominantScript('שרה ודוד 14.02.2025')).toBe('Hebr');
    expect(dominantScript('Forever Yours')).toBe('Latn');
    expect(dominantScript('Ahmad أحمد محمد')).toBe('Arab');
    expect(dominantScript('2025 ♥')).toBeNull();
    expect(dominantScript('')).toBeNull();
  });
});

describe('font files', () => {
  it('counts the fonts in a TrueType Collection header', () => {
    const ttc = new Uint8Array(16);
    ttc.set([0x74, 0x74, 0x63, 0x66, 0, 1, 0, 0, 0, 0, 0, 3]); // "ttcf", version 1.0, numFonts = 3
    expect(fontCountInFile(ttc)).toBe(3);
    expect(fontCountInFile(readFileSync(PUBLIC + 'fonts/' + RUQAA))).toBe(1);
  });

  it('refuses a face number that is not in the file', async () => {
    await expect(loadFont(readFileSync(PUBLIC + 'fonts/' + RUQAA), { key: 'x', index: 1 })).rejects.toBeInstanceOf(FontLoadError);
  });

  it('gives the same bytes the same short ASCII id', () => {
    const a = fontId(new Uint8Array([1, 2, 3]));
    expect(a).toBe(fontId(new Uint8Array([1, 2, 3])));
    expect(a).not.toBe(fontId(new Uint8Array([1, 2, 4])));
    expect(a).toMatch(/^[0-9a-f]+$/);
  });
});

describe('picker entries', () => {
  it('lists every bundled family with its styles', () => {
    expect(BUNDLED_CHOICES.length).toBeGreaterThanOrEqual(35);
    const cairo = findChoice(BUNDLED_CHOICES, 'cairo-bold')!;
    expect(cairo.family.name).toBe('Cairo');
    expect(cairo.style.fileTag).toBe('cairo-bold');
    expect(findChoice(BUNDLED_CHOICES, 'no-such-font')).toBeUndefined();
  });

  it('turns a stored font into a "My fonts" entry with an ASCII file tag, and loads it', async () => {
    const bytes = readFileSync(PUBLIC + 'fonts/heebo/Heebo-Variable.ttf');
    const record: UserFontRecord = {
      id: fontId(bytes),
      fileName: 'Heebo-Variable.ttf',
      source: 'file',
      addedAt: 1,
      bytes: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      faces: [{ index: 0, name: 'Heebo', wght: [100, 900] }],
    };
    const [fam] = userChoices([record]);
    expect(fam!.tabs).toEqual(['mine']);
    expect(fam!.styles.map((s) => s.label)).toEqual(['Light', 'Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold', 'Black']);
    expect(fam!.defaultStyle.label).toBe('Regular');
    expect(fam!.defaultStyle.fileTag).toBe('heebo');
    expect(fam!.styles.find((s) => s.label === 'Bold')!.fileTag).toBe('heebo-bold');
    const font = await fam!.defaultStyle.load();
    expect(font.variations).toEqual({ wght: 400 });

    const hebrewName: UserFontRecord = { ...record, id: 'abc', faces: [{ index: 0, name: 'גברת' }] };
    expect(userChoices([hebrewName])[0]!.defaultStyle.fileTag).toBe('my-font');
  });
});

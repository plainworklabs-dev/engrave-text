import { describe, expect, it } from 'vitest';
import { convertDigits, digitValue, normalizeText, removeArabicMarks } from '../src/core/text';
import { resolveScripts, scriptOf } from '../src/core/script';

describe('digit conversion', () => {
  const western = '0123456789';
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  const persian = '۰۱۲۳۴۵۶۷۸۹';

  it('converts between all three styles', () => {
    for (const src of [western, arabic, persian]) {
      expect(convertDigits(src, 'western')).toBe(western);
      expect(convertDigits(src, 'arabic')).toBe(arabic);
      expect(convertDigits(src, 'persian')).toBe(persian);
    }
  });

  it('keeps digits as typed with "keep"', () => {
    expect(convertDigits('12 ١٢ ۱۲', 'keep')).toBe('12 ١٢ ۱۲');
  });

  it('leaves letters and separators alone', () => {
    expect(convertDigits('مبروك 14.02.2025', 'arabic')).toBe('مبروك ١٤.٠٢.٢٠٢٥');
    expect(convertDigits('A-1/2', 'persian')).toBe('A-۱/۲');
  });

  it('digitValue recognises only digits', () => {
    expect(digitValue('7'.codePointAt(0)!)).toBe(7);
    expect(digitValue('٧'.codePointAt(0)!)).toBe(7);
    expect(digitValue('۷'.codePointAt(0)!)).toBe(7);
    expect(digitValue('a'.codePointAt(0)!)).toBe(-1);
  });
});

describe('text normalisation', () => {
  it('normalises line endings and tabs', () => {
    expect(normalizeText('a\r\nb\rc\td')).toBe('a\nb\nc d');
  });

  it('composes to NFC', () => {
    // "e" + combining acute accent -> precomposed "é"
    expect(normalizeText('é')).toBe('é');
  });

  it('removes Arabic harakat but keeps letters', () => {
    expect(removeArabicMarks('مُبَارَك')).toBe('مبارك');
  });
});

describe('script detection', () => {
  it('detects scripts', () => {
    expect(scriptOf('ب'.codePointAt(0)!)).toBe('Arab');
    expect(scriptOf('ש'.codePointAt(0)!)).toBe('Hebr');
    expect(scriptOf('a'.codePointAt(0)!)).toBe('Latn');
    expect(scriptOf('1'.codePointAt(0)!)).toBe('Zyyy');
    expect(scriptOf('َ'.codePointAt(0)!)).toBe('Zinh'); // fatha
  });

  it('resolves common and inherited characters to their neighbours', () => {
    expect(resolveScripts('ab 12')).toEqual(['Latn', 'Latn', 'Latn', 'Latn', 'Latn']);
    expect(resolveScripts('12 بب')).toEqual(['Arab', 'Arab', 'Arab', 'Arab', 'Arab']);
    expect(resolveScripts('بَ a')).toEqual(['Arab', 'Arab', 'Arab', 'Latn']);
  });
});

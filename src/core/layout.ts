/**
 * Text layout: lines -> bidi runs -> HarfBuzz shaping -> positioned glyphs.
 *
 * Per line (lines are separated by "\n"; there is no automatic wrapping):
 *  1. Base direction: from the first strong character of the line (or of the
 *     whole text if the line has none, e.g. "2025"), unless forced.
 *  2. Bidi embedding levels per character (UAX #9, via bidi-js).
 *  3. Split into runs of equal level AND equal script.
 *  4. Shape each run with HarfBuzz in logical order. The whole line is passed
 *     as context (`addText(line, start, length)`), so Arabic joining is
 *     correct even at run boundaries.
 *  5. Reorder runs visually (UAX #9 rule L2). HarfBuzz already returns the
 *     glyphs of an RTL run in visual (left-to-right) order.
 *
 * Coordinates are in "em" units (1 = the font's units-per-em), y up, with the
 * first line's baseline at y = 0 and later lines below it.
 */
import bidiFactory from 'bidi-js';
import type { EngraveFont } from './font';
import { isRtlScript, resolveScripts, scriptOf, scriptName, COMMON, INHERITED, UNKNOWN } from './script';

export type Align = 'left' | 'center' | 'right';
export type BaseDirection = 'auto' | 'rtl' | 'ltr';

export interface LayoutOptions {
  /** Horizontal alignment of lines, by their ink (visible) extent. */
  align: Align;
  /** Multiplier on the font's natural line height (ascender - descender + lineGap). */
  lineSpacing: number;
  /** Paragraph direction; "auto" detects it per line. */
  direction: BaseDirection;
}

export interface PlacedGlyph {
  font: EngraveFont;
  /** Glyph id in `font`. */
  gid: number;
  /** Glyph origin in em units. */
  x: number;
  y: number;
  /** Index of the line this glyph belongs to. */
  line: number;
}

export interface MissingChar {
  char: string;
  codePoint: number;
  /** ISO 15924 script tag, e.g. "Arab". */
  script: string;
  /** English script name, e.g. "Arabic". */
  scriptName: string;
}

export interface TextLayout {
  glyphs: PlacedGlyph[];
  /** Characters the font has no glyph for (each listed once). */
  missing: MissingChar[];
  lineCount: number;
}

interface Run {
  start: number;
  end: number; // exclusive
  level: number;
  script: string;
}

const bidi = bidiFactory();

/** Direction of the first strong character (bidi classes L, R, AL), or null. */
export function firstStrongDirection(text: string): 'ltr' | 'rtl' | null {
  for (let i = 0; i < text.length; i++) {
    const t = bidi.getBidiCharTypeName(text[i]!);
    if (t === 'L') return 'ltr';
    if (t === 'R' || t === 'AL') return 'rtl';
  }
  return null;
}

/** Splits a line into runs of equal bidi level and equal script. */
function itemize(line: string, levels: Uint8Array): Run[] {
  const scripts = resolveScripts(line);
  const runs: Run[] = [];
  let start = 0;
  for (let i = 1; i <= line.length; i++) {
    if (i === line.length || levels[i] !== levels[start] || scripts[i] !== scripts[start]) {
      runs.push({ start, end: i, level: levels[start]!, script: scripts[start]! });
      start = i;
    }
  }
  return runs;
}

/** Visual order of runs (UAX #9 rule L2), given each run's level. */
export function visualOrder(levels: number[]): number[] {
  const order = levels.map((_, i) => i);
  if (levels.length < 2) return order;
  const max = Math.max(...levels);
  let minOdd = Math.min(...levels);
  if (minOdd % 2 === 0) minOdd++;
  for (let lvl = max; lvl >= minOdd; lvl--) {
    let i = 0;
    while (i < order.length) {
      if (levels[order[i]!]! >= lvl) {
        let j = i;
        while (j + 1 < order.length && levels[order[j + 1]!]! >= lvl) j++;
        // reverse order[i..j]
        for (let a = i, b = j; a < b; a++, b--) [order[a], order[b]] = [order[b]!, order[a]!];
        i = j + 1;
      } else i++;
    }
  }
  return order;
}

/** Lays out `text` (already normalised; "\n" separates lines) with one font. */
export function layoutText(text: string, font: EngraveFont, opts: LayoutOptions): TextLayout {
  const hb = font.hb;
  const upem = font.upem;
  const lineHeight = ((font.ascender - font.descender + font.lineGap) / upem) * opts.lineSpacing;
  const docDirection = firstStrongDirection(text) ?? 'ltr';

  const glyphs: PlacedGlyph[] = [];
  const missing = new Map<number, MissingChar & { order: number }>();
  const lines = text.split('\n');

  lines.forEach((rawLine, lineIndex) => {
    const line = rawLine.trim();
    if (!line) return;
    const baseline = -lineIndex * lineHeight;
    const dir = opts.direction === 'auto' ? (firstStrongDirection(line) ?? docDirection) : opts.direction;
    const { levels } = bidi.getEmbeddingLevels(line, dir);
    const runs = itemize(line, levels);

    const shaped = runs.map((run) => {
      const buffer = new hb.Buffer();
      buffer.addText(line, run.start, run.end - run.start);
      buffer.setDirection(run.level % 2 === 1 ? hb.Direction.RTL : hb.Direction.LTR);
      if (run.script !== COMMON && run.script !== INHERITED && run.script !== UNKNOWN) buffer.setScript(run.script);
      buffer.guessSegmentProperties(); // fills in anything still unset (e.g. language)
      hb.shape(font.font, buffer);
      return buffer.getGlyphInfosAndPositions();
    });

    let penX = 0;
    for (const r of visualOrder(runs.map((r) => r.level))) {
      for (const g of shaped[r]!) {
        const gid = g.codepoint;
        if (gid === 0) {
          const cp = line.codePointAt(g.cluster)!;
          if (!missing.has(cp)) {
            const tag = scriptOf(cp);
            missing.set(cp, {
              char: String.fromCodePoint(cp),
              codePoint: cp,
              script: tag,
              scriptName: scriptName(tag),
              order: lineIndex * 1e6 + g.cluster, // report in reading (logical) order
            });
          }
        } else {
          glyphs.push({
            font,
            gid,
            x: (penX + (g.xOffset ?? 0)) / upem,
            y: baseline + (g.yOffset ?? 0) / upem,
            line: lineIndex,
          });
        }
        penX += g.xAdvance ?? 0;
      }
    }
  });

  alignLines(glyphs, opts.align);
  const missingList = [...missing.values()]
    .sort((a, b) => a.order - b.order)
    .map(({ order: _order, ...m }) => m);
  return { glyphs, missing: missingList, lineCount: lines.length };
}

/**
 * Shifts each line horizontally by its ink (visible) extent:
 * left -> ink starts at x = 0, right -> ink ends at x = 0, center -> ink centred on x = 0.
 * Ink alignment (not advance widths) is what looks centred on a ring or pendant.
 */
function alignLines(glyphs: PlacedGlyph[], align: Align): void {
  const extents = new Map<number, { min: number; max: number }>();
  for (const g of glyphs) {
    const bb = g.font.outline(g.gid).bbox;
    if (!bb) continue;
    const e = extents.get(g.line) ?? { min: Infinity, max: -Infinity };
    e.min = Math.min(e.min, g.x + bb.minX / g.font.upem);
    e.max = Math.max(e.max, g.x + bb.maxX / g.font.upem);
    extents.set(g.line, e);
  }
  for (const g of glyphs) {
    const e = extents.get(g.line);
    if (!e) continue;
    const shift = align === 'left' ? -e.min : align === 'right' ? -e.max : -(e.min + e.max) / 2;
    g.x += shift;
  }
}

/** Summarises missing characters per script, e.g. "This font has no Arabic letters". */
export function describeMissing(missing: MissingChar[], text: string): string[] {
  if (missing.length === 0) return [];
  const byScript = new Map<string, MissingChar[]>();
  for (const m of missing) {
    const list = byScript.get(m.scriptName) ?? [];
    list.push(m);
    byScript.set(m.scriptName, list);
  }
  const usedPerScript = new Map<string, Set<number>>();
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const name = scriptName(scriptOf(cp));
    const set = usedPerScript.get(name) ?? new Set<number>();
    set.add(cp);
    usedPerScript.set(name, set);
  }
  const messages: string[] = [];
  for (const [name, list] of byScript) {
    const used = usedPerScript.get(name)?.size ?? 0;
    const chars = list.map((m) => m.char).join(' ');
    if (name !== 'Common' && name !== 'Other' && list.length >= used) {
      messages.push(`This font has no ${name} letters (${chars}).`);
    } else {
      messages.push(`This font is missing: ${chars}`);
    }
  }
  return messages;
}

/** True if the text contains any right-to-left letters. */
export function hasRtl(text: string): boolean {
  for (const ch of text) if (isRtlScript(scriptOf(ch.codePointAt(0)!))) return true;
  return false;
}

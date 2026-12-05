/**
 * Font comparison sheet: every font file in a folder, rendered by our engine
 * (merged geometry, dark) next to Chrome's own rendering of the same file
 * (orange). They must match letter for letter. Variable fonts are shown at
 * Regular (400) and at their heaviest weight. Also lists letter coverage.
 *
 * Usage (the folder must be inside the project so the dev server can serve it):
 *   npm run font-sheet                        # all bundled fonts (public/fonts)
 *   npm run font-sheet -- _candidates         # a folder of fonts you are considering
 * Then, with `npm run dev` running, open http://localhost:5173/font-sheet.html
 * (font-sheet.html and _candidates/ are git-ignored).
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { engrave, DEFAULT_OPTIONS } from '../src/core/engine';
import { loadFont } from '../src/core/font';

const ROOT = resolve(import.meta.dirname, '..');
const dir = resolve(ROOT, process.argv[2] ?? 'public/fonts');
const out = join(ROOT, 'font-sheet.html');

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const SETS: Record<string, number[]> = {
  arabic: [...range(0x621, 0x63a), ...range(0x641, 0x64a)],
  persian: [0x67e, 0x686, 0x698, 0x6af, 0x6a9, 0x6cc],
  harakat: range(0x64b, 0x652),
  hebrew: range(0x5d0, 0x5ea),
  niqqud: range(0x5b0, 0x5bc),
  latin: [...range(0x41, 0x5a), ...range(0x61, 0x7a)],
  digits: range(0x30, 0x39),
};
const SAMPLES = { arabic: 'حب إلى الأبد', hebrew: 'אהבה לנצח', latin: 'Forever Yours 2025' } as const;

function fontFiles(d: string): string[] {
  return readdirSync(d).flatMap((name) => {
    const p = join(d, name);
    if (statSync(p).isDirectory()) return fontFiles(p);
    return /\.(ttf|otf)$/i.test(name) ? [p] : [];
  });
}

/** URL of a file as served by the Vite dev server (public/ is served at the root). */
function devUrl(file: string): string {
  const rel = relative(ROOT, file).split(sep).join('/');
  return '/' + (rel.startsWith('public/') ? rel.slice('public/'.length) : rel);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const rows: string[] = [];
const faces: string[] = [];
const files = fontFiles(dir).sort();
for (const [i, file] of files.entries()) {
  const bytes = readFileSync(file);
  const name = relative(dir, file).split(sep).join('/');
  try {
    const font = await loadFont(bytes, { key: 'sheet' });
    const cov = Object.entries(SETS).map(([k, cps]) => {
      const n = cps.filter((c) => font.unicodes.has(c)).length;
      return `${k}:${n === cps.length ? 'all' : `${n}/${cps.length}`}`;
    });
    const kind = SETS.arabic!.every((c) => font.unicodes.has(c)) ? 'arabic' : SETS.hebrew!.every((c) => font.unicodes.has(c)) ? 'hebrew' : 'latin';
    const wght = font.axes.find((a) => a.tag === 'wght');
    faces.push(`@font-face{font-family:F${i};src:url('${devUrl(file)}')}`);
    const cells: string[] = [];
    for (const w of wght ? [400, wght.max] : [undefined]) {
      const f = w ? await loadFont(bytes, { key: 'sheet', variations: { wght: w } }) : font;
      const res = engrave(SAMPLES[kind], f, { ...DEFAULT_OPTIONS, size: 10 });
      const g = res.geometry;
      const d = g.rings.map((r) => 'M' + r.map((p) => `${p.x.toFixed(3)} ${(g.height - p.y).toFixed(3)}`).join('L') + 'Z').join('');
      const miss = res.missing.length ? ` <b class=bad>missing ${esc(res.missing.map((m) => m.char).join(''))}</b>` : '';
      cells.push(
        `<div class=cell><small>${w ? `wght ${f.variations.wght}` : ''} ${g.rings.length} outlines${miss}</small>` +
          `<svg viewBox="0 0 ${g.width.toFixed(3)} ${g.height.toFixed(3)}"><path d="${d}"/></svg>` +
          `<div class=css style="font-family:F${i};direction:${kind === 'latin' ? 'ltr' : 'rtl'};${w ? `font-variation-settings:'wght' ${w}` : ''}">${esc(SAMPLES[kind])}</div></div>`,
      );
    }
    const axes = font.axes.map((a) => `${a.tag} ${a.min}-${a.max}`).join(', ');
    rows.push(
      `<div class="row ${kind}"><div class=meta><b>${esc(font.family)}</b> <i>${esc(font.subfamily)}</i><br><code>${esc(name)}</code> ${(bytes.length / 1024).toFixed(0)} KB ${axes}<br><small>${cov.join(' · ')}</small></div>${cells.join('')}</div>`,
    );
  } catch (e) {
    rows.push(`<div class=row><div class=meta><code>${esc(name)}</code> <b class=bad>${esc((e as Error).message)}</b></div></div>`);
  }
}

writeFileSync(
  out,
  `<!doctype html><meta charset=utf-8><title>Font sheet</title><style>${faces.join('')}
body{font:13px system-ui;margin:12px;background:#f6f5f2}
.row{display:flex;gap:14px;align-items:flex-start;background:#fff;margin:6px 0;padding:8px;border-radius:6px}
.meta{width:300px;flex:none}.cell{display:flex;flex-direction:column;gap:2px}
svg{height:44px;fill:#1e293b}.css{font-size:44px;line-height:1.3;color:#b45309;white-space:nowrap}.bad{color:#b91c1c}
.arabic{border-left:6px solid #0f766e}.hebrew{border-left:6px solid #1d4ed8}.latin{border-left:6px solid #a16207}
</style><p>Dark = our engine (what gets engraved). Orange = Chrome's rendering of the same file. Letter forms must match.</p>${rows.join('\n')}`,
);
console.log(`Wrote ${rows.length} fonts to ${out}. With "npm run dev" running, open http://localhost:5173/font-sheet.html`);

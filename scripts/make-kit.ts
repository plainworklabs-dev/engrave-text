/**
 * Builds the "MagicART import test kit": a set of small files that pin down
 * exactly what an engraving program can import (units, curve types, DXF
 * flavour, holes, overlapping pieces), plus a checklist to fill in.
 *
 * Usage:
 *   npm run kit                                   -> writes ./magicart-kit/ and ./magicart-kit.zip
 *   npm run kit -- --zip-only --zip dist/magicart-kit.zip   (used by "npm run build": the
 *                                                    site links to the zip in the footer)
 *
 * The test texts are generic phrases (no personal names).
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strToU8, zipSync } from 'fflate';
import { engrave, type EngraveOptions } from '../src/core/engine';
import { loadFont } from '../src/core/font';
import { buildCurveOutlines, type Geometry } from '../src/core/geometry';
import { layoutText } from '../src/core/layout';
import { commandsToRings } from '../src/core/outline';
import type { PathCmd } from '../src/core/types';
import { calibrationGeometry } from '../src/export/calibration';
import { writeDxfR12, writeDxfR14 } from '../src/export/dxf';
import { writeHpgl } from '../src/export/hpgl';
import { writeSvg, writeSvgCurves } from '../src/export/svg';
import { countVertices } from '../src/core/ring';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const outDir = join(ROOT, arg('--out', 'magicart-kit'));
const zipPath = join(ROOT, arg('--zip', 'magicart-kit.zip'));

const LOVE_FOREVER = 'حب إلى الأبد'; // "Love forever"
const WITH_MARKS = 'مُبَارَكٌ'; // "Congratulations" with harakat
const TWO_LINES = 'حب إلى الأبد\n14.02.2025';

const files: Record<string, string> = {};
const add = (name: string, content: string) => {
  files[name] = content;
};

const ruqaa = await loadFont(await readFile(join(ROOT, 'public/fonts/aref-ruqaa/ArefRuqaa-Regular.ttf')), { key: 'aref-ruqaa' });
const amiri = await loadFont(await readFile(join(ROOT, 'public/fonts/amiri/Amiri-Regular.ttf')), { key: 'amiri' });

const geo = (font: typeof ruqaa, text: string, o: Partial<EngraveOptions>): Geometry => engrave(text, font, o).geometry;

// --- 1. Calibration: size + hole handling
const cal = calibrationGeometry();
add('01-calibration-20x10mm-r14.dxf', writeDxfR14(cal));
add('01-calibration-20x10mm-r12.dxf', writeDxfR12(cal));
add('01-calibration-20x10mm.plt', writeHpgl(cal));

// --- 2. Arabic text, DXF flavours, merged vs not merged
add('02-ruqaa-2mm-merged-r14.dxf', writeDxfR14(geo(ruqaa, LOVE_FOREVER, { size: 2 })));
add('03-ruqaa-2mm-merged-r12.dxf', writeDxfR12(geo(ruqaa, LOVE_FOREVER, { size: 2 })));
add('04-ruqaa-2mm-NOT-merged-r14.dxf', writeDxfR14(geo(ruqaa, LOVE_FOREVER, { size: 2, merge: false })));
add('05-ruqaa-5mm-merged-r14.dxf', writeDxfR14(geo(ruqaa, LOVE_FOREVER, { size: 5 })));
add('06-amiri-harakat-3mm-r14.dxf', writeDxfR14(geo(amiri, WITH_MARKS, { size: 3 })));
add('07-amiri-two-lines-date-4mm-r14.dxf', writeDxfR14(geo(amiri, TWO_LINES, { size: 4 })));
add('08-ruqaa-5mm.plt', writeHpgl(geo(ruqaa, LOVE_FOREVER, { size: 5 })));

// --- 3. SVG units (diagnoses "SVG came in tiny")
add('svg/svg-01-calibration-units-mm.svg', writeSvg(cal, { units: 'mm' }));
add('svg/svg-02-calibration-units-px96.svg', writeSvg(cal, { units: 'px' }));
add('svg/svg-03-calibration-units-pt.svg', writeSvg(cal, { units: 'pt' }));
add('svg/svg-04-calibration-viewbox-only.svg', writeSvg(cal, { units: 'none' }));

// --- 4. SVG curve types (diagnoses "SVG came in blobby")
const K = 0.5522847498307936 * 5; // cubic circle constant for r = 5
const circleCubic: PathCmd[] = [
  { type: 'M', values: [10, 5] },
  { type: 'C', values: [10, 5 + K, 5 + K, 10, 5, 10] },
  { type: 'C', values: [5 - K, 10, 0, 5 + K, 0, 5] },
  { type: 'C', values: [0, 5 - K, 5 - K, 0, 5, 0] },
  { type: 'C', values: [5 + K, 0, 10, 5 - K, 10, 5] },
  { type: 'Z', values: [] },
];
const circleQuad: PathCmd[] = [{ type: 'M', values: [10, 5] }];
const rc = 5 / Math.cos(Math.PI / 8);
for (let i = 0; i < 8; i++) {
  const mid = ((i + 0.5) * Math.PI) / 4;
  const end = ((i + 1) * Math.PI) / 4;
  circleQuad.push({ type: 'Q', values: [5 + rc * Math.cos(mid), 5 + rc * Math.sin(mid), 5 + 5 * Math.cos(end), 5 + 5 * Math.sin(end)] });
}
circleQuad.push({ type: 'Z', values: [] });
const circleRings = commandsToRings(circleCubic, { sx: 1, sy: 1, tx: 0, ty: 0 }, 0.005);
const circleGeom: Geometry = { rings: circleRings, width: 10, height: 10, inkWidth: 10, inkHeight: 10, margin: 0, vertexCount: countVertices(circleRings) };
add('svg/svg-05-circle-10mm-straight-lines.svg', writeSvg(circleGeom));
add('svg/svg-06-circle-10mm-cubic-curves.svg', writeSvgCurves(circleCubic, 10, 10, 'cubic'));
add('svg/svg-07-circle-10mm-quadratic-curves.svg', writeSvgCurves(circleQuad, 10, 10, 'quadratic'));

const ruqaaOpts = { size: 5, sizeMode: 'height', margin: 0, tolerance: 0.005, merge: false, mirror: false } as const;
const ruqaaLayout = layoutText(LOVE_FOREVER, ruqaa, { align: 'center', lineSpacing: 1, direction: 'auto' });
const curves = buildCurveOutlines(ruqaaLayout, ruqaaOpts);
add('svg/svg-08-ruqaa-5mm-straight-lines-merged.svg', writeSvg(geo(ruqaa, LOVE_FOREVER, { size: 5 })));
add('svg/svg-09-ruqaa-5mm-cubic-curves.svg', writeSvgCurves(curves.cmds, curves.width, curves.height, 'cubic'));
add('svg/svg-10-ruqaa-5mm-quadratic-curves.svg', writeSvgCurves(curves.cmds, curves.width, curves.height, 'quadratic'));

add('CHECKLIST.md', await readFile(join(ROOT, 'docs/MAGICART-KIT-CHECKLIST.md'), 'utf8'));

// --- write folder + zip
if (!process.argv.includes('--zip-only')) {
  await rm(outDir, { recursive: true, force: true });
  for (const [name, content] of Object.entries(files)) {
    const p = join(outDir, name);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, content);
  }
  console.log(`Wrote ${Object.keys(files).length} files to ${outDir}`);
}
const zip = zipSync(Object.fromEntries(Object.entries(files).map(([n, c]) => [`magicart-kit/${n}`, strToU8(c)])), { level: 9 });
await mkdir(dirname(zipPath), { recursive: true });
await writeFile(zipPath, zip);
console.log(`Wrote ${zipPath} (${zip.length} bytes)`);

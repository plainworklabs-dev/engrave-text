/**
 * Prints a font's OpenType layout features and the kinds of lookups they use.
 *
 * Usage:  npm run inspect-font -- public/fonts/aref-ruqaa/ArefRuqaa-Regular.ttf
 *
 * Useful when adding a font: it shows whether the font relies on contextual
 * alternates, cursive attachment, mark positioning, etc., which simple
 * shaping libraries do not support.
 */
import { readFile } from 'node:fs/promises';
import { featureSummary } from '../src/core/fontInfo';
import { loadFont } from '../src/core/font';

const path = process.argv[2];
if (!path) {
  console.error('Usage: npm run inspect-font -- <font file>');
  process.exit(1);
}

const font = await loadFont(await readFile(path), { key: 'inspect' });
console.log(`Font: ${font.family}`);
console.log(`Units per em: ${font.upem}`);
console.log(`Ascender/descender/lineGap: ${font.ascender} / ${font.descender} / ${font.lineGap}`);
console.log(`Characters mapped: ${font.unicodes.size}`);
console.log(`Scripts (GSUB): ${font.face.getTableScriptTags('GSUB').join(', ') || '-'}`);
console.log(`Scripts (GPOS): ${font.face.getTableScriptTags('GPOS').join(', ') || '-'}`);
for (const table of ['GSUB', 'GPOS'] as const) {
  console.log(`\n${table} features:`);
  for (const f of featureSummary(font.face, table)) {
    console.log(`  ${f.tag.padEnd(5)} ${f.lookupTypes.join(', ')}`);
  }
}
const axes = font.face.getAxisInfos();
if (Object.keys(axes).length) {
  console.log('\nVariable axes:');
  for (const [tag, a] of Object.entries(axes)) console.log(`  ${tag}: ${a.min} .. ${a.max} (default ${a.default})`);
}

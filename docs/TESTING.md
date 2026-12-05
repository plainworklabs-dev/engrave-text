# Testing

Run everything with `npm run check` (typecheck + tests + build). CI runs the same steps plus ezdxf validation.

## Test suites (`tests/`)

| File | Covers |
|---|---|
| `text.test.ts` | Digit conversion (all styles), normalisation, harakat removal, script detection and resolution |
| `geometry-basics.test.ts` | Bézier flattening stays within tolerance; exact Bézier bounding boxes; ring helpers; union: overlaps merge, holes stay CW, covered holes fill, TrueType/CFF winding normalisation |
| `shaping.test.ts` | Aref Ruqaa uses `curs`/`calt`/`mark`/`mkmk`, and switching them off changes the result; joining forms; Amiri mark positioning; glyph-sequence snapshots; bidi visual order; RTL line with a Western number; multi-line; missing-glyph warnings |
| `engine.test.ts` | Exact ink height/width in mm; margin; empty text; merged output has no remaining overlaps; mirror; tolerance; digits; harakat removal |
| `export.test.ts` | Number formatting; DXF R12/R14 parsed with dxf-parser (every coordinate checked); R14 handles, owners, HANDSEED; ASCII + CRLF; SVG structure and units; exact HPGL; file names; golden files |
| `catalog.test.ts` | Every bundled font: file exists and is a real font, OFL licence next to it, covers every letter of each of its tabs, shapes a sample with no missing letters at exactly 3 mm, variable weight range matches the file; style keys unique; old saved keys still work; Bold really is heavier than Light |
| `fonts-user.test.ts` | Picker preview path; missing letters in previews; `dominantScript` (tab switching); TTC face count; bad face index; font ids; "My fonts" entries (weights, ASCII file tags, loading) |

Fonts for tests are read from `public/fonts/` by `tests/helpers.ts`. Sample texts are generic phrases
(no personal names).

## Snapshots and golden files

- `tests/__snapshots__/shaping.test.ts.snap`: glyph id, cluster, advance and offsets per glyph. A change
  means shaping changed (a harfbuzzjs or font update).
- `tests/golden/*`: byte-exact exporter output (`.gitattributes` keeps them out of line-ending conversion).
- To accept an **intended** change: `npm run test:update`, then review `git diff` and confirm the change is expected.
  If shaping snapshots change, also do the visual check below.

## Reference validation (CI)

`scripts/validate_dxf.py` reads every DXF in `magicart-kit/` and `tests/golden/` with **ezdxf** and fails
on audit errors, open or unexpected entities, or non-ASCII bytes.

Its log prints R14 files as `AC1015`. That is expected: ezdxf upgrades R13/R14 drawings to R2000 in memory
when it loads them. The files themselves still say `AC1014` (checked by `tests/export.test.ts`).

## Visual check against the browser's own rendering

When shaping or a font changes, compare our geometry with Chrome's rendering of the same font
(Chrome uses HarfBuzz too, so they should match glyph for glyph):

1. `npm run dev` and open the page (in the Claude desktop app: browser pane, launch config `engrave-text-dev`).
2. In the developer console, add a reference element:
   ```js
   const s = document.createElement('style');
   s.textContent = '@font-face{font-family:Cmp;src:url(./fonts/aref-ruqaa/ArefRuqaa-Regular.ttf)} #cmp{font-family:Cmp;font-size:100px;direction:rtl;text-align:center;border:2px solid gold}';
   document.head.append(s);
   const d = document.createElement('div'); d.id = 'cmp'; d.textContent = 'حب إلى الأبد';
   document.querySelector('.preview-card').prepend(d);
   ```
3. Type the same text in the app. The gold-framed browser rendering and the preview must show the same letter
   forms, joins, stacking and mark positions. (Done for Aref Ruqaa and Amiri on 2026-12-05: identical.)

To compare many fonts at once: `npm run font-sheet` (all bundled fonts) or `npm run font-sheet -- _candidates`
(a git-ignored folder of fonts you are considering), then open http://localhost:5173/font-sheet.html with
`npm run dev` running. Each font is drawn by the engine (dark) next to Chrome's rendering of the same file
(orange), at Regular and at its heaviest weight, with its letter coverage. They must match letter for letter.
This is how the 38 bundled fonts were chosen.

## UI checks

At desktop and 375 px mobile width: no horizontal scrolling, preview visible, Download reachable,
missing-letter warning shown (try Hebrew text with an Arabic font).

Font picker (browser only, not covered by Node tests):
- Typing Hebrew while an Arabic font is chosen opens the Hebrew tab; the preview warning names that tab.
- A variable font's weight list changes the preview, the size readout and the file name (e.g. `engrave-heebo-bold-3mm-r14.dxf`).
- **My fonts:** add a TTF (button or drop): it appears, is selected, and survives a page reload (IndexedDB).
  A `.txt` and a `.woff2` give clear errors. **Remove** deletes it from storage.
- **Fonts on this computer** (Chrome/Edge): the browser asks for permission once; then a searchable list.
  To test without the permission prompt, replace `window.queryLocalFonts` in the console with a function
  returning `{ family, fullName, postscriptName, style, blob() }` objects built from bundled font files.

## Real-world check

The MagicART kit ([MAGICART-KIT-CHECKLIST.md](MAGICART-KIT-CHECKLIST.md)) is the end-to-end test. Record results in [MAGICART.md](MAGICART.md).

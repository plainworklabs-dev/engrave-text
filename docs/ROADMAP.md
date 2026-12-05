# Roadmap

Each stage ends with something working and testable. Update the checkboxes in the same commit as the work.

## Stage 0: project setup ✅ (2026-12-05)
- [x] Vite + TypeScript (strict) + Preact, Vitest
- [x] CI: typecheck, tests, build, ezdxf DXF validation, GitHub Pages deploy (`.github/workflows/ci.yml`)
- [x] README.md, CLAUDE.md, docs/
- [x] MIT licence for code; OFL licence files next to each font

## Stage 1: first test in MagicART ✅ (2026-12-05)
- [x] HarfBuzz shaping, verified on Aref Ruqaa (curs, calt, mark, mkmk) and Amiri (harakat)
- [x] Bidi (mixed Arabic + numbers/Latin), multiple lines, ink-based alignment, line spacing
- [x] Digit styles: as typed / Western / Arabic-Indic / Persian
- [x] Curve flattening in mm with exact extents; NonZero union; mirror; margin
- [x] Exports: DXF R14 (LWPOLYLINE), DXF R12 (POLYLINE), SVG (mm), PLT/HPGL
- [x] Missing-glyph warnings, with the default download blocked
- [x] Minimal UI with live mm preview; settings saved (text never saved)
- [x] MagicART import test kit + checklist (`npm run kit`, also on the site as `magicart-kit.zip`)
- [ ] **Owner:** run the test kit in MagicART and record the results in [MAGICART.md](MAGICART.md)
- [x] First deploy to GitHub Pages (repo `plainworklabs-dev/engrave-text`, 2026-12-05; CI and ezdxf validation green)

## Stage 2: fonts for all scripts (mostly done 2026-12-05)
- [x] Font picker with tabs **Arabic / Hebrew / English / My fonts**, each font drawn with the customer's text
  (by the real engine), "Missing letters" marks, auto-switch to the tab of the typed script
- [x] 38 bundled OFL families: 12 Arabic, 13 Hebrew, 15 English (2 shared), each compared with Chrome's rendering;
  catalogue checked against the files by `tests/catalog.test.ts` (see [FONTS.md](FONTS.md))
- [x] Variable fonts with a weight choice (Light…Black) (DECISIONS D18)
- [x] **My fonts:** add a font file (TTF/OTF/TTC/WOFF, or drop it) or a font installed on the computer
  (Chrome/Edge); kept in this browser, never uploaded (DECISIONS D19)
- [x] Missing-letter warning points to the tab with suitable fonts
- [ ] **Owner:** try the new fonts on real pieces; say which styles customers ask for that are still missing
- [ ] Font fallback per run (e.g. Latin digits from a second font)
- [ ] Shaping snapshot tests for Hebrew with niqqud and mixed Hebrew + English
- [ ] Preview ruler improvements (dimension arrows)

## Stage 3: exports and options
- [ ] PDF (1:1 vector), EPS, PNG (high DPI with pHYs)
- [ ] DXF R2000 (strict, AutoCAD-compatible) option
- [ ] Outline (stroke) vs filled option for SVG/PDF/EPS/PNG
- [ ] Stroke thickening via Clipper offset + "too thin for the tool" warning
- [ ] Machine presets (localStorage, JSON export/import)
- [ ] Set defaults from the MagicART kit results (SVG units/curves, PLT)

## Stage 4: UI
- [x] Font picker with live previews of the typed text (done in Stage 2, on the main thread; see DECISIONS D20)
- [x] "Use my own font" (TTF/OTF/TTC/WOFF) and Local Font Access (done in Stage 2 as "My fonts")
- [ ] WOFF2 support, only if users ask (DECISIONS D19)
- [ ] UI in English / Arabic / Hebrew with RTL layout
- [ ] Accessibility pass (keyboard, screen reader labels, contrast)

## Stage 5: jewelry extras
- [ ] Ring mode: ring size gives the inner circumference, band width gives the max height, "fits / does not fit"
- [ ] Jewelry symbols (♥ ∞ ⚭ ✦ …) drawn from a built-in vector set when the font lacks them
- [x] Variable-font weights (a list of named weights; done in Stage 2)
- [ ] PWA / offline use after the first visit

## Stage 6 (optional)
- [ ] Text on an arc (pendants, round tags)
- [ ] Batch export of several names (ZIP)
- [ ] Arc-fitted DXF (LWPOLYLINE bulges) for smoother, smaller files
- [ ] Single-line (Hershey-style) fonts for Latin

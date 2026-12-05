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

## Stage 2: text engine for all scripts
- [ ] Bundle Hebrew fonts (Frank Ruhl Libre, David Libre, Heebo, Suez One, Bellefair, Gveret Levin, Solitreo)
- [ ] Bundle English fonts (Cinzel, Cormorant Garamond, Great Vibes, Pinyon Script, Alex Brush, a sans)
- [ ] More Arabic fonts (Reem Kufi, El Messiri, Katibeh, Rakkas)
- [ ] Font fallback per run (e.g. Latin digits from a second font) *or* clear suggestions of fonts that cover the text
- [ ] Shaping snapshot tests for Hebrew and mixed Hebrew + English
- [ ] Preview ruler improvements (dimension arrows)

## Stage 3: exports and options
- [ ] PDF (1:1 vector), EPS, PNG (high DPI with pHYs)
- [ ] DXF R2000 (strict, AutoCAD-compatible) option
- [ ] Outline (stroke) vs filled option for SVG/PDF/EPS/PNG
- [ ] Stroke thickening via Clipper offset + "too thin for the tool" warning
- [ ] Machine presets (localStorage, JSON export/import)
- [ ] Set defaults from the MagicART kit results (SVG units/curves, PLT)

## Stage 4: fonts and UI
- [ ] Font picker with live previews of the typed text (Web Worker)
- [ ] "Use my own font": TTF/OTF/TTC/WOFF from disk, WOFF2 via a lazy-loaded decoder
- [ ] Local Font Access API (`queryLocalFonts`) in Chrome/Edge, with the file picker as fallback
- [ ] UI in English / Arabic / Hebrew with RTL layout
- [ ] Accessibility pass (keyboard, screen reader labels, contrast)

## Stage 5: jewelry extras
- [ ] Ring mode: ring size gives the inner circumference, band width gives the max height, "fits / does not fit"
- [ ] Jewelry symbols (♥ ∞ ⚭ ✦ …) drawn from a built-in vector set when the font lacks them
- [ ] Variable-font weight slider
- [ ] PWA / offline use after the first visit

## Stage 6 (optional)
- [ ] Text on an arc (pendants, round tags)
- [ ] Batch export of several names (ZIP)
- [ ] Arc-fitted DXF (LWPOLYLINE bulges) for smoother, smaller files
- [ ] Single-line (Hershey-style) fonts for Latin

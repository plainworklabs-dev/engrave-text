# Decisions (and why)

Each entry: what was decided, why, and what was rejected. Add new entries at the end. If a decision
is reversed, mark it **Superseded** and link to the new entry; do not delete it.

---

### D1. Static site, no backend, GitHub Pages (2026-12-05)
**Why:** must cost nothing to run, and fonts and customer text must never leave the user's computer.
Every step (shaping, geometry, export) can run in the browser.
**Rejected:** any server-side rendering. It costs money and raises privacy questions.

### D2. Vite + TypeScript (strict) + Preact with hooks (2026-12-05)
**Why:** Vite gives fast builds and first-class WASM support. Strict TypeScript catches geometry bugs.
Preact (about 5 KB) gives components for a UI that will grow (font picker, presets, three UI languages)
at a size that is negligible next to the shaping WASM and the fonts.
**Rejected:** React (about 45 KB, no benefit here); plain DOM (gets messy with i18n, a picker and presets).
`@preact/signals` was planned, but plain hooks are enough so far. Add signals only if state becomes hard to manage.

### D3. HarfBuzz (harfbuzzjs, WASM) for text shaping (2026-12-05)
**Why:** HarfBuzz is the reference OpenType shaper, used by Chrome, Firefox, Android and Inkscape (via
Pango). Our output therefore matches what browsers and the old Inkscape workflow showed.
**Verified** (tests/shaping.test.ts and `npm run inspect-font`): Aref Ruqaa relies on
- GPOS **cursive attachment** (`curs`),
- GSUB **chained contextual alternates** (`calt`),
- **chained contextual** mark positioning (`mark`) and mark-to-mark (`mkmk`),
- multiple-substitution `init/medi/fina`.

Switching `curs` or `calt` off visibly changes the result, and our geometry matched Chrome's own
rendering of the same font (visual check, 2026-12-05).
**Rejected:**
- **opentype.js**: partial Arabic (positional forms, ligatures) but no cursive attachment and no mark
  positioning. Ruqaa letters would not sit on the right baseline and harakat would be misplaced.
- **fontkit**: its own engine with GPOS gaps and slow maintenance, and it would not match browser rendering.

### D4. bidi-js for the Unicode Bidirectional Algorithm (2026-12-05)
**Why:** small pure-JS UAX #9 implementation that passes the conformance tests. We split runs by
bidi level and script, shape each run, then reorder runs ourselves (rule L2, `visualOrder()`).
HarfBuzz mirrors brackets inside RTL runs.

### D5. Clipper2 (`@countertype/clipper2-ts`) for merging overlaps (2026-12-05)
**Why:** robust integer union with the NonZero rule, PolyTree output (outer contours + holes), and
offsetting for future stroke thickening. It is pure TypeScript, so there is no second WASM to load.
Speed is ample for a few thousand points.
**Risk:** single-maintainer port. Mitigated by keeping every Clipper import in `src/core/boolean.ts`,
so it can be swapped for `clipper2-wasm`.
**Rejected:** paper.js booleans (keep curves, but fragile on overlapping cursive shapes),
polygon-clipping/martinez (slower, known robustness bugs).

### D6. Units and orientation: mm, y up, outers CCW, holes CW (2026-12-05)
**Why:** matches DXF/CAD conventions. One convention everywhere prevents sign bugs. Glyph winding is
normalised per glyph before the union, because TrueType and CFF use opposite winding.

### D7. "Text height" = ink height of the whole text block (2026-12-05)
**Why:** what has to fit is the engraved shape (the band width of a ring), not the font's em size.
Width mode is available in the options. Lines are aligned by ink extent, not advance width, because
ink alignment is what looks centred on jewelry.

### D8. Curve flattening: tolerance 0.005 mm by default; extrema always kept (2026-12-05)
**Why:** 5 µm is invisible next to a 0.1 mm cutter and keeps a 2 mm name at a few hundred to a few
thousand points. The segment count comes from a closed-form bound, so output is deterministic.
Each curve's x/y extreme points are added as vertices, so the file's size is exactly the requested
size (found by a failing test: without this, size could be off by up to the tolerance).
Options: Fine 0.001, Normal 0.005, Coarse 0.02.

### D9. Default export: DXF R14 with LWPOLYLINE (2026-12-05)
**Why:** this is exactly the recipe proven in MagicART (the Inkscape "Desktop Cutting Plotter (AutoCAD
DXF R14)" export, base unit mm, LWPOLYLINE on, Béziers flattened). R12 POLYLINE is offered for older software.
R13+ structure (handles, owners, tables, BLOCK_RECORDs, OBJECTS) is written in full, and CI validates it with ezdxf.

### D10. All exported files are ASCII-only geometry (2026-12-05)
**Why:** the MagicART/Inkscape crash. See [MAGICART.md](MAGICART.md). Also CRLF for DXF (AutoCAD style),
group codes right-aligned in 3 columns, `.` decimals, no exponents, no `-0`.

### D11. Overlaps merged by default (2026-12-05)
**Why:** the machine's fill engraves overlapping regions badly. The unmerged output stays available
as an option, and in the test kit for comparison.

### D12. Missing glyphs block the default download (2026-12-05)
**Why:** an engraved ring with a missing letter is a costly mistake. A secondary button allows
exporting without them on purpose.

### D13. Settings persist; the engraved text does not (2026-12-05)
**Why:** shared shop PC; the next customer should not see the previous name.

### D14. Engine on the main thread for now (2026-12-05)
**Why:** measured under 5 ms per update for typical texts. A Web Worker adds complexity that is not
needed yet. Planned for Stage 4 (font picker with many live previews).

### D15. Not doing (for now): G-code, AI, DXF splines, DXF HATCH (2026-12-05)
- **G-code:** it depends on the machine (depth, feeds, fill strategy). Outline-only G-code would trace
  the letters instead of filling them.
- **AI:** modern .ai files are PDF inside. A PDF export (Stage 3) covers it.
- **Splines in DXF:** poorly supported by engraving software. A planned option instead: arc-fitted
  LWPOLYLINE bulges after the union.
- **HATCH fill:** MagicART fills on import ("Fill all object inside").

### D16. Diwani/Thuluth fonts are not bundled (2026-12-05)
**Why:** research found no good-quality OFL Diwani or Thuluth font. Free "Diwani" downloads have unclear licences.
Windows ships **Aldhabi** (Diwani-inspired), which can be used through "Use my own font" (Stage 4).
Revisit if a properly licensed font appears.

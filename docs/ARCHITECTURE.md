# Architecture

## Big picture

```
            Browser (static site on GitHub Pages; no server)
 ┌────────────────────────────────────────────────────────────────────┐
 │ UI (Preact)  src/ui/App.tsx                                         │
 │   text, font, digits, size, options ──► engrave() ──► Preview (SVG) │
 │                                            │                         │
 │                                            └──► exporter ──► Blob ──► download
 │ Fonts: public/fonts/*.ttf (fetched lazily)  or the user's own file  │
 └────────────────────────────────────────────────────────────────────┘
```

`src/core` and `src/export` are plain TypeScript with no DOM dependency. The same code runs in the
browser, in Node for tests, and in `scripts/make-kit.ts`.

## The pipeline (`engrave()` in `src/core/engine.ts`)

```
text
 │ prepareText()          text.ts       NFC, CRLF->LF, tabs->space, digit style, optional harakat removal
 ▼
 │ layoutText()           layout.ts
 │   per line ("\n"):
 │     base direction     first strong char of the line, else of the whole text, else LTR
 │     bidi levels        bidi-js (UAX #9)
 │     runs               split where bidi level OR script changes (script.ts resolves Common/Inherited)
 │     shape each run     HarfBuzz: addText(line, start, len) keeps the whole line as context
 │     visual order       UAX #9 rule L2 on runs (HarfBuzz already outputs RTL runs left-to-right)
 │     missing glyphs     glyph id 0 -> reported, not drawn
 │   align lines by ink   left / center / right on the visible extent of each line
 ▼
 PlacedGlyph[]  (glyph id + position in em units, y up)
 │ buildGeometry()        geometry.ts
 │   ink bbox             exact Bezier bounds of all glyphs (bezier.ts)
 │   scale                mm per em = size / ink height (or width)
 │   flatten              outline.ts + bezier.ts: transform control points to mm, then flatten
 │                        with tolerance in mm; curve extrema are always vertices
 │   orientation          per glyph, so outer = CCW (TrueType draws CW, CFF draws CCW)
 │   merge                Clipper2 NonZero union -> outers (CCW) + holes (CW) (boolean.ts)
 │   mirror, margin
 ▼
 Geometry { rings (mm, y up), width, height, inkWidth, inkHeight, vertexCount }
 │ exporter               src/export/*.ts: Geometry -> ASCII string
 ▼
 file (DXF R14 / DXF R12 / SVG / PLT)
```

## Coordinate systems and units

| Stage | Units | y axis |
|---|---|---|
| Glyph outlines (`font.outline(gid).cmds`) | font units (upem, e.g. 1000 or 2048) | up |
| Layout (`PlacedGlyph.x/y`) | em (1 = font size) | up; first baseline at 0, later lines below |
| Geometry (`Geometry.rings`) | **millimetres**; drawing spans (0,0)..(width,height) | up |
| SVG output | mm (or px/pt for diagnosis) | **down** (the writer flips) |
| HPGL output | plotter units, 40 per mm | up |
| Clipper (inside `boolean.ts` only) | integers, 10,000 per mm (0.1 µm) | up |

## Modules

| Module | Responsibility | Notes |
|---|---|---|
| `core/hb.ts` | Lazy `import('harfbuzzjs')` | The WASM (~440 KB, 183 KB gzipped) loads after the page renders |
| `core/font.ts` | Bytes -> `EngraveFont` (HarfBuzz face+font, metrics, cmap, outline cache) | Rejects WOFF2 for now with a clear message |
| `core/woff.ts` | Sniff TTF/OTF/TTC/WOFF/WOFF2; decode WOFF 1.0 | Uses the platform `DecompressionStream` |
| `core/script.ts` | Unicode script of each character | Uses `\p{Script=…}` regex, so no data tables |
| `core/layout.ts` | Bidi, runs, shaping, visual order, alignment, missing glyphs | One font per layout for now (font fallback is future work) |
| `core/bezier.ts` | Flattening with a closed-form segment count; exact bboxes | Deterministic, no recursion |
| `core/outline.ts` | Commands -> rings; commands bbox; transform | |
| `core/boolean.ts` | `unionRings`, `normalizeGlyphOrientation` | The only Clipper import, so the library can be swapped |
| `core/geometry.ts` | Sizing, placement, merge, mirror, margin; also curve-preserving outlines for diagnostics | |
| `core/engine.ts` | Public API `engrave()` + `DEFAULT_OPTIONS` | |
| `core/fontInfo.ts` | GSUB/GPOS feature -> lookup-type summary | Used by tests and `inspect-font` |
| `export/*` | One file per format + `formats.ts` registry | See [FORMATS.md](FORMATS.md) |
| `fonts/catalog.ts` | Bundled font list, `loadBundledFont` (fetch + cache) | |
| `ui/*` | Preact components, settings persistence, download | Settings saved, text never saved |

## Performance (measured, Stage 1)

- First shape and union of a 12-letter Arabic phrase: about 20 ms. After that, under 5 ms per keystroke.
- So the engine runs on the main thread for now. A Web Worker is planned for Stage 4, when the font
  picker renders many previews at once.
- Bundle: app JS 47 KB gzipped. HarfBuzz JS 11 KB + WASM 183 KB gzipped, loaded lazily. Fonts 110–430 KB each, fetched on demand.

## Build and hosting

- Vite builds to `dist/` with `base: './'`, so every URL is relative and the site works under
  `https://<user>.github.io/engrave-text/` or any other path.
- `harfbuzzjs` is excluded from Vite's dependency pre-bundling. It finds its `.wasm` via
  `new URL('harfbuzz.wasm', import.meta.url)`, which Vite rewrites to the hashed asset in production.
- Build target `es2022` (harfbuzzjs uses top-level await).
- `npm run build` also writes `dist/magicart-kit.zip`, which the footer links to.
- CI (`.github/workflows/ci.yml`) tests, builds, validates DXFs with ezdxf, and deploys `dist/` to GitHub Pages on pushes to `main`.

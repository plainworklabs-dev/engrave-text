# Export formats

All writers take a `Geometry` (closed rings in mm, y up, outers CCW, holes CW; see
[ARCHITECTURE.md](ARCHITECTURE.md)) and return an **ASCII-only** string. Shared helpers are in
`src/export/common.ts`: `fmt()` (4 decimals, always a `.`, `2.0` not `2`), `fmtShort()`, `assertAscii()`, `asciiSlug()`.

File names: `engrave-<font-key>-<height>mm[-r14|-r12].<ext>`, e.g. `engrave-aref-ruqaa-3mm-r14.dxf`.
They are ASCII and never contain the engraved text.

## DXF R14: LWPOLYLINE (default) `src/export/dxf.ts`

- `$ACADVER AC1014`, `$DWGCODEPAGE ANSI_1252`, `$INSUNITS 4` (mm), `$MEASUREMENT 1` (metric),
  `$EXTMIN/$EXTMAX`, `$LIMMIN/$LIMMAX`, `$HANDSEED` (greater than every handle).
- Sections: HEADER, CLASSES (empty), TABLES, BLOCKS, ENTITIES, OBJECTS, EOF.
- TABLES: VPORT (empty), LTYPE (BYBLOCK, BYLAYER, CONTINUOUS), LAYER (`0`), STYLE (STANDARD),
  VIEW, UCS (empty), APPID (ACAD), DIMSTYLE (STANDARD; handle in code 105), BLOCK_RECORD (`*MODEL_SPACE`, `*PAPER_SPACE`).
- BLOCKS: `*MODEL_SPACE` and `*PAPER_SPACE` BLOCK/ENDBLK pairs.
- ENTITIES: one `LWPOLYLINE` per ring: handle, owner = model space BLOCK_RECORD, layer `0`,
  `90` = vertex count, `70 1` = closed, `43 0.0` = constant width, then `10/20` pairs.
- OBJECTS: root DICTIONARY with an `ACAD_GROUP` entry.
- Group codes right-aligned to 3 characters, CRLF line endings (how AutoCAD writes DXF).

## DXF R12: POLYLINE

- `$ACADVER AC1009`, extents and limits. No handles (not required in R12).
- TABLES: LTYPE CONTINUOUS, LAYER `0`. BLOCKS empty.
- ENTITIES: `POLYLINE` (`66 1` vertices follow, `70 1` closed), then `VERTEX` per point, then `SEQEND`.

## SVG `src/export/svg.ts`

- `width="Wmm" height="Hmm" viewBox="0 0 W H"`, so 1 user unit = 1 mm.
- One `<path>`: absolute `M`/`L`/`Z` only, `fill="#000000" fill-rule="nonzero" stroke="none"`.
- No `<text>`, no transforms, no CSS, no metadata. The y axis is flipped (SVG is y-down).
- `units: 'px' | 'pt' | 'none'` and `writeSvgCurves()` (cubic/quadratic Béziers) exist only for the MagicART diagnosis kit.

## PLT / HPGL `src/export/hpgl.ts`

- `IN;PA;SP1;` then per ring `PU x,y;PD x,y,...,x0,y0;`, ending `PU;SP0;`. All on one line (like Inkscape).
- 40 plotter units per mm, rounded to integers (0.025 mm steps). Points that collapse after rounding are dropped.
- Coarse for text under about 3 mm. Prefer DXF there.

## Validation

- `tests/export.test.ts` parses every DXF with **dxf-parser** and checks entity counts, closed flags and
  every coordinate. It also checks handle uniqueness, owner references, `$HANDSEED`, ASCII, CRLF, the SVG structure and exact HPGL output.
- Golden files in `tests/golden/` must match byte for byte.
- CI validates all kit and golden DXFs with **ezdxf** (`scripts/validate_dxf.py`): readable, auditor finds no errors,
  only closed polylines, pure ASCII.

## Planned (see [ROADMAP.md](ROADMAP.md))

PDF, EPS, PNG (Stage 3), DXF R2000 strict, arc-fitted DXF (Stage 6). Not planned: G-code, AI, DXF splines, HATCH (see [DECISIONS.md](DECISIONS.md) D15).

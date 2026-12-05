# CLAUDE.md: start here

This file is the entry point for any AI agent (or developer) working on **Engrave Text**.
Read it fully before changing anything. It links to the detailed docs in `docs/`.

## 1. What this project is

A free, static web tool: **text in any language + a font → engraving-ready vector file (DXF first)**.
It is built for a jewelry shop whose engraving software (REDT **MagicART**) cannot handle Arabic.
It is hosted free on GitHub Pages and has **no backend**: everything (shaping, geometry, export)
runs in the user's browser.

The owner is not a software developer. Explain things in plain language, say what you need from
them and why, and keep the docs complete enough that a new session on a new computer can continue
without them re-explaining anything. Chats are not kept between sessions: write results and decisions
into the docs. Other AI tools read [AGENTS.md](AGENTS.md), which points here. How the project survives a
new computer or a new AI, undoing changes and backups: [docs/CONTINUING.md](docs/CONTINUING.md).

## 2. First thing in a new session: check the environment

Run these. If anything is missing, follow [docs/SETUP.md](docs/SETUP.md) and **ask the owner before
installing software** (for example "OK if I install Node.js LTS with winget?").

```powershell
node --version      # need v22 or newer
npm --version
git --version
gh auth status      # GitHub CLI; the active account must be plainworklabs-dev
git config user.email   # must be the noreply address, never a personal e-mail (public repo)
```

If `git config user.email` shows a personal address, set the repository-only identity from
[docs/SETUP.md](docs/SETUP.md) ("Get the code and run it") before committing.

Then:

```powershell
npm ci              # install exact dependency versions from package-lock.json
npm run check       # typecheck + all tests + production build: must pass before you change anything
```

Windows note: right after installing Node.js, an already-open shell may not see `node` on PATH.
Open a new terminal, or prepend `C:\Program Files\nodejs` to PATH for that command.

## 3. Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server at http://localhost:5173 (or use `.claude/launch.json`, "engrave-text-dev") |
| `npm test` | All Vitest tests (Node; same WASM as the browser) |
| `npm run test:update` | Rewrite snapshots and golden files. Only when a change is intended, then review the diff |
| `npm run typecheck` | TypeScript, strict |
| `npm run build` | Production build into `dist/` (includes `magicart-kit.zip`) |
| `npm run check` | typecheck + test + build. **Run before every commit** |
| `npm run kit` | MagicART import test kit into `./magicart-kit/` and `./magicart-kit.zip` |
| `npm run inspect-font -- <file>` | Print a font's OpenType features and lookup types |
| `npm run font-sheet [-- <folder>]` | Engine vs Chrome comparison of every font in a folder (default `public/fonts`); open http://localhost:5173/font-sheet.html |
| `python scripts/validate_dxf.py <dir>` | Validate DXFs with ezdxf (runs in CI; needs Python and `pip install ezdxf` locally) |

## 4. Hard rules (do not break these)

1. **Exported files are ASCII-only geometry.** No text, labels, `aria-label`, metadata or comments in
   non-Latin scripts. Every exporter ends with `assertAscii()`. (Inkscape's DXF export crashed because
   the Arabic text was hidden in an `aria-label` and Python read it with the Windows Hebrew code page.)
2. **Millimetres, y up.** Core geometry is in mm with y pointing up. Outer contours are CCW and holes CW.
   Rings are closed implicitly (the first point is not repeated). SVG/PNG writers flip y themselves.
3. **Numbers:** always `.` as the decimal point, never exponents, never `-0`. Use `fmt()` / `fmtShort()`
   from `src/export/common.ts`.
4. **Deterministic output.** The same input gives byte-identical files (golden tests depend on it).
5. **Fonts never leave the browser.** No upload, no analytics, no telemetry. Never commit paid fonts or
   fonts with unclear licences. Every bundled font needs its licence file next to it. The user's own
   fonts ("My fonts") may be kept in this browser's IndexedDB, nowhere else.
6. **No backend, no paid services.** It must stay free to run on GitHub Pages.
7. **Never silently drop letters.** Missing glyphs must be reported (`describeMissing`), and the
   default Download is blocked while any are missing.
8. **Do not store the engraved text** in localStorage. It may be a customer's name on a shared shop PC.
   Settings may be stored.
9. **Exported file names are ASCII** and never contain the engraved text.
10. **Overlaps are merged by default** (NonZero union). Glyph orientation must be normalised per glyph
    before the union (`normalizeGlyphOrientation`).

## 5. Where things are

```
src/core/          framework-free engine (browser + Node)
  engine.ts        engrave(text, font, options) -> geometry + warnings; DEFAULT_OPTIONS
  text.ts          normalisation, digit styles, harakat removal
  script.ts        Unicode script detection and resolution (for run splitting)
  layout.ts        lines -> bidi runs -> HarfBuzz shaping -> positioned glyphs; ink alignment
  font.ts          loading fonts (TTF/OTF/TTC/WOFF) into HarfBuzz; variable-font weights; outline cache
  preview.ts       textPreview(): fast SVG path of a text for the font list (same shaping, no merge)
  woff.ts          container sniffing + WOFF 1.0 decoder
  hb.ts            lazy HarfBuzz (WASM) loader
  outline.ts       outline commands -> flattened rings; exact outline bbox
  bezier.ts        curve flattening (tolerance in mm, extrema always kept) and exact bboxes
  boolean.ts       Clipper2 union (the ONLY file importing Clipper)
  ring.ts          area, orientation, cleanup helpers
  geometry.ts      sizing (ink height/width), placement, merge, mirror, margin
  fontInfo.ts      GSUB/GPOS feature and lookup-type introspection
  types.ts         Pt, Ring, BBox, PathCmd, Transform
src/export/        exporters: dxf.ts (R12, R14), svg.ts, hpgl.ts, calibration.ts, formats.ts (registry), common.ts
src/fonts/catalog.ts   bundled families (Arabic/Hebrew/English tabs, files, weights) + loader
src/fonts/userFonts.ts "My fonts": add a file or an installed font, kept in IndexedDB
src/ui/            Preact UI: App.tsx, FontPicker.tsx, fontChoices.ts (bundled + user fonts as one list),
                   Preview.tsx, settings.ts, download.ts
src/styles.css     styles (logical properties, ready for RTL UI)
public/fonts/<id>/ bundled fonts (38 families) + OFL.txt licence files
scripts/           make-kit.ts, inspect-font.ts, font-sheet.ts, validate_dxf.py
tests/             Vitest suites; tests/golden/ = byte-exact exporter outputs; __snapshots__/ = shaping snapshots
docs/              all documentation (see README.md for the index)
.github/workflows/ci.yml   CI (tests, build, ezdxf validation) + GitHub Pages deploy
```

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The reasons behind each choice: [docs/DECISIONS.md](docs/DECISIONS.md).

## 6. How to make common changes

- **Add a bundled font:** follow [docs/FONTS.md](docs/FONTS.md) ("Adding a bundled font"). In short: check the licence (OFL), copy the
  TTF + OFL.txt into `public/fonts/<id>/` (variable files renamed `<Name>-Variable.ttf`), add one line to `FONT_FAMILIES` in
  `src/fonts/catalog.ts`, run `npm test` (`tests/catalog.test.ts` checks it against the file) and `npm run font-sheet` (compare with Chrome).
- **Add an export format:** write `src/export/<fmt>.ts` (pure function `Geometry -> string`, ending with `assertAscii`),
  register it in `src/export/formats.ts`, add parser and golden tests in `tests/export.test.ts`, and document it in
  [docs/FORMATS.md](docs/FORMATS.md).
- **Change a default** (size, tolerance, merge…): `DEFAULT_OPTIONS` in `src/core/engine.ts`. Record why in [docs/DECISIONS.md](docs/DECISIONS.md).
- **Change shaping or layout:** `src/core/layout.ts`. Run the shaping tests. If snapshots change, check visually that the
  result still matches the browser's rendering of the same font (procedure in [docs/TESTING.md](docs/TESTING.md)).
- **UI change:** `src/ui/`. Check it in the browser pane at desktop and mobile (375 px) widths. There must be no horizontal scrolling.

## 7. Definition of done for any change

1. `npm run check` passes.
2. New behaviour has tests. Exporter changes keep the parser and golden tests passing (update goldens only when intended).
3. UI changes have been looked at in a browser (desktop + mobile).
4. **Docs updated in the same change:** this file if rules or structure changed, plus the relevant `docs/*.md`,
   and [docs/ROADMAP.md](docs/ROADMAP.md) status. Undocumented decisions get lost, so write down the "why".
5. Commit messages explain the why. Do not commit `dist/`, `magicart-kit/` or `node_modules/`.
6. Pushing to `main` publishes the live site: ask the owner first. Never force-push `main`; undo a change
   with `git revert`.

## 8. MagicART lessons (summary; full version in [docs/MAGICART.md](docs/MAGICART.md))

- MagicART imports SVG, DXF, PLT (HPGL) and G-code. Its import dialog has "Fill all object inside" and "Group objects".
- **Works:** DXF R14, mm, LWPOLYLINE, curves flattened into straight segments, text converted to outlines.
- **Failed:** plain SVG came in tiny and blobby (units or curve handling; the test kit diagnoses which).
  Inkscape's DXF export crashed on hidden Arabic text (hence the ASCII-only rule).
- Overlapping glyph pieces must be merged, or the machine's fill engraves overlaps badly.
- Real text is tiny (1.5–3 mm inside a ring), so mm precision and the curve tolerance matter.

## 9. Current status and next step

See [docs/ROADMAP.md](docs/ROADMAP.md). Live at https://plainworklabs-dev.github.io/engrave-text/
(repo `plainworklabs-dev/engrave-text`). Stage 1 (engine, exports) and most of Stage 2 (38 fonts in Arabic/Hebrew/English
tabs with live previews, weights, "My fonts") are done. **Waiting on:** the owner's first real test in MagicART (a DXF
from the site; the test kit only if something goes wrong), which decides the SVG/PLT defaults. Record results in
[docs/MAGICART.md](docs/MAGICART.md). Next candidates: Stage 3 exports/options, or font requests from the shop.

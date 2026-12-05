# Engrave Text

**Type text in any language, pick a font, download a clean engraving file.**
A free tool for engraving machines (ring and jewelry engravers, CNC, laser). Arabic, Hebrew,
English and mixed text are shaped correctly, converted to outlines, overlapping pieces are merged,
and the result is saved as **DXF**, SVG or PLT in exact millimetres.

Everything runs in the browser. There is no server: your text and your fonts are never uploaded.

- **Live site:** https://plainworklabs-dev.github.io/engrave-text/ (updates automatically after every push to `main`, see [docs/DEPLOY.md](docs/DEPLOY.md))
- **Status:** Stage 2 of the [roadmap](docs/ROADMAP.md). 38 Arabic, Hebrew and English fonts plus your own fonts;
  DXF R14/R12, SVG and PLT. The MagicART test kit is ready (download it from the link at the bottom of the live site).

## Why this exists

The shop's engraving software (REDT **MagicART**) is not a Unicode program. Typing Arabic in it gives
empty boxes or garbage like `ÓÓíÓ…`. The workaround was slow: Inkscape → text to path → ungroup →
combine → export "DXF R14" with the right settings → import. This tool does all of that in one step.
See [docs/MAGICART.md](docs/MAGICART.md) for what works in MagicART and what does not.

## Using it

1. Type the text. Press Enter for a second line.
2. Pick a font from the **Arabic**, **Hebrew** or **English** tab. Every font shows your own text, so you can
   compare them. Choose a weight (Light … Bold … Black) if the font has several.
   Your own font: **My fonts** → add a font file, or pick a font installed on this computer.
3. Pick a digit style (Western 123456, Arabic ١٢٣٤٥٦ or Persian ۱۲۳۴۵۶; Arabic and Persian differ in 4, 5 and 6)
   and set the text height in mm (the height of the whole engraved text).
4. Click **Download DXF** and import the file into the engraving software.

The preview shows the exact shapes that will be exported, on a millimetre grid.
If the font cannot draw some letters (for example Hebrew in an Arabic-only font), you get a warning
instead of a file with missing letters, and the font list marks which fonts can't write your text.

38 font families are built in (all free under the SIL Open Font License); see [docs/FONTS.md](docs/FONTS.md).

## For developers (and AI agents)

Start with **[CLAUDE.md](CLAUDE.md)**. It is the entry point for anyone (human or AI) working on the code.

```powershell
npm ci          # install dependencies (needs Node.js 22+; see docs/SETUP.md)
npm run dev     # local dev server at http://localhost:5173
npm test        # unit, shaping and exporter tests
npm run check   # typecheck + tests + production build (run before every commit)
npm run kit     # build the MagicART import test kit into ./magicart-kit/
```

### Documentation

| File | What it covers |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Entry point: rules, commands, where things are, how to make common changes |
| [AGENTS.md](AGENTS.md) | Pointer to CLAUDE.md for other AI coding tools |
| [docs/CONTINUING.md](docs/CONTINUING.md) | For the owner: continuing on a new computer or with a new AI, undoing changes, backups |
| [docs/SETUP.md](docs/SETUP.md) | Setting up a new computer from scratch |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How text becomes geometry: pipeline, modules, conventions |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Every important decision and why (libraries, defaults, formats) |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Stages, what is done, what is next |
| [docs/FORMATS.md](docs/FORMATS.md) | Exact structure of each export format |
| [docs/MAGICART.md](docs/MAGICART.md) | MagicART lessons, the test kit, test results |
| [docs/MAGICART-KIT-CHECKLIST.md](docs/MAGICART-KIT-CHECKLIST.md) | The checklist that ships inside the test kit |
| [docs/FONTS.md](docs/FONTS.md) | Bundled fonts, licences, how to add a font |
| [docs/TESTING.md](docs/TESTING.md) | Test strategy, golden files, validation, visual checks |
| [docs/DEPLOY.md](docs/DEPLOY.md) | GitHub repository and GitHub Pages deployment |

### Stack in one line

Vite + TypeScript + Preact · HarfBuzz (WASM) for shaping · bidi-js for direction · Clipper2 for
merging overlaps · Vitest + ezdxf for validation · GitHub Pages hosting.
[docs/DECISIONS.md](docs/DECISIONS.md) explains each choice.

## Licence

Code: [MIT](LICENSE). Bundled fonts: SIL Open Font License 1.1. Each font's licence file sits next to it in `public/fonts/`.

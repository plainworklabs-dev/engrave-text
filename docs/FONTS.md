# Fonts

## Rules

- Bundle **only** fonts whose licence allows redistribution (SIL Open Font License 1.1 preferred).
- Put the licence file **next to** the font: `public/fonts/<folder>/OFL.txt`.
- **Never** commit paid fonts or fonts with unclear licences ("free for personal use" is not enough).
  Users can load such fonts themselves. Their fonts never leave the browser.
- Prefer static TTF instances in the repo (variable-font support is planned for Stage 5).

## Bundled now

| Key | Font | Style | Scripts | Source | Licence |
|---|---|---|---|---|---|
| `aref-ruqaa` / `-bold` | Aref Ruqaa | Ruqaa calligraphy | Arabic, Latin | github.com/google/fonts `ofl/arefruqaa` (upstream: github.com/aliftype/aref-ruqaa) | OFL 1.1 (RFN "EURM10") |
| `amiri` / `-bold` | Amiri | Naskh | Arabic, Latin | github.com/google/fonts `ofl/amiri` (upstream: github.com/aliftype/amiri) | OFL 1.1 |

Use the plain **Aref Ruqaa**, not "Aref Ruqaa Ink": the Ink version is a colour font (COLR/CPAL) meant for screens.

## Planned (Stage 2): check each licence when adding

- **Arabic:** Reem Kufi (Kufi), El Messiri (modern), Katibeh, Rakkas (display).
- **Hebrew:** Frank Ruhl Libre, David Libre (serif), Heebo (sans), Suez One (bold display), Bellefair (elegant),
  **Gveret Levin** (handwriting, AlefAlefAlef, OFL), Solitreo (Sephardic cursive, OFL).
- **English:** Cinzel (engraved capitals), Cormorant Garamond (classic serif), Great Vibes, Pinyon Script, Alex Brush
  (scripts), Josefin Sans or Montserrat (sans).

**Diwani / Thuluth:** no good OFL font was found (2026-12-05). Windows ships **Aldhabi** (Diwani-inspired),
which users can load with "Use my own font" (Stage 4). See [DECISIONS.md](DECISIONS.md) D16.

## Adding a font

1. Confirm the licence (OFL or similar) on the official source page. Download the TTF from the
   official repository (e.g. `https://raw.githubusercontent.com/google/fonts/main/ofl/<family>/...`).
2. Create `public/fonts/<key>/` and put the `.ttf` and its `OFL.txt` there. Check that the first bytes
   are `00 01 00 00` or `OTTO` (a real font, not an HTML error page).
3. Run `npm run inspect-font -- public/fonts/<key>/<File>.ttf` to see its scripts and OpenType features.
4. Add an entry to `BUNDLED_FONTS` in `src/fonts/catalog.ts` (ASCII `key`, `label`, `style`, `scripts`, `file`, `license`).
5. Complex-script fonts (Arabic, Hebrew with marks, connected scripts): add a shaping test in
   `tests/shaping.test.ts` and compare visually with browser rendering (see [TESTING.md](TESTING.md)).
6. Update the table above and [ROADMAP.md](ROADMAP.md).

## Users' own fonts (Stage 4)

- File picker: TTF, OTF, TTC (face index), WOFF (decoded in `src/core/woff.ts`); WOFF2 via a lazily loaded decoder.
- Chrome/Edge: Local Font Access API (`window.queryLocalFonts()`, needs a user gesture and permission)
  lists installed fonts, e.g. Windows' Aldhabi, Traditional Arabic, Sakkal Majalla.
- The UI must say clearly that fonts stay on the computer.

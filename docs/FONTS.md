# Fonts

## Rules

- Bundle **only** fonts whose licence allows redistribution (SIL Open Font License 1.1).
- Put the licence file **next to** the font: `public/fonts/<id>/OFL.txt`.
- **Never** commit paid fonts or fonts with unclear licences ("free for personal use" is not enough).
  Users can load such fonts themselves under **My fonts**. Their fonts never leave the browser.
- Variable fonts are fine (one file, many weights). Save them as `<Name>-Variable.ttf`
  (Google's file names contain `[wght]`, which breaks URLs and PowerShell paths).
- Only add fonts that are usable for engraving at 2–3 mm. Hairline scripts and novelty fonts were left out on purpose.

## The picker

The font card has four tabs: **Arabic**, **Hebrew**, **English** and **My fonts**. Every row draws the
customer's text (or a sample if the text has no letters of that tab's script) with the real engine, so
the preview is exactly what gets engraved. A row is marked "Missing letters" if the font cannot write
the text. Fonts download only when their row scrolls into view. The chosen font shows a **weight** list
(Light … Black) when it has more than one style.

When the typed text changes script (e.g. from Arabic to Hebrew), the picker opens that script's tab.

## Bundled now (38 families, all OFL 1.1)

Source for all but one: the official Google Fonts repository, `github.com/google/fonts/tree/main/ofl/<name>`.
Gveret Levin comes from its own official repository, `github.com/AlefAlefAlef/gveret-levin`.

**Arabic**

| Id | Font | Style | Weights |
|---|---|---|---|
| `aref-ruqaa` | Aref Ruqaa | Ruqaa calligraphy | Regular, Bold |
| `amiri` | Amiri | Naskh, classic book style | Regular, Bold |
| `noto-naskh-arabic` | Noto Naskh Arabic | Naskh, clear and simple | variable 400–700 |
| `mirza` | Mirza | Naskh, elegant display | Regular, Bold |
| `noto-nastaliq-urdu` | Noto Nastaliq | Nastaliq (Persian calligraphy) | variable 400–700 |
| `reem-kufi` | Reem Kufi | Kufi, geometric | variable 400–700 |
| `qahiri` | Qahiri | Kufi, Fatimid style | Regular |
| `el-messiri` | El Messiri | Modern, rounded | variable 400–700 |
| `cairo` | Cairo | Modern sans | variable 200–1000 |
| `lemonada` | Lemonada | Playful, rounded | variable 300–700 |
| `katibeh` | Katibeh | Calligraphic display | Regular |
| `rakkas` | Rakkas | Bold display | Regular |

**Hebrew**

| Id | Font | Style | Weights |
|---|---|---|---|
| `frank-ruhl-libre` | Frank Ruhl Libre | Classic serif | variable 300–900 |
| `david-libre` | David Libre | Serif (David) | Regular, Medium, Bold |
| `noto-serif-hebrew` | Noto Serif Hebrew | Serif, clear | variable 100–900 |
| `bona-nova` | Bona Nova | Elegant serif (also in English) | Regular, Bold, Italic |
| `bellefair` | Bellefair | Elegant, high contrast | Regular |
| `suez-one` | Suez One | Bold serif display | Regular |
| `heebo` | Heebo | Modern sans | variable 100–900 |
| `assistant` | Assistant | Sans, light and clean | variable 200–800 |
| `rubik` | Rubik | Rounded sans (also in Arabic and English) | variable 300–900 |
| `secular-one` | Secular One | Bold sans display | Regular |
| `karantina` | Karantina | Condensed display | Light, Regular, Bold |
| `amatic-sc` | Amatic SC | Hand-drawn, tall (also in English) | Regular, Bold |
| `gveret-levin` | Gveret Levin | Handwriting | Regular |

**English**

| Id | Font | Style | Weights |
|---|---|---|---|
| `great-vibes` | Great Vibes | Flowing script | Regular |
| `pinyon-script` | Pinyon Script | Formal copperplate script | Regular |
| `alex-brush` | Alex Brush | Brush script | Regular |
| `allura` | Allura | Elegant script | Regular |
| `parisienne` | Parisienne | Casual script | Regular |
| `italianno` | Italianno | Italic calligraphy | Regular |
| `petit-formal-script` | Petit Formal Script | Formal script, sturdy | Regular |
| `dancing-script` | Dancing Script | Lively script | variable 400–700 |
| `sacramento` | Sacramento | Monoline script | Regular |
| `cinzel` | Cinzel | Engraved Roman capitals | variable 400–900 |
| `cinzel-decorative` | Cinzel Decorative | Decorative capitals | Regular, Bold, Black |
| `cormorant-garamond` | Cormorant Garamond | Classic serif | variable 300–700, upright + italic |
| `playfair-display` | Playfair Display | High-contrast serif | variable 400–900, upright + italic |
| `montserrat` | Montserrat | Geometric sans | variable 100–900 |
| `josefin-sans` | Josefin Sans | Elegant geometric sans | variable 100–700 |

Weights below 300 are not offered: those strokes are too thin to engrave at ring sizes (`MIN_OFFERED_WEIGHT`).

Use the plain **Aref Ruqaa**, not "Aref Ruqaa Ink": the Ink version is a colour font (COLR/CPAL) meant for screens.

### How they were chosen (2026-12-05)

About 90 candidate files were rendered with our engine next to Chrome's own rendering of the same font
(`npm run font-sheet`, see [TESTING.md](TESTING.md)); every kept font matched letter for letter, at Regular
and at its heaviest weight, in each script of its tabs. Left out, and why:

- **Too thin for 2–3 mm engraving:** Vibes (Arabic hairline), Monsieur La Doulaise, Tangerine.
- **Hard to read for most customers:** Solitreo (Sephardic cursive), Noto Rashi Hebrew (Rashi script),
  Blaka (Arabic blackletter), Playpen Sans Hebrew (children's handwriting).
- **Near-duplicates of a kept font:** Scheherazade New and Lateef (Amiri/Noto Naskh cover Naskh), Gulzar
  (Noto Nastaliq is smaller and has weights), Tajawal and Changa (Cairo), Kufam (Reem Kufi), Lalezar and
  Jomhuria (Rakkas), Marhey (Lemonada), Alef and Miriam Libre (Heebo/Assistant), EB Garamond and Lora
  (Cormorant/Playfair), Kaushan Script.

**Diwani / Thuluth:** no good OFL font exists (see [DECISIONS.md](DECISIONS.md) D16). Shops can use fonts
installed on their PC (e.g. Windows' **Aldhabi**, or Office's DecoType fonts) through **My fonts →
Fonts on this computer**.

## Adding a bundled font

1. Confirm the licence (OFL) on the official source page. Download the TTF and `OFL.txt` from the
   official repository (e.g. `https://github.com/google/fonts/tree/main/ofl/<name>`). Rename variable files
   to `<Name>-Variable.ttf`.
2. Create `public/fonts/<id>/` (kebab-case id) and put the `.ttf` files and `OFL.txt` there.
3. Run `npm run inspect-font -- public/fonts/<id>/<File>.ttf` to see its scripts, features and weight axis.
4. Add one line to `FONT_FAMILIES` in `src/fonts/catalog.ts`: id, name, short style, picker tabs (main
   one first), and its files, each with its weight (a number) or its variable range (`[min, max]`).
5. Run `npm test`. `tests/catalog.test.ts` checks automatically that the files exist, have the licence,
   cover every letter of each tab, shape a sample without missing letters, and that the weight range is right.
6. Compare with Chrome's rendering: `npm run font-sheet`, then open http://localhost:5173/font-sheet.html
   with `npm run dev` running ([TESTING.md](TESTING.md)). To weigh up several candidates first, put them in
   `_candidates/` (git-ignored) and run `npm run font-sheet -- _candidates`.
7. Update the table above and [ROADMAP.md](ROADMAP.md).

## Users' own fonts ("My fonts")

- **Add a font file…** (or drop it on the tab): TTF, OTF, TTC (every font in the collection is added) and WOFF.
  WOFF2 is refused with a clear message (see DECISIONS D19).
- **Fonts on this computer…** (Chrome/Edge): uses the Local Font Access API (`window.queryLocalFonts()`).
  The browser asks once for permission. The list has a search box and shows each name in its own font.
- Added fonts are stored in this browser's **IndexedDB** (`engrave-text` → `user-fonts`), so they are still
  there next time on this computer. They are never uploaded. **Remove** deletes them.
  If the browser cannot store them (private mode), they last for the current visit.
- Variable fonts get the same weight list as bundled ones.
- Code: `src/fonts/userFonts.ts` (storage and import), `src/ui/fontChoices.ts` (picker entries), `src/ui/FontPicker.tsx`.

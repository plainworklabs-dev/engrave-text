# MagicART: lessons, test kit, results

## Background

The shop engraves rings with a **REDT Magic** engraving machine driven by **MagicART**, REDT's
2D engraving software for Windows. MagicART is not a Unicode program: typing Arabic gives empty boxes
or mojibake (`ÓÓíÓ…`), so Arabic text has to arrive as vector outlines.

### The manual workaround this tool replaces

Inkscape → type the text → Object to Path → Ungroup (repeatedly) → Combine (Ctrl+K) →
Clean Up Document → Save a Copy as **"Desktop Cutting Plotter (AutoCAD DXF R14)"** with
**Base unit = mm**, **"Use LWPOLYLINE" ON**, **"Flatten Béziers" ON** → import into MagicART.

## What we know

**MagicART imports:** SVG, DXF, PLT (HPGL), G-code. The import dialog has **"Fill all object inside"**
and **"Group objects"** options.

**Worked:** DXF R14, units mm, LWPOLYLINE, curves flattened into straight segments, text converted to outlines.

**Failed:**
1. **Plain SVG** came in tiny and blobby. Possible causes: units (px vs mm, or a DPI assumption),
   transforms, or poor handling of Bézier curves. The test kit separates these causes.
2. **Inkscape's DXF exporter crashed.** The original Arabic text was still hidden in the SVG as an
   `aria-label`, and Python read the file with the Windows Hebrew code page.
   **Rule:** our files contain only geometry and are pure ASCII.

**Other requirements:**
- Overlapping glyph pieces (very common in Ruqaa and at Arabic letter joins) must be merged into clean
  outlines plus holes. Otherwise the fill engraves overlaps badly.
- Text inside a ring is often only **1.5–3 mm** tall, so mm precision and the flattening tolerance matter.
- Customers want Western (0123), Arabic-Indic (٠١٢٣٤٥٦) or Persian (۰۱۲۳۴۵۶) digits. Arabic and Persian
  digits differ only in 4, 5 and 6 (٤٥٦ vs ۴۵۶). Arab customers expect the Arabic ones.

## The import test kit

Build it with `npm run kit` (writes `magicart-kit/` and `magicart-kit.zip`). It is also on the live site:
footer link "import test kit". The checklist that ships inside it is
[MAGICART-KIT-CHECKLIST.md](MAGICART-KIT-CHECKLIST.md).

| Files | Question they answer |
|---|---|
| `01-calibration-20x10mm-*.dxf/.plt` | Is the scale exact? Are holes left empty when filling? |
| `02/03` Ruqaa 2 mm merged, R14 vs R12 | Does R12 work as well as R14? |
| `04` Ruqaa 2 mm NOT merged | Do overlaps really cause fill problems in MagicART? |
| `05` Ruqaa 5 mm | Smoothness of flattened curves |
| `06` Amiri with harakat | Small separate marks import and fill |
| `07` two lines with a date | Mixed direction, multi-line |
| `08` Ruqaa PLT | Does HPGL import at the right size? |
| `svg-01..04` calibration in mm / px / pt / viewBox only | Which SVG unit convention MagicART honours (the "tiny" problem) |
| `svg-05..07` circle as lines / cubic / quadratic | Which curve types MagicART draws correctly (the "blobby" problem) |
| `svg-08..10` Ruqaa as lines / cubic / quadratic | The same, on real text |

## Results log

Record each test session here (date, MagicART version, import options, results per file number,
conclusions, and which defaults were changed because of them).

_No results yet. Waiting for the first run of the kit at the shop._

## Open questions

- MagicART version and whether a newer one (MagicEngrave, based on MagicArt 7) changes import behaviour.
- Does MagicART honour SVG `width`/`height` units, or assume a DPI?
- Does MagicART handle quadratic (`Q`) or cubic (`C`) Bézier commands, or only line segments?
- Is PLT imported at 40 units/mm, or does it need a scale setting?

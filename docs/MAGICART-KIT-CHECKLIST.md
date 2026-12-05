# MagicART import test kit: checklist

This kit finds out exactly which files MagicART (or any engraving program) imports correctly.
It takes about 15 minutes. Write the results in the table at the end and send them back.
Each answer decides a default in Engrave Text.

The test text is **حب إلى الأبد** ("Love forever"). The calibration shape is a
**20 × 10 mm rectangle with a 10 × 5 mm hole in the middle**.

## Before you start

- In MagicART, open a new, empty job.
- Import every file the same way: **File → Import**. Keep the import options the same for all files.
  Write down which options you used (for example "Fill all object inside: ON, Group objects: ON").
- After each import, select the object and read its **width and height** from MagicART's size or position readout.

## Part 1: DXF (the format that already works)

| # | File | What to check |
|---|------|---------------|
| 1 | `01-calibration-20x10mm-r14.dxf` | Size is exactly **20.00 × 10.00 mm**? With fill on, is the **hole empty** (not filled)? |
| 2 | `01-calibration-20x10mm-r12.dxf` | Same as 1. Does the older R12 format import too? |
| 3 | `02-ruqaa-2mm-merged-r14.dxf` | Height is **2.00 mm**? Does the text look smooth and correct? Are the letters filled cleanly? |
| 4 | `03-ruqaa-2mm-merged-r12.dxf` | Same as 3, in R12. |
| 5 | `04-ruqaa-2mm-NOT-merged-r14.dxf` | This one has the overlapping pieces **not** merged. Compare it with file 3: do you see gaps, double fill or white lines where letters join? (We expect file 3 to look better.) |
| 6 | `05-ruqaa-5mm-merged-r14.dxf` | Height **5.00 mm**? Zoom in on the curves: smooth, or visibly faceted? |
| 7 | `06-amiri-harakat-3mm-r14.dxf` | Are the small vowel marks (harakat) above and below the letters present and filled? |
| 8 | `07-amiri-two-lines-date-4mm-r14.dxf` | Two lines, with the date `14.02.2025` written left-to-right. Total height **4.00 mm**? |

## Part 2: PLT / HPGL

| # | File | What to check |
|---|------|---------------|
| 9 | `01-calibration-20x10mm.plt` | Size **20.00 × 10.00 mm**? Hole empty? (If the size is wrong, write down the size you see.) |
| 10 | `08-ruqaa-5mm.plt` | Height **5.00 mm**? Smooth? |

## Part 3: SVG (finding out why SVG came in "tiny and blobby")

**Units** (folder `svg`). Write down the size MagicART shows for each one:

| # | File | Expected if units are handled correctly |
|---|------|------|
| 11 | `svg-01-calibration-units-mm.svg` | 20 × 10 mm |
| 12 | `svg-02-calibration-units-px96.svg` | 20 × 10 mm |
| 13 | `svg-03-calibration-units-pt.svg` | 20 × 10 mm |
| 14 | `svg-04-calibration-viewbox-only.svg` | Unknown. Write down what you get |

**Curves.** Does the shape look right (a smooth circle and clean letters), or blobby and distorted?

| # | File | Shape uses |
|---|------|------|
| 15 | `svg-05-circle-10mm-straight-lines.svg` | Only straight segments |
| 16 | `svg-06-circle-10mm-cubic-curves.svg` | Cubic Bezier curves (`C`) |
| 17 | `svg-07-circle-10mm-quadratic-curves.svg` | Quadratic Bezier curves (`Q`) |
| 18 | `svg-08-ruqaa-5mm-straight-lines-merged.svg` | Straight segments, overlaps merged |
| 19 | `svg-09-ruqaa-5mm-cubic-curves.svg` | Cubic curves, overlaps NOT merged |
| 20 | `svg-10-ruqaa-5mm-quadratic-curves.svg` | Quadratic curves, overlaps NOT merged |

## Part 4: a real engraving (optional, recommended)

Engrave file 3 (`02-ruqaa-2mm-merged-r14.dxf`) on a scrap piece or test ring. Did it come out cleanly?

## Results (fill in and send back)

MagicART version (Help → About): ________  Import options used: ________________

| # | Imported? (yes/no) | Size shown (mm) | Looks right? | Notes |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |
| 6 | | | | |
| 7 | | | | |
| 8 | | | | |
| 9 | | | | |
| 10 | | | | |
| 11 | | | | |
| 12 | | | | |
| 13 | | | | |
| 14 | | | | |
| 15 | | | | |
| 16 | | | | |
| 17 | | | | |
| 18 | | | | |
| 19 | | | | |
| 20 | | | | |

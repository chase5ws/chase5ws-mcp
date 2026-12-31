---
name: docx-check
description: >-
  Runs mechanical checks on a finished .docx before delivery: real heading styles, table of contents, duplicate
  captions, references to figures or tables that do not exist, oversized or blurry images, narrow table columns,
  spacing around Chinese punctuation, tiny text, filler text and leftover placeholders. Also makes a PDF with a
  filled table of contents and finds half-empty pages. Use when a Word file is built and about to be handed over.
  Not for writing the content (use tech-doc or proposal-doc) or for slides (use deck-check).
  (Word 檢查、檢查 docx、文件檢查、目錄空白、圖表編號、交件前檢查)
---

# docx-check: mechanical checks for a finished Word file

Goal: catch the structure and text faults that a machine finds reliably. Run it after the `.docx` is built and validated, before you render it to PDF and look at the pages. It reads the real text and structure through python-docx, not LibreOffice's rendering.

## Scale it

- A letter or a one-page file: step 1, then look at the page. A missing table of contents is fine there.
- A report or specification: all three steps, then look at every page.

## 1. Check the .docx

```bash
python3 check_docx.py file.docx [--diagram-font 13 --diagram-dpi 192]
```

Get the script with `skill_load { name: "docx-check", file: "check_docx.py" }` and save it next to the document. It needs `python-docx`; install that into a venv or scratch folder, never into the user's project.

| Level | Finding |
|---|---|
| FAIL | No paragraph uses a Heading style, or a heading is empty |
| FAIL | Duplicate caption (`圖 3` twice) |
| FAIL | A reference with no caption behind it (`見表 24` or `see Table 24`, but no such caption) |
| FAIL | An image wider than the widest text area |
| FAIL | A space next to full-width punctuation |
| FAIL | Text under 8 pt |
| FAIL | Filler text (lorem ipsum, TODO, TBD) |
| WARN | Heading levels jump (1 → 3) |
| WARN | No table of contents field (fine for short documents) |
| WARN | Tracked changes are present: inserted text is not checked, so run again on a copy with all changes accepted |
| WARN | A picture below 150 dpi at its placed width, which prints blurry: export it at 2× |
| WARN | With both `--diagram-font` and `--diagram-dpi`: a diagram whose text prints under 7 pt |
| WARN | Chinese and numbers spaced on some lines and tight on others: pick one style |
| WARN | A table column narrower than its longest code identifier, which may wrap mid-word: widen it, shrink the description column, or use a landscape section |
| INFO | How many `【待補：…】` placeholders ("to be supplied"; also 待填, 待確認 and `[TBC …]`) remain: list each in the document's open-items section and in the reply |

- Printed size of diagram text = font size in px × 0.75 × placed width in inches × dpi ÷ image width in px. `--diagram-font` is the size used in the diagram source (PlantUML sizes are pixels); `--diagram-dpi` is the rendering dpi (PlantUML: 96, or 192 with `-Sdpi=192`).
- A caption is a body paragraph that starts with 圖, 表, `Figure` or `Table`, then a number, then a colon or a full stop.
- The script exits with 1 on any FAIL.

## 2. Make a PDF with a filled table of contents

LibreOffice leaves a table of contents blank when it was never updated, so a PDF made with `soffice --convert-to pdf` shows an empty contents page. Use this instead:

```bash
python3 toc_pdf.py file.docx file.pdf
```

Get it with `skill_load { name: "docx-check", file: "toc_pdf.py" }`. It needs LibreOffice's Python module `uno`. It updates every index, then exports; the input file is not changed. If it warns that an index is still empty, the heading styles carry no outline level: set it (docx-js: `outlineLevel`) and run again. Hand over the original `.docx` and this PDF.

`--docx out.docx` also saves a LibreOffice copy with the contents filled in. That round trip can change Word styling, so use it only when no one will open the file in Word.

## 3. Find half-empty pages

```bash
python3 page_gaps.py file.pdf [--max-empty 0.33]
```

Get it with `skill_load { name: "docx-check", file: "page_gaps.py" }`. It needs `pdfplumber`. It warns when more than a third of a page is empty because the next page opens with a picture that did not fit. Fix it by shrinking the figure, moving it after the following paragraph, or splitting the diagram. A chapter that ends early before a page break is not reported.

## Before saying done

- [ ] `check_docx.py` exits 0, and every WARN is fixed or explained in the reply.
- [ ] The PDF was made with `toc_pdf.py`, its contents page is filled, and `page_gaps.py` gives no unexplained warning.
- [ ] Every page of the PDF was looked at. The scripts do not judge content, diagrams or page layout.
- [ ] For a systems analysis or OOP document, `scripts/check_uml.py` from `tech-doc` was run too.
- [ ] Every remaining placeholder is in the open-items section and in the reply.

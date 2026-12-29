---
name: docx-check
description: Mechanical checks on a finished .docx before delivery: real Heading styles and level jumps, TOC field, duplicate captions, references to figures or tables that don't exist, images wider than the text area, table columns too narrow for code identifiers, spacing around Chinese punctuation and numbers, tiny text, filler text, and a count of 【待補】 items.
---

# docx-check — mechanical checks for a finished Word file

Run it after the `.docx` is built and validated, before rendering it to PDF and looking at the pages. It reads the document through python-docx, so it checks the real text and structure, not LibreOffice's rendering.

```bash
python3 check_docx.py file.docx
```

Get the script with `skill_load { name: "docx-check", file: "check_docx.py" }` and save it next to the document. Needs `python-docx` (install into a venv or scratch folder, never into the user's project).

What it reports:
- FAIL: no Heading-style paragraphs, an empty heading, a duplicate caption (圖 3 twice), a reference such as 「見表 24」 with no caption 表 24, an image wider than the widest text area, a space next to full-width punctuation, text under 8 pt, filler text (lorem, TODO).
- WARN: heading level jumps (1 → 3), no TOC field, a picture below 150 dpi at its placed width (blurry in print; export at 2×), with `--diagram-font 13 --diagram-dpi 192` any diagram whose text prints under 7 pt (PlantUML font size in px × 0.75 × placed inches × dpi ÷ image px), Chinese and numbers spaced on some lines and tight on others, a table column narrower than its longest code identifier (it may wrap mid-word: widen it, shrink the description column, or use a landscape section).
- INFO: how many 【待補】 items remain; list each in 待確認事項 and in the reply.

Exit 1 on any FAIL. Captions are recognised as body paragraphs starting with 圖／表／Figure／Table, a number and a colon. It does not judge content, diagrams or page layout: render the PDF and look at every page, and for SA/OOP documents also run `tech-doc`'s `scripts/check_uml.py`.

PDF with a filled TOC: LibreOffice leaves an un-updated TOC blank, so a PDF made with `soffice --convert-to pdf` shows an empty 目錄 page. Run `python3 toc_pdf.py file.docx file.pdf` instead (get it with `skill_load { name: "docx-check", file: "toc_pdf.py" }`; needs LibreOffice's Python `uno`). It updates every index, then exports. Hand over the original .docx and this PDF. `--docx out.docx` also saves a LibreOffice copy with the TOC filled, but that round trip can change Word styling: use it only when no one will open the file in Word.

Half-empty pages: after making the PDF, run `python3 page_gaps.py file.pdf` (get it with `skill_load { name: "docx-check", file: "page_gaps.py" }`; needs `pdfplumber`). It warns when a page is more than a third empty because the next page starts with a picture that did not fit. Fix by shrinking the figure, moving it after the following paragraph, or splitting the diagram; a chapter that ends early before a page break is not reported.

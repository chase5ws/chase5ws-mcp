---
name: file-tools
description: >-
  How to convert and edit files with this skill's own script: images between jpg,
  png, webp, avif, gif, tiff and svg (圖片轉檔、縮圖); Word/PowerPoint/Excel to
  PDF (word 轉 pdf、ppt 轉 pdf); and PDF editing — merge (合併), split (拆分),
  reorder/delete/rotate pages, watermark (浮水印), place text, signatures or
  images on pages, images ↔ PDF. Use when the user asks for any of these.
---

# file-tools

One simple image: use what the computer already has (`sips`, `magick`, `cwebp`, Pillow) and do not fetch this script. `sips` may not write webp; if it fails once, use another tool.

Run the script in this skill's folder:

```bash
node scripts/filetool.mjs image_convert '{"input":"/Users/me/Downloads/a.png","to":"webp","width":800}'
node scripts/filetool.mjs --help
```

It runs on this computer only and opens no port. Pass `-` instead of the JSON
to read it from stdin. If your MCP connection has tools with the same names, they take the same
arguments; the script works without them.

Use absolute paths (or paths relative to the output folder). Results land in
`files/images/` or `files/pdf/` under the output folder unless you pass
`output`. Do not pass the source as `output`: that overwrites it. The script
prints JSON with the output path; tell the user where it is.

## What it may open

- Folders: `Desktop`, `Documents`, `Downloads`, `Pictures`, `code` in the home
  folder, and the output folder. Links are followed first, then checked. Add a
  folder only when the user asks: `FILE_TOOLS_ROOTS=/path/one:/path/two`.
- Types: images, PDF and Office files only.
- Refused: hidden files and folders, key files (`.pem`, `.key`, `.p12`…), and
  names containing password, token, secret, cookie, key, 密碼, 金鑰 and the like.
  Never rename or copy a refused file to get around this; ask the user.
- The check looks at names, not contents.

## Tools

| Task | Tool | Notes |
|---|---|---|
| 圖片轉格式 / 縮放 | `image_convert` | `to`: jpg png webp avif gif tiff svg. `width`/`height` keep the ratio (`fit: inside`). jpg has no transparency → `background`. |
| 點陣圖 → SVG | `image_convert` `to: "svg"` | Traced vector, an approximation. Fine for logos, icons, flat art; photos become posterised. `colors` 2–64 (default 16). Say this to the user. |
| SVG → 點陣圖 | `image_convert` | Set `width` for a sharp result. |
| Word / PPT / Excel → PDF | `doc_to_pdf` | LibreOffice. Fonts missing on the computer change the layout; for Chinese install Noto CJK. |
| 看頁數 / 頁面大小 | `pdf_info` | Call before editing. |
| 合併 | `pdf_merge` | `inputs` in order; `{ path, pages: "1-3" }` takes part of a file. |
| 拆分 | `pdf_split` | `ranges: ["1-3","4-"]` or `every: 1` (one file per page). |
| 刪頁 / 重排 / 旋轉 | `pdf_organize` | `keep: "3,1,2-5"` (new order), `remove: "2"`, `rotate: 90` + `rotatePages`. |
| 浮水印 | `pdf_watermark` | `text` or `image`; `layout: center|tile`; `opacity` 0.2 default, `angle` 45. |
| 放文字 / 簽名 / 印章 / logo | `pdf_stamp` | `items[]` with `page`, `x`, `y` (0–1 from the top-left), text `size` in points, image `width` as a share of the page width. |
| 圖片 → PDF | `pdf_from_images` | One image per page; `a4: true` fits them on A4. |
| PDF → 圖片 | `pdf_to_images` | png/jpg, `dpi`, `pages: "1-5"`. Needs poppler (`pdftoppm`). |

## Placing things where the user means

Users say "右下角", "頁首", "第二頁簽名欄". Convert to fractions: top-left is
(0, 0), bottom-right is (1, 1). Right-bottom signature ≈ `x: 0.62, y: 0.82,
width: 0.25`; header ≈ `y: 0.04`; footer ≈ `y: 0.94`. When the exact spot
matters, render the page with `pdf_to_images`, look at it, then stamp; render
again to check before telling the user it is done.

## Requirements when running locally

Run `npm install --prefix scripts` in this skill's folder once (sharp, pdf-lib). `doc_to_pdf` needs LibreOffice
(`brew install --cask libreoffice`), `pdf_to_images` needs poppler
(`brew install poppler`). Non-English text in PDFs needs a Unicode font: found
automatically on macOS (Arial Unicode) and on Linux with DroidSansFallback;
otherwise set `EASY_MCP_FONT` to a .ttf/.otf.

## Not covered

Creating new Word, Excel or PowerPoint files, reading or searching PDF text, forms, passwords, redaction, signing and OCR. For the content of a specification use `tech-doc`; to check a finished file use `docx-check` or `deck-check`.

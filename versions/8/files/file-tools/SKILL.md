---
name: file-tools
description: >-
  Converts and edits files with this skill's own script: images between jpg, png, webp, avif, gif, tiff and svg,
  resizing; Word, PowerPoint or Excel to PDF; merge, split, reorder, delete or rotate PDF pages; add a watermark,
  text, signature or logo; images to PDF and PDF to images. Use when the user asks to convert, resize,
  merge, split, stamp or watermark a file. Not for removing image backgrounds, creating Office files, or checking a
  finished document (use docx-check or deck-check).
  (轉檔、圖片轉檔、縮圖、word 轉 pdf、ppt 轉 pdf、合併 pdf、拆分 pdf、浮水印、簽名)
---

# file-tools: convert images and edit PDFs

Goal: give the user a converted or edited copy, with the source file untouched.

## Scale it

- One simple image: use what the computer already has (`sips`, `magick`, `cwebp`, Pillow) and do not fetch this script. `sips` may not write webp; if it fails once, use another tool.
- PDF editing, Office to PDF, vector tracing, or several files: use the script below.

## Run

From this skill's folder:

```bash
node scripts/filetool.mjs image_convert '{"input":"/Users/me/Downloads/a.png","to":"webp","width":800}'
node scripts/filetool.mjs --help
```

- It runs on this computer only and opens no port. Pass `-` instead of the JSON to read the JSON from stdin.
- If your MCP connection has tools with the same names, they take the same arguments. The script works without them.
- Use absolute paths, or paths relative to the output folder.
- Results go to `files/images/` or `files/pdf/` under the output folder unless you pass `output`. Never pass the source as `output`: that overwrites it.
- The script prints JSON with the output path. Tell the user where the file is.

## What it may open

- Folders: `Desktop`, `Documents`, `Downloads`, `Pictures` and `code` in the home folder, and the output folder. Links are followed first, then checked. Add a folder only when the user asks: `FILE_TOOLS_ROOTS=/path/one:/path/two`.
- Types: images, PDF and Office files only.
- Refused: hidden files and folders, key files (`.pem`, `.key`, `.p12` and similar), and names that contain words such as password, token, secret, cookie or API key, in English or Chinese. Never rename or copy a refused file to get around this; ask the user.
- The check looks at names, not at contents.

## Tools

| Task | Tool | Notes |
|---|---|---|
| Convert or resize an image | `image_convert` | `to`: jpg, png, webp, avif, gif, tiff, svg. `width` / `height` keep the ratio (`fit: inside`). jpg has no transparency, so set `background` |
| Bitmap → SVG | `image_convert` with `to: "svg"` | A traced vector, which is an approximation: fine for logos, icons and flat art, but photos become posterised. `colors` 2–64 (default 16). Tell the user this |
| SVG → bitmap | `image_convert` | Set `width` for a sharp result |
| Word, PowerPoint or Excel → PDF | `doc_to_pdf` | Uses LibreOffice. Fonts missing on the computer change the layout; for Chinese, install Noto CJK |
| Page count and page size | `pdf_info` | Call it before editing |
| Merge | `pdf_merge` | `inputs` in order; `{ path, pages: "1-3" }` takes part of a file |
| Split | `pdf_split` | `ranges: ["1-3","4-"]`, or `every: 1` for one file per page |
| Delete, reorder or rotate pages | `pdf_organize` | `keep: "3,1,2-5"` (the new order), `remove: "2"`, `rotate: 90` with `rotatePages` |
| Watermark | `pdf_watermark` | `text` or `image`; `layout`: `center` or `tile`; `opacity` default 0.2, `angle` default 45 |
| Place text, a signature, a stamp or a logo | `pdf_stamp` | `items[]` with `page`, `x`, `y` (0–1 from the top-left); text `size` in points; image `width` as a share of the page width |
| Images → PDF | `pdf_from_images` | One image per page; `a4: true` fits them on A4 |
| PDF → images | `pdf_to_images` | png or jpg, `dpi`, `pages: "1-5"`. Needs poppler (`pdftoppm`) |

## Placing things where the user means

Users say "bottom right", "in the header" or "the signature field on page two". Convert that to fractions: the top-left is (0, 0) and the bottom-right is (1, 1).

- Signature at the bottom right: about `x: 0.62, y: 0.82, width: 0.25`
- Header: about `y: 0.04`
- Footer: about `y: 0.94`

When the exact spot matters, render the page with `pdf_to_images` and look at it, then stamp, then render again.

## Requirements when running locally

- Run `npm install --prefix scripts` in this skill's folder once (installs sharp, pdf-lib and two helpers).
- `doc_to_pdf` needs LibreOffice (`brew install --cask libreoffice`).
- `pdf_to_images` needs poppler (`brew install poppler`).
- Non-English text in a PDF needs a Unicode font. It is found automatically on macOS (Arial Unicode) and on Linux with DroidSansFallback; otherwise set `EASY_MCP_FONT` to a .ttf or .otf file.

## Not covered

Creating Word, Excel or PowerPoint files; reading or searching PDF text; forms; passwords; redaction; digital signing; OCR; and removing or replacing an image background. For the content of a specification use `tech-doc`; to check a finished file use `docx-check` or `deck-check`.

## Before saying done

- [ ] The output file exists and opens, and the source file is unchanged.
- [ ] A PDF that was merged, split or reordered has the expected page count (`pdf_info`).
- [ ] A stamped, watermarked or converted page was rendered and looked at.
- [ ] The reply gives the full output path and any loss (posterised photo, changed fonts, larger file).

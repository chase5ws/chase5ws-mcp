# Lessons learned — file-tools

- Chinese watermark or text needs a .ttf/.otf font; .ttc collections are rejected (`No Unicode font found… (not .ttc)`). macOS finds Arial Unicode and Docker has DroidSansFallback. On other Linux: `apt install fonts-droid-fallback` (ask first) or set `EASY_MCP_FONT` to a .ttf/.otf.
- The font is embedded whole, so a CJK watermark adds about 2 MB to the file. Mention it when size matters (email attachments).
- Verified 2026-12-18 with `scripts/lib/pdf.mjs` (then `src/files/pdf.js`): merge, rotate one page and the 「機密」 watermark all rendered correctly. Check the result with `pdftoppm -png -r 60` and look at it.
- `scripts/filetool.mjs` needs no server or MCP connection.

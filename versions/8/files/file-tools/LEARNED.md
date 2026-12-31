# Lessons learned: file-tools

- A Chinese watermark or Chinese text needs a .ttf or .otf font; .ttc collections are rejected (`No Unicode font found… (not .ttc)`). macOS finds Arial Unicode, and Docker has DroidSansFallback. On other Linux systems: `apt install fonts-droid-fallback` (ask first), or set `EASY_MCP_FONT` to a .ttf or .otf file.
- The font is embedded whole, so a CJK watermark adds about 2 MB to the file. Mention it when size matters (email attachments).
- Verified 2026-12-18 with `scripts/lib/pdf.mjs` (then `src/files/pdf.js`): merging, rotating one page and a Chinese "confidential" watermark all rendered correctly. Check a result with `pdftoppm -png -r 60` and look at it.
- `scripts/filetool.mjs` needs no server and no MCP connection.

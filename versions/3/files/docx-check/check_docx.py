#!/usr/bin/env python3
"""Mechanical checks for a finished .docx before delivery.

usage: python3 check_docx.py file.docx [--diagram-font PT --diagram-dpi DPI]
--diagram-font: the font size the diagrams were drawn with (PlantUML sizes are pixels at 96 dpi, so 13 = 9.75 pt at 1:1);
--diagram-dpi: the dpi they were rendered at (PlantUML 96, or 192 with -Sdpi=192).
With both, every picture is checked for text printing at 7 pt or more.
Needs python-docx. Exit 1 when any FAIL is found.
"""
import re
import sys
import zipfile

try:
    import docx
    from docx.shared import Emu
except ImportError:
    print("python-docx is not installed: pip install python-docx (in a venv or scratch folder)")
    sys.exit(2)

HAN = r'\u3400-\u9fff'
SPACING = re.compile(r'\s[，：。；、）」]|[（「]\s')
SPACED = re.compile(rf'[{HAN}](?<![圖表第]) +\d|\d%? +[{HAN}]')
TIGHT = re.compile(rf'[{HAN}]\d|\d%?[{HAN}]')
ID = re.compile(r'[A-Za-z]+-\d+(?:\.\d+)*')
FILLER = re.compile(r'lorem ipsum|\bxxx+\b|\bTODO\b|\bTBD\b', re.I)
GAP = re.compile(r'【待(?:補|填|確認)[^】]*】|\[TBC[^\]]*\]')
CAPTION = re.compile(r'^\s*(圖|表|Figure|Table)\s*([0-9]+(?:[-.][0-9]+)?[a-z]?)\s*[：:．.]')
REF = re.compile(r'(?:見|如|參考|參見|詳見|see )\s*(圖|表|Figure|Table)\s*([0-9]+(?:[-.][0-9]+)?[a-z]?)')
TOKEN = re.compile(r'[A-Za-z0-9_./:#-]{6,}')


def heading_level(p):
    name = (p.style.name or '') if p.style is not None else ''
    m = re.match(r'(?:Heading|標題)\s*(\d)', name)
    return int(m.group(1)) if m else None


def main(path, diagram_font=None, diagram_dpi=None):
    d = docx.Document(path)
    fails, warns, gaps = [], [], []
    with zipfile.ZipFile(path) as z:
        xml = z.read('word/document.xml').decode('utf-8')
    if re.search(r'<w:(ins|del) ', xml):
        warns.append('tracked changes present: inserted text is not checked; run docx-check again on a copy with all changes accepted')
    if not re.search(r'instrText[^>]*>\s*TOC\b', xml) and 'w:fldSimple w:instr=" TOC' not in xml:
        warns.append('no TOC field (fine for short documents)')
    levels = []
    captions = {}
    refs = []
    spaced, tight = [], []
    paras = [(p, True) for p in d.paragraphs]
    for t in d.tables:
        for row in t.rows:
            for cell in row.cells:
                paras += [(p, False) for p in cell.paragraphs]
    for p, in_body in paras:
        text = p.text
        lvl = heading_level(p)
        if lvl:
            if not text.strip():
                fails.append('empty heading paragraph')
            if levels and lvl > levels[-1] + 1:
                warns.append(f'heading level jumps from {levels[-1]} to {lvl}: "{text[:30]}"')
            levels.append(lvl)
        if not text.strip():
            continue
        if SPACING.search(text):
            fails.append(f'space next to full-width punctuation: "{text.strip()[:40]}"')
        plain = ID.sub('X', text)
        if SPACED.search(plain):
            spaced.append(text.strip()[:30])
        if TIGHT.search(plain):
            tight.append(text.strip()[:30])
        if FILLER.search(text):
            fails.append(f'filler text: "{text.strip()[:40]}"')
        gaps += GAP.findall(text)
        m = CAPTION.match(text) if in_body else None
        if m:
            key = (m.group(1), m.group(2))
            if key in captions:
                fails.append(f'duplicate caption {m.group(1)} {m.group(2)}')
            captions[key] = text.strip()[:30]
        refs += [(k, n) for k, n in REF.findall(text)]
        for r in p.runs:
            if r.font.size is not None and r.text.strip() and r.font.size.pt < 8:
                fails.append(f'{r.font.size.pt:g} pt text "{r.text.strip()[:20]}" (< 8 pt)')
    if not levels:
        fails.append('no Heading-style paragraphs: use real Heading 1/2/3 styles, not bold body text')
    for k, n in refs:
        if (k, n) not in captions:
            fails.append(f'reference to {k} {n} but no caption {k} {n} exists')
    if spaced and tight:
        warns.append(f'mixed spacing between Chinese and numbers: {len(spaced)} spaced (e.g. "{spaced[0]}"), {len(tight)} tight (e.g. "{tight[0]}"); pick one style')

    widths = [s.page_width - (s.left_margin or 0) - (s.right_margin or 0) for s in d.sections if s.page_width]
    if widths:
        text_w = max(widths)
        for shape in d.inline_shapes:
            if shape.width and shape.width > text_w + Emu(9525):
                fails.append(f'image wider than the widest text area ({shape.width.inches:.2f} in > {Emu(text_w).inches:.2f} in)')
    for i, shape in enumerate(d.inline_shapes, 1):
        try:
            rid = shape._inline.graphic.graphicData.pic.blipFill.blip.embed
            px = d.part.related_parts[rid].image.px_width
        except Exception:
            continue
        if diagram_font and diagram_dpi and shape.width and px:
            printed = diagram_font * 0.75 * shape.width.inches * diagram_dpi / px
            if printed < 7:
                warns.append(f'image {i}: diagram text prints at about {printed:.1f} pt (< 7); split the diagram or place it wider')
        if shape.width and px and px / shape.width.inches < 150:
            warns.append(f'image {i}: {px} px over {shape.width.inches:.2f} in = {px / shape.width.inches:.0f} dpi (< 150, blurry in print); export at 2x or use SVG')

    for ti, t in enumerate(d.tables, 1):
        ncols = len(t.columns)
        for ci in range(ncols):
            try:
                width = t.columns[ci].width
            except Exception:
                width = None
            if not width:
                continue
            longest = ''
            size = None
            for row in t.rows:
                try:
                    cell = row.cells[ci]
                except IndexError:
                    continue
                for para in cell.paragraphs:
                    for run in para.runs:
                        for tok in TOKEN.findall(run.text):
                            if len(tok) > len(longest):
                                longest = tok
                                rs = run.font.size or (para.style.font.size if para.style is not None else None)
                                size = rs.pt if rs else None
                for tok in TOKEN.findall(cell.text):
                    if len(tok) > len(longest):
                        longest, size = tok, None
            capacity = (Emu(width).pt - 11) / ((size or 10.5) * 0.5)
            if longest and len(longest) > capacity:
                warns.append(f'table {ti} column {ci + 1}: "{longest}" ({len(longest)} chars) may wrap mid-word at {Emu(width).inches:.2f} in')

    for f in dict.fromkeys(fails):
        print('FAIL', f)
    for w in dict.fromkeys(warns):
        print('WARN', w)
    if gaps:
        print(f'INFO {len(set(gaps))} 【待補】 items: list each in 待確認事項 and in the reply to the user')
    print(f'headings {len(levels)}, captions {len(captions)}, tables {len(d.tables)}, fail {len(set(fails))}, warn {len(set(warns))}, gaps {len(set(gaps))}')
    return 1 if fails else 0


if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser(usage=__doc__)
    ap.add_argument('file')
    ap.add_argument('--diagram-font', type=float)
    ap.add_argument('--diagram-dpi', type=float)
    a = ap.parse_args()
    sys.exit(main(a.file, a.diagram_font, a.diagram_dpi))

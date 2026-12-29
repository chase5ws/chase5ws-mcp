#!/usr/bin/env python3
"""Mechanical checks for a finished .pptx before anyone sees it.

usage: python3 check_deck.py deck.pptx [--min-body 14] [--max-title 20]
Needs python-pptx. Exit 1 when any FAIL is found.
"""
import argparse
import re
import sys

try:
    from pptx import Presentation
    from pptx.util import Pt
except ImportError:
    print("python-pptx is not installed: pip install python-pptx (in a venv or scratch folder)")
    sys.exit(2)

HAN = r'\u3400-\u9fff'
SPACING = re.compile(r'\s[，：。；、）」]|[（「]\s')
SPACED = re.compile(rf'[{HAN}](?<![圖表第]) +\d|\d%? +[{HAN}]')
TIGHT = re.compile(rf'[{HAN}]\d|\d%?[{HAN}]')
ID = re.compile(r'[A-Za-z]+-\d+(?:\.\d+)*')
FILLER = re.compile(r'lorem ipsum|\bxxx+\b|\bTODO\b|\bTBD\b|click to add|按一下以新增', re.I)
GAP = re.compile(r'【待(?:補|填|確認)[^】]*】|\[TBC[^\]]*\]')


def texts(shape):
    if shape.has_text_frame:
        for p in shape.text_frame.paragraphs:
            yield p
    if getattr(shape, 'has_table', False) and shape.has_table:
        for row in shape.table.rows:
            for cell in row.cells:
                yield from cell.text_frame.paragraphs
    if shape.shape_type == 6:
        for s in shape.shapes:
            yield from texts(s)


def title_of(slide, height=None):
    if slide.shapes.title is not None and slide.shapes.title.has_text_frame:
        return slide.shapes.title.text_frame.text.strip()
    cands = []
    for s in slide.shapes:
        if s.has_text_frame and s.text_frame.text.strip():
            sizes = [r.font.size for p in s.text_frame.paragraphs for r in p.runs if r.font.size]
            cands.append((max(sizes) if sizes else 0, s.top or 0, s.text_frame.text.strip()))
    if height:
        top = [c for c in cands if c[1] < height * 0.25]
        cands = top or cands
    best = max(cands, key=lambda c: (c[0], -c[1]), default=None)
    return best[2] if best else ''


CAPTION = re.compile(r'^(資料來源|來源|出處|註|備註|Source|Sources|Note)[:：\s]')


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('deck')
    ap.add_argument('--min-body', type=float, default=14)
    ap.add_argument('--max-title', type=int, default=20)
    ap.add_argument('--min-label', type=float, default=12)
    ap.add_argument('--minutes', type=float, help='talk length; compares it with the notes read aloud (250 Chinese characters or 130 English words a minute)')
    a = ap.parse_args(argv)
    prs = Presentation(a.deck)
    fails, warns, gaps = [], [], []
    spaced, tight = [], []
    spoken = 0.0
    for n, slide in enumerate(prs.slides, 1):
        title = title_of(slide, prs.slide_height)
        cjk_title = len(re.findall(f'[{HAN}]', title))
        if cjk_title > a.max_title:
            warns.append(f'slide {n}: title has {cjk_title} Chinese characters (> {a.max_title}): {title[:30]}')
        notes = slide.notes_slide.notes_text_frame.text if slide.has_notes_slide else ''
        if not notes.strip():
            warns.append(f'slide {n}: no speaker notes')
        for shape in slide.shapes:
            for p in texts(shape):
                line = ''.join(r.text for r in p.runs)
                if not line.strip():
                    continue
                for r in p.runs:
                    size = r.font.size
                    if size is not None and r.text.strip():
                        pt = size.pt
                        if pt < 10:
                            fails.append(f'slide {n}: {pt:g} pt text "{r.text.strip()[:20]}" (< 10 pt)')
                        elif pt < a.min_body and len(line) > 25 and not CAPTION.match(line.strip()):
                            warns.append(f'slide {n}: {pt:g} pt body text "{line.strip()[:20]}" (< {a.min_body:g} pt)')
                        elif pt < a.min_label and not CAPTION.match(line.strip()):
                            warns.append(f'slide {n}: {pt:g} pt label "{line.strip()[:20]}" (< {a.min_label:g} pt, unreadable from the back row)')
                if SPACING.search(line):
                    fails.append(f'slide {n}: space next to full-width punctuation: "{line.strip()[:40]}"')
                plain = ID.sub('X', line)
                if SPACED.search(plain):
                    spaced.append(f'slide {n}: "{line.strip()[:30]}"')
                if TIGHT.search(plain):
                    tight.append(f'slide {n}: "{line.strip()[:30]}"')
                if FILLER.search(line):
                    fails.append(f'slide {n}: filler text: "{line.strip()[:40]}"')
                gaps += [f'slide {n}: {g}' for g in GAP.findall(line)]
        spoken += len(re.findall(f'[{HAN}]', notes)) / 250 + len(re.findall(r'[A-Za-z]+', notes)) / 130
        for line in notes.splitlines():
            if SPACING.search(line):
                warns.append(f'slide {n} notes: space next to full-width punctuation: "{line.strip()[:40]}"')
            if FILLER.search(line):
                fails.append(f'slide {n} notes: filler text: "{line.strip()[:40]}"')
    if spaced and tight:
        warns.append(f'mixed spacing between Chinese and numbers: {len(spaced)} lines spaced (e.g. {spaced[0]}), {len(tight)} tight (e.g. {tight[0]}); pick one style')
    if a.minutes:
        if abs(spoken - a.minutes) > a.minutes * 0.15:
            warns.append(f'notes read aloud take about {spoken:.1f} min, talk is {a.minutes:g} min; rewrite the notes or rehearse with a timer')
        if gaps:
            warns.append(f'{len(gaps)} 【待補】 items on slides that will be presented; fill them before the talk')
    for f in fails:
        print('FAIL', f)
    for w in warns:
        print('WARN', w)
    if gaps:
        print(f'INFO {len(gaps)} 【待補】 items: list each on one slide and in the reply to the user')
    if spoken:
        print(f'INFO notes read aloud: about {spoken:.1f} min')
    print(f'slides {len(prs.slides)}, fail {len(fails)}, warn {len(warns)}, gaps {len(gaps)}')
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())

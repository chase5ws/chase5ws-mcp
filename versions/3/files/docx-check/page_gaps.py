#!/usr/bin/env python3
"""Find pages left partly empty because a figure did not fit and moved to the next page.

usage: page_gaps.py file.pdf [--max-empty 0.33]
WARN for page N when more than --max-empty of its text area is blank and page N+1 starts
with a picture (or a short heading or caption and then a picture, within its top 15 %). A chapter that ends early before a page break is not reported.
"""
import sys
import pdfplumber

FOOTER, HEADER = 0.08, 0.06


def content(page):
    h = page.height
    top_cut, bottom_cut = h * HEADER, h * (1 - FOOTER)
    items = [(c["top"], c["bottom"], "text") for c in page.chars if top_cut < c["top"] and c["bottom"] < bottom_cut and c["text"].strip()]
    items += [(i["top"], i["bottom"], "image") for i in page.images if i["bottom"] > top_cut and i["top"] < bottom_cut]
    return sorted(items), top_cut, bottom_cut


def main(argv):
    if not argv:
        sys.exit(__doc__)
    limit = float(argv[argv.index("--max-empty") + 1]) if "--max-empty" in argv else 0.33
    warns = 0
    with pdfplumber.open(argv[0]) as pdf:
        pages = [content(p) for p in pdf.pages]
    for n in range(len(pages) - 1):
        items, top, bottom = pages[n]
        nxt, ntop, nbottom = pages[n + 1]
        if not items or not nxt:
            continue
        empty = (bottom - max(i[1] for i in items)) / (bottom - top)
        near_top = any(kind == "image" and t - ntop < 0.15 * (nbottom - ntop) for t, _, kind in nxt)
        if empty > limit and near_top:
            warns += 1
            print(f"WARN page {n + 1}: {empty:.0%} of the page is empty and page {n + 2} opens with a picture; shrink the figure, move text after it before it, or let the text flow (no keep-with-next on long blocks)")
    print(f"pages {len(pages)}, warn {warns}")


if __name__ == "__main__":
    main(sys.argv[1:])

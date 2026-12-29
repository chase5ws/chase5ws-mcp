#!/usr/bin/env python3
"""Fill the TOC and other indexes of a .docx with LibreOffice, then write a PDF.

usage: toc_pdf.py in.docx out.pdf [--docx out.docx]
The input file is not changed. --docx also saves a LibreOffice copy with the TOC filled;
prefer handing over the original .docx (Word fills its TOC on F9) plus this PDF.
"""
import os, socket, subprocess, sys, tempfile, time
import uno
from com.sun.star.beans import PropertyValue


def pv(name, value):
    p = PropertyValue()
    p.Name, p.Value = name, value
    return p


def main(argv):
    if len(argv) < 2:
        sys.exit(__doc__)
    src, pdf = map(os.path.abspath, argv[:2])
    docx = os.path.abspath(argv[argv.index("--docx") + 1]) if "--docx" in argv else None
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    profile = tempfile.mkdtemp(prefix="toc_pdf_")
    proc = subprocess.Popen(["soffice", "--headless", "--invisible", "--norestore",
                             "-env:UserInstallation=" + uno.systemPathToFileUrl(profile),
                             f"--accept=socket,host=127.0.0.1,port={port};urp;"],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        local = uno.getComponentContext()
        resolver = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local)
        ctx = None
        for _ in range(120):
            try:
                ctx = resolver.resolve(f"uno:socket,host=127.0.0.1,port={port};urp;StarOffice.ComponentContext")
                break
            except Exception:
                time.sleep(0.5)
        if ctx is None:
            sys.exit("FAIL LibreOffice did not start")
        desktop = ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)
        doc = desktop.loadComponentFromURL(uno.systemPathToFileUrl(src), "_blank", 0, (pv("Hidden", True),))
        indexes = doc.getDocumentIndexes()
        n = indexes.getCount()
        empty = 0
        for i in range(n):
            idx = indexes.getByIndex(i)
            idx.update()
            title = (idx.Title or "").strip()
            lines = [l for l in idx.getAnchor().getString().splitlines() if l.strip() and l.strip() != title]
            empty += not lines
        doc.refresh()
        doc.storeToURL(uno.systemPathToFileUrl(pdf), (pv("FilterName", "writer_pdf_Export"),))
        if docx:
            doc.storeToURL(uno.systemPathToFileUrl(docx), (pv("FilterName", "MS Word 2007 XML"),))
        doc.close(True)
        if empty:
            print(f"WARN {empty} of {n} indexes still empty after update: headings carry no outline level (docx-js: set outlineLevel on the heading styles) -> {pdf}")
            sys.exit(1)
        print(f"ok indexes {n} -> {pdf}" + ("" if n else " (no TOC field found)"))
    finally:
        proc.terminate()


if __name__ == "__main__":
    main(sys.argv[1:])

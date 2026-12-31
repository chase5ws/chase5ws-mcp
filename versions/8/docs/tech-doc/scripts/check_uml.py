#!/usr/bin/env python3
"""Mechanical gate-10 checks for PlantUML diagrams and the document text.

usage: python3 check_uml.py <diagram-dir> [--text doc.txt] [--forbid 館藏,使用者 [--allow 1]]
Class diagrams: files containing class/interface/enum blocks. Sequence diagrams:
files with participants and `A -> B : op(args)` calls (an argument that calls a void operation is flagged) (dashed `-->` returns are skipped; state diagrams are skipped); `ref over A, B : op(args)`
is checked too. Exit code 1 when any problem is found.
"""
import argparse
import pathlib
import re
import sys

DECL = re.compile(r'\s*(?:abstract\s+)?(?:class|interface|enum)\s+"?([\w.]+)"?')
OP = re.compile(r'\s*[+\-#~]?\s*(?:\{(?:static|abstract)\}\s*)?(\w+)\s*\((.*?)\)')
PART = re.compile(r'\s*(?:create\s+(?:(?:actor|participant|boundary|control|entity|database|collections|queue)\s+)?|(?:actor|participant|boundary|control|entity|database|collections|queue)\s+)(?:"([^"]*)"\s+as\s+(\w+)|(\w+)(?:\s+as\s+(\w+))?)')
MSG = re.compile(r'\s*(\w+)\s*->>?\s*(\w+)\s*:\s*(\w+)\s*\((.*)\)\s*$')
CALL = re.compile(r'\s*(?:\[|\w+)\s*->>?\s*(?:\w+|\])\s*:')
REF = re.compile(r'\s*ref\s+over\s+([\w\s,]+?)\s*:\s*(\w+)\s*\((.*)\)\s*$')
STATE = re.compile(r'\[\*\]|^\s*state\s', re.M)
RETURNS = {}
NESTED = re.compile(r'(\w+)\s*\(')
PLACEHOLDER = re.compile(r'【待[填補][^】]*】|\bTODO\b|\bTBD\b|\[TBC[^\]]*\]')
OPEN_HEADING = re.compile(r'^.{0,12}?(?:待確認事項|open questions)[ \t]*$', re.M | re.I)


def argc(text):
    text = text.strip()
    if not text:
        return 0
    depth, n = 0, 1
    for ch in text:
        if ch in '(<[{':
            depth += 1
        elif ch in ')>]}':
            depth -= 1
        elif ch == ',' and depth == 0:
            n += 1
    return n


def type_name(label):
    label = label.replace('\\n', '').replace(' ', '')
    if ':' in label:
        label = label.split(':', 1)[1]
    return label


def read_classes(files):
    ops = {}
    for f in files:
        cls = None
        for line in f.read_text(encoding='utf-8').splitlines():
            m = DECL.match(line)
            if m:
                cls = m.group(1).split('.')[-1]
                ops.setdefault(cls, {})
                if not line.rstrip().endswith('{'):
                    cls = None
                continue
            if line.strip() == '}':
                cls = None
                continue
            if cls:
                m = OP.match(line)
                if m:
                    ops[cls].setdefault(m.group(1), set()).add(argc(m.group(2)))
                    rest = line[m.end():].strip()
                    void = rest.startswith(':') and rest[1:].strip().startswith('void') or re.match(r'\s*[+\-#~]?\s*void\s', line)
                    RETURNS.setdefault(m.group(1), set()).add('void' if void else 'value')
    return ops


def check_sequences(files, ops):
    problems, count, skipped = [], 0, []
    for f in files:
        parts = {}
        lines = f.read_text(encoding='utf-8').splitlines()
        for line in lines:
            m = PART.match(line)
            if m:
                if m.group(2):
                    parts[m.group(2)] = type_name(m.group(1))
                else:
                    parts[m.group(4) or m.group(3)] = m.group(3)
        for i, line in enumerate(lines, 1):
            m = MSG.match(line)
            targets, op, args = None, None, None
            if m:
                targets, op, args = [m.group(2)], m.group(3), m.group(4)
            else:
                r = REF.match(line)
                if r:
                    targets = [t.strip() for t in r.group(1).split(',') if t.strip()]
                    op, args = r.group(2), r.group(3)
            if not targets:
                if CALL.match(line):
                    skipped.append(f'{f.name}:{i}')
                continue
            count += 1
            for name in NESTED.findall(args or ''):
                if RETURNS.get(name) == {'void'}:
                    problems.append(f'{f.name}:{i} {op}() is passed the result of {name}(), which returns void on the class diagram: call it first, then pass the object')
            n = argc(args)
            types = [parts.get(t, t) for t in targets]
            known = [t for t in types if t in ops]
            where = f'{f.name}:{i}'
            if not known:
                problems.append(f'{where} {op}(): receiver {"/".join(types)} is not a class in any class diagram')
                continue
            hits = [t for t in known if op in ops[t]]
            if not hits:
                problems.append(f'{where} {"/".join(known)}.{op}() is not an operation on the class diagram')
            elif not any(n in ops[t][op] for t in hits):
                want = sorted(set().union(*(ops[t][op] for t in hits)))
                problems.append(f'{where} {hits[0]}.{op}() called with {n} args, declared with {want}')
    return problems, count, skipped


def check_text(path, forbid, allow=0):
    problems = []
    text = pathlib.Path(path).read_text(encoding='utf-8')
    for term in forbid:
        n = text.count(term)
        if n > allow:
            problems.append(f'text: forbidden term "{term}" appears {n} times')
    found = PLACEHOLDER.findall(text)
    headings = [m.start() for m in OPEN_HEADING.finditer(text)]
    listed_at = headings[-1] if headings else text.find('待確認事項')
    unlisted = [f for f in dict.fromkeys(found) if listed_at < 0 or f not in text[listed_at:]] if found else []
    if unlisted:
        problems.append(f'text: {len(unlisted)} placeholders left (e.g. {unlisted[0]}); fill them or list each under 待確認事項 (Open questions) with an owner')
    return problems


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('dir')
    ap.add_argument('--text')
    ap.add_argument('--forbid', default='')
    ap.add_argument('--allow', type=int, default=0, help='occurrences of each forbidden term allowed (1 when the glossary lists it as a term to avoid)')
    a = ap.parse_args(argv)
    files = sorted(pathlib.Path(a.dir).glob('*.puml'))
    class_files = [f for f in files if DECL.search(f.read_text(encoding='utf-8'))]
    seq_files = [f for f in files if f not in class_files and not STATE.search(f.read_text(encoding='utf-8'))]
    ops = read_classes(class_files)
    problems, count, skipped = check_sequences(seq_files, ops)
    if a.text:
        problems += check_text(a.text, [t.strip() for t in a.forbid.split(',') if t.strip()], a.allow)
    for p in problems:
        print(p)
    if skipped:
        print(f'not checked: {len(skipped)} call arrows without an op(args) label or with a gate (e.g. {skipped[0]}); label calls as op(args) so they are checked')
    print(f'classes {len(ops)}, messages {count}, problems {len(problems)}')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())

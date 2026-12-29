---
name: deck-check
description: Mechanical text checks on a finished .pptx before delivery: space next to full-width punctuation, mixed Chinese–number spacing, text under 10 pt or body under 14 pt, filler text, slides without speaker notes, long Chinese titles, and a count of 【待補】 items.
---

# deck-check — mechanical checks for a finished deck

Run it after the deck is built and before the visual render check. It reads the slide XML through python-pptx, so it sees the real text, not LibreOffice's rendering (LibreOffice can add spaces around digits that are not in the file).

```bash
python3 check_deck.py deck.pptx [--min-body 14] [--min-label 12] [--max-title 20] [--minutes 10]
```

Get the script with `skill_load { name: "deck-check", file: "check_deck.py" }` and save it next to the deck. Needs `python-pptx` (install into a venv or scratch folder, never into the user's project).

What it reports:
- FAIL: a space next to full-width punctuation (`29% ，`, `（ +29%`), text under 10 pt, filler text (lorem, TODO, "click to add").
- WARN: Chinese and numbers spaced on some lines and tight on others (pick one style), body text (a line over 25 characters) under `--min-body`, a short label under `--min-label` (diagram labels; unreadable from the back row), no speaker notes, a title longer than the limit in Chinese characters.
- With `--minutes N` (a talk to be given): WARN when the notes read aloud (250 Chinese characters or 130 English words a minute) differ from N by more than 15%, and WARN on any 【待補】 left on slides; INFO prints the estimate whenever notes exist. Rehearse with a timer anyway.
- INFO: how many 【待補】 items remain; list each on one slide and in the reply.

Exit 1 on any FAIL. It does not judge layout, overlap, contrast or whether numbers are right: those stay with the render check and recomputing every derived number.

Source and note lines (資料來源、來源、出處、註、備註、Source、Note followed by a colon) are exempt from the size warnings; IDs like `UC-01 下單` do not count toward mixed Chinese–number spacing. A warning on a 10 pt source line in older output is fixed by starting it with one of those words.

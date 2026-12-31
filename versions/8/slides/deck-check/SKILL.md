---
name: deck-check
description: >-
  Runs mechanical text checks on a finished .pptx before delivery: spaces next to full-width punctuation, mixed
  spacing between Chinese and numbers, text that is too small, filler text, slides without speaker notes, long
  Chinese titles, talk length, and leftover placeholders. Use when a deck is built and about to be handed over, or
  the user asks to check slides. Not for making slides, judging the design, or Word files (use docx-check).
  (簡報檢查、投影片檢查、檢查 ppt、pptx、字太小、講者備註、交件前檢查)
---

# deck-check: mechanical checks for a finished deck

Goal: catch the text faults that a machine finds reliably, before a person sees the deck. Run it after the deck is built and before you render the slides and look at them. It reads the text stored in the file through python-pptx, not LibreOffice's rendering, because LibreOffice can show spaces around digits that are not in the file.

## Scale it

- One changed slide: run the script once and look at that slide.
- A whole deck: run the script, fix, run again until there is no FAIL, then render and look at every slide.
- A talk with a time limit: add `--minutes`.

## Run

```bash
python3 check_deck.py deck.pptx [--min-body 14] [--min-label 12] [--max-title 20] [--minutes 10]
```

Get the script with `skill_load { name: "deck-check", file: "check_deck.py" }` and save it next to the deck. It needs `python-pptx`; install that into a venv or scratch folder, never into the user's project.

## What it reports

The placeholder that the script counts is `【待補：…】` ("to be supplied"), also with 待填 or 待確認 in place of 待補, and `[TBC …]`.

| Level | Finding |
|---|---|
| FAIL | A space next to full-width punctuation on a slide (`29% ，`, `（ +29%`) |
| FAIL | Text under 10 pt |
| FAIL | Filler text on a slide or in the notes (lorem ipsum, TODO, TBD, "click to add") |
| WARN | Chinese and numbers spaced on some lines and tight on others: pick one style |
| WARN | Body text, meaning a line over 25 characters, under `--min-body` |
| WARN | A short label under `--min-label`, such as a diagram label: unreadable from the back row |
| WARN | A slide without speaker notes, or notes with a space next to full-width punctuation |
| WARN | A title with more Chinese characters than `--max-title` |
| WARN | With `--minutes N` for a talk to be given: the notes read aloud (250 Chinese characters or 130 English words a minute) differ from N by more than 15% |
| WARN | With `--minutes N`: any placeholder left on a slide |
| INFO | How many placeholders remain: list each one on one slide and in the reply |
| INFO | The estimated reading time, whenever notes exist. Rehearse with a timer anyway |

The script exits with 1 on any FAIL.

## Exceptions

- A line that starts with a source or note word is exempt from the body and label size warnings (WARN), but still fails under 10 pt. The words are 資料來源, 來源, 出處, 註, 備註, `Source`, `Sources` and `Note`, each followed by a colon or a space. A size warning on a 10 pt source line in an older deck is fixed by starting the line with one of them.
- IDs such as `UC-01 下單` do not count toward mixed spacing.

## Before saying done

- [ ] The script exits 0, and every WARN is fixed or explained in the reply.
- [ ] The slides were rendered and looked at. The script does not judge layout, overlap or contrast.
- [ ] Every derived number was recomputed. The script does not know whether a number is right.
- [ ] Every remaining placeholder is listed on one slide and in the reply.

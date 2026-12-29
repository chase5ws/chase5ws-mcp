---
name: coding
description: >-
  Write and ship code on the user's computer with Git, GitHub CLI (gh), Node /
  npm and Python: check the four tools, clone or update a repo, commit, push,
  open a pull request, install packages. Use for any coding task (寫碼、寫程式、
  commit、push、GitHub repo、npm、pip).
---

# coding

## 1. Check the tools

```bash
git --version && gh --version && node --version && python3 --version && gh auth status
```

Missing tool → `brew install git gh node python` (macOS; no Homebrew → tell the user to install it from https://brew.sh, it needs their password).
`gh auth status` not logged in → the user runs `gh auth login` themselves, then `gh auth setup-git`. Never type a token or password for them.

## 2. Get the repo up to date

- Not on this computer yet: `gh repo clone <owner>/<repo>` (find it with `gh repo list <owner>`).
- Already here: `git fetch origin && git status -sb`; behind → `git pull --ff-only`. Local changes that are not yours → ask before touching them.
- Read the repo's `AGENTS.md` / `CLAUDE.md` / `README.md` first and follow its rules.

## 3. Change, test, ship

1. Make the change; run the project's own test once (`npm test`, `pytest`, …).
2. `git status --short` first (no secrets, no stray files), then `git add -A && git commit -m "<what and why>"`.
3. `git push` (new branch: `git push -u origin <branch>`). Push to main only when the user allows it; otherwise push a branch and open a PR. When another program started you to do one task and commits for you, stop after the tests and report.
4. Pull request when the repo works that way: `gh pr create --fill`.
5. Done when `git status -sb` shows nothing uncommitted or ahead.

Check `git config user.name` / `user.email` exist before the first commit; if not, ask the user what to use.

## Node / npm

- `npm install` in the project, `npm test`, `npm run <script>`.
- Global CLIs without sudo: `npm install -g --prefix ~/.local <pkg>` (needs `~/.local/bin` on PATH).

## Python

- Per-project venv: `python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt`.
- Never `sudo pip`; Homebrew's Python refuses global `pip install`, so use a venv (or `pipx` for CLIs).

## Never

- Force-push, delete branches or rewrite history the user did not ask for.
- Commit secrets (`.env`, tokens, keys).
- Delete or uninstall Git, gh, Node or Python: other tools on the computer run on Node and Python.

## When the step comes up

- Always with code: `oop-design` (SA notes, one layered structure, registry factories for anything with variants). Any web page: `web-ui-kit` (Bootstrap 5, theme tokens, states, screenshot check). Waiting states: `loading-screens`. Entries strangers can reach: `bot-protection`.
- Bug or failing test: reproduce it, find the root cause, then fix that cause; never patch the symptom. New behaviour: write the failing test first.
- Fuzzy idea or multi-step work: write a short plan with the assumptions, agree on it, then do one step at a time and check each.
- Smallest change that solves the task: no speculative code, no unrelated edits. Files named in the task are the limit (tests and docs aside); the same bug elsewhere gets reported, not edited.
- Before saying done: run the real flow the way its user would (start the app, call the API, click the page), read the output, and report what was not checked. Then break the change once and see the test fail; a test that still passes proves nothing.
- A project you will verify again: keep one runnable check script and a short map of its features (feature → how to reach it → what proves it). Use the one it has before writing a new one.
- A rule that code can check (format, forbidden words, file limits, no comments) belongs in a lint rule, test or hook, not in a prompt.
- Reviewing a diff: correctness, tests, security (input, auth, secrets), then style. Answer review feedback with a check of the code, not with agreement.
- Something measurably slow: measure first, change one thing, measure again.
- Flaky browser test: find the race; do not add a sleep or a retry.
- Python projects: a venv (or `uv`), `ruff` and `pytest`. Schema changes: a reversible migration with a backup.
- Design patterns, SQL order, JWT and caching at a glance: `engineering-basics`. A design document: `tech-doc`.

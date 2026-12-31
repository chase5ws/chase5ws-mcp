---
name: coding
description: >-
  Writes and ships code on the user's computer with Git, GitHub CLI (gh), Node/npm and Python: checks the tools,
  clones or updates a repo, commits, pushes, opens a pull request, installs packages, and points to the right skill
  for each step. Use for everyday coding tasks, small edits, scripts, bots, scrapers, CI, and any git or GitHub
  work. Not for an unknown bug (use root-cause), class design (use oop-design) or reviewing a change (use
  code-review).
  (寫程式、寫碼、改程式、commit、push、開 PR、GitHub repo、npm、pip)
---

# coding: change code and ship it

Goal: the requested change works, is tested, and reaches the repo the way the user wants, with nothing else touched.

## Scale it

- A few lines: update the repo, read the code around the change, change it, run the related test, report.
- A feature or several files: also use the skills in section 4.

## 1. Check the tools

```bash
git --version && gh --version && node --version && python3 --version && gh auth status
```

- A tool is missing: `brew install git gh node python` (macOS). Without Homebrew, tell the user to install it from https://brew.sh, because it needs their password.
- `gh auth status` says not logged in: the user runs `gh auth login` themselves, then `gh auth setup-git`. Never type a token or password for them.

## 2. Get the repo up to date

- Not on this computer yet: `gh repo clone <owner>/<repo>` (find it with `gh repo list <owner>`).
- Already here: `git fetch origin && git status -sb`. If it is behind, `git pull --ff-only`. If there are local changes that are not yours, ask before touching them.
- Read the repo's `AGENTS.md`, `CLAUDE.md` and `README.md` first and follow its rules.

## 3. Change, test, ship

1. Make the smallest change that solves the task: no speculative code and no unrelated edits. The files named in the task are the limit, tests and docs aside. The same bug elsewhere gets reported, not edited.
2. Run the project's own tests (`npm test`, `pytest` or whatever it uses).
3. Commit and push only when the user asked for it or their standing rules allow it. Before the first commit, check that `git config user.name` and `git config user.email` exist; if not, ask the user what to use.
4. Run `git status --short` first (no secrets, no stray files), then `git add -A && git commit -m "<what and why>"`.
5. `git push`, or `git push -u origin <branch>` for a new branch. Push to main only when the user allows it; otherwise push a branch and open a pull request.
6. Open a pull request when the repo works that way: `gh pr create --fill`.
7. Shipping is done when `git status -sb` shows nothing uncommitted and nothing ahead.

When another program started you to do one task and commits for you, stop after the tests and report.

## 4. Which skill for which step

| Step | Skill |
|---|---|
| The idea is fuzzy, or it is unclear what "right" means | `requirements-spec` |
| Agreed work with several steps | `work-plan` |
| System shape, API contract, schema change, technical decision | `architecture` |
| New module or class, several variants of one thing | `oop-design` |
| New behaviour, or old code without tests | `test-first` |
| Bug, crash, failing or flaky test | `root-cause` |
| Input, accounts, permissions, secrets, uploads | `secure-code` |
| An entry that strangers can reach | `bot-protection` |
| Any web page | `web-ui-kit`; waiting states: `loading-screens`; test in a browser: `browser-qa` |
| Reading a diff, or answering review comments | `code-review` |
| Before you say that it is done | `verify-done` |
| SQL order, JWT, caching, patterns at a glance | `engineering-basics` |
| A design document | `tech-doc` |

If a skill in this table cannot be loaded, do its step in your own way and keep the order of the table.

## 5. Habits that save rework

- A project you will verify again: keep one runnable check script and a short map of its features (feature → how to reach it → what proves it). Use the one it has before writing a new one.
- A rule that code can check (format, forbidden words, file limits, no comments) belongs in a lint rule, test or hook, not in a prompt.
- Something measurably slow: measure first, change one thing, measure again.
- A schema change needs a reversible migration and a backup.

## Node and npm

- `npm install` in the project, `npm test`, `npm run <script>`.
- Global command-line tools without sudo: `npm install -g --prefix ~/.local <pkg>` (needs `~/.local/bin` on PATH).

## Python

- One virtual environment per project: `python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt`, or `uv`. Use `ruff` for linting and `pytest` for tests.
- Never `sudo pip`. Homebrew's Python refuses a global `pip install`, so use a venv, or `pipx` for command-line tools.

## Never

- Force-push, delete branches or rewrite history when the user did not ask for it.
- Commit secrets (`.env`, tokens, keys).
- Delete or uninstall Git, gh, Node or Python: other tools on the computer run on them.

## Before saying done

- [ ] The project's tests ran, and the reply says which command and what result.
- [ ] The changed behaviour was tried the way its user would use it (`verify-done`).
- [ ] `git status --short` lists only files that belong to the task.
- [ ] The reply says what was committed or pushed, or that nothing was, and what was not checked.

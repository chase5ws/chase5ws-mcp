# Finish a branch

For work in git that has passed `verify-done`. The user chooses what happens to it; you make sure nothing is lost.

## 1. Know where you are

```bash
git status --porcelain -uall
git branch --show-current
git rev-parse --absolute-git-dir
git rev-parse --path-format=absolute --git-common-dir
git log --oneline -5
```

- The two paths differ: this is a separate working copy (worktree) of the repository.
- The branch name is empty: no branch is checked out. Offer only "push as a new branch" or "leave it".
- `git status` lists files: they are not saved in any commit and exist only here. Decide with the user what to do with them before anything else.

Find the branch that this work started from: the plan, the pull request or the project's rules. Do not assume `main`. If you are not sure, ask; merging into the wrong branch is hard to undo.

## 2. Offer the choice

Only when the checks are green. If they are not, report the failures; there is nothing to finish yet.

```text
The work is checked. How should I finish it?
1. Merge into <base> on this computer
2. Push and open a pull request
3. Leave the branch as it is
```

Recommend one if the project has a clear habit. Throwing the work away is not on the list; it happens only when the user asks for it. If there is no answer, the choice is 3.

## 3. Carry it out

**1. Merge here.** In a worktree, do this from the main working copy, and only if that copy has no unsaved changes.

```bash
git switch <base>
git pull --ff-only
git merge <branch>
```

Then run the full tests and the main flow again on the merged version: two green branches can be broken together. If it fails, stop, keep everything and report. Nothing was pushed, so it can still be repaired. Pushing the base branch is a separate yes. If the pull says it cannot fast-forward, the two sides have moved apart: tell the user, do not force.

**2. Pull request.**

```bash
git push -u origin <branch>
```

Open it against the right base with the project's template. Description: what changes for the user, how it was checked, what was not checked, open small points, how to undo it. Give the user the link. Keep the branch and working copy, because review comments will be fixed there. Push refused? The other side has new commits. Look at them; never force without the user's explicit yes.

**3. Leave it.** Tell the user the branch name, the place and what is still open.

**Throw away (only if asked).** Show exactly what will be lost: branch, commits, unsaved files. Say that it cannot be undone. Wait for a clear yes to that list.

## 4. Clean up

Only after a successful merge or a confirmed throw-away, and only what this work created. Other branches and working copies belong to someone, even if they look old.

```bash
git worktree remove <path>
git branch -d <branch>
```

- Run it from outside the folder that you remove.
- Files that are ignored by git (local settings, notes, databases) do not appear in `git status` and are deleted with the folder without a warning. List them first with `git status --porcelain --ignored` and ask about anything that is not a rebuildable folder such as installed packages.
- If git refuses to remove the folder or branch, it has found unsaved or unmerged work. That refusal is the protection. Do not use `--force` or `-D`, and do not delete the files first to make it pass. Show the list and ask:

```text
I merged and tested the work, but did not remove <path>. These files were never saved in git and exist only there:
<list>
a. Commit them   b. Move them to <place>   c. Delete them for good   d. Leave everything
```

No answer means d. "Clean up" does not include files the user has not seen in a list.

## Checklist

- [ ] The base branch is known, not assumed.
- [ ] The user picked the option.
- [ ] Tests ran again after a merge.
- [ ] No file that exists only here was deleted without a yes to that file.
- [ ] The user has the link, or the branch name and place, and the list of open points.

# Skills

Skills that any AI can use. All of them are shared (`PUBLIC.md`).

They are grouped by keyword: `skills/<keyword>/<skill>/`. Each group has a `README.md` that says what each skill does. Its frontmatter sets `keyword`, `label`, `summary`, `use` and `aliases`, plus optional `entry`, `hidden`, `check`, `install`, `setup_note` and `part.<id>`. A skill folder holds `SKILL.md` (frontmatter `name`, `description`) plus its references and scripts.

- [`SHORT.md`](SHORT.md): the text sent when an AI connects. Keep it under 4,096 characters, with the most important part in the first 2,048.
- [`CORE.md`](CORE.md): the full working method, returned by the `boost` tool.
- [`WHEN.md`](WHEN.md): when to use each skill.
- [`SITUATIONS.md`](SITUATIONS.md): keywords that load several skills at once.
- [`ALWAYS.md`](ALWAYS.md): skills that are always loaded.
- [`PUBLIC.md`](PUBLIC.md): skills that connected AIs can read.
- [`RULES.md`](RULES.md) and [`AUTHOR.md`](AUTHOR.md): the author's rules and details.
- [`../THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md): projects that some skills are adapted from, with their licences.

## Groups

| Group | Skills |
|---|---|
| [`think`](think/README.md) | `requirements-spec`, `work-plan`, `verify-done`, `decision-help` |
| [`code`](code/README.md) | `architecture`, `oop-design`, `coding`, `test-first`, `root-cause`, `code-review`, `engineering-basics` |
| [`security`](security/README.md) | `secure-code`, `bot-protection` |
| [`docs`](docs/README.md) | `systems-analysis`, `tech-doc`, `proposal-doc`, `clear-writing` |
| [`web`](web/README.md) | `web-ui-kit`, `loading-screens`, `browser-qa` |
| [`agent`](agent/README.md) | `agent-design`, `skill-writer`, `conversation-split` |
| [`files`](files/README.md) | `file-tools`, `docx-check` |
| [`slides`](slides/README.md) | `deck-check` |
| [`media`](media/README.md) | `english-coach` |

# chase5ws-mcp

Skills and general lessons for any AI, served at https://mcp.chase5ws.com.

## Use it

- **Any AI, no sign-in**: give it https://mcp.chase5ws.com/s and ask it to read the skill that fits the task.
- **As an MCP connector**: add `https://mcp.chase5ws.com` as a custom connector (Streamable HTTP, no sign-in, read-only). The connection itself tells the AI how to work and which skill fits which task.
- **Your own copy**: clone this repo, set `WEB_USER` and `WEB_PASSWORD`, and run it with the Dockerfile.

## What is inside

- `skills/`: one folder per skill (`SKILL.md`), with general lessons in `LEARNED.md`. `RULES.md` holds the shared rules.
- `src/`: the small server that shows them: MCP tools `start_here`, `skill_list`, `skill_load`, public pages under `/s`, and sign-in.

Add a skill: create `skills/<group>/<skill>/SKILL.md`, then add its id to `skills/PUBLIC.md`.

```bash
npm ci
```

```bash
npm start
```

Author Chase Tseng · support@chase5ws.com; security issues security@chase5ws.com (do not open a public issue)

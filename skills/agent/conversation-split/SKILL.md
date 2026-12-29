---
name: conversation-split
use: AI 協作
description: >-
  One topic, one chat: when a chat is too long or the topic changes, write a handoff and continue in a new chat
  without losing decisions. Use when the user says 開新對話, 分主題 or 對話太長, or asks to continue elsewhere.
---

# conversation-split — one topic, one chat

Every turn resends the whole chat. The longer it gets, the more each reply costs and the more old context distracts.

## When

| Sign | Do |
|---|---|
| A message about a different project, not built on anything done here | Suggest a new chat, in one line |
| Chat is long (roughly 100k+ tokens) | Short replies, limit tool output, do not reread files |
| You lose earlier decisions, or the window is about 70% full | Finish the current step, write the handoff, move |

Not a new topic: corrections, follow-up questions, the next step, checking what was just done. Unsure means same topic; splitting wrongly costs more than staying. If the user wants to stay, stay and stop suggesting it.

## Handoff

Stop at a clean point, start nothing large, then write this (in a file if you can, otherwise in the reply for the user to paste):

```
Goal:
Done (and how it was checked):
Not done / not checked:
Next step:
Files, links, commands:
Decisions the user made, and why:
Tried and failed:
```

Complete enough that the new chat never needs the old one. No passwords or keys. Keep the user's decisions in their own words.

## New chat
Read the handoff, check the real state (files, versions) before trusting it, then start with the next step. Archive the old chat; delete it only if the user says so.

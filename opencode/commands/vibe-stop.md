---
description: Cleanly deactivate the active Fern autonomous vibe loop in .fern/vibe-state.json
agent: fern
subagent: false
---

Deactivate the Fern autonomous vibe loop:
1. Read `.fern/vibe-state.json` if it exists and set `"active": false` using `edit`.
2. Read `.fern/TASK.md` if it exists and summarize completed (`- [x]`) vs remaining (`- [ ]`) items in 5 lines or fewer.
3. Do not start any new work.

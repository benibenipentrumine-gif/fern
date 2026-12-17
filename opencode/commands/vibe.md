---
description: Opt-in autonomous vibe-coding loop — creates .fern/TASK.md + .fern/vibe-state.json and executes cleanly under strict safety bounds
agent: fern
subagent: false
---

Start an opt-in Fern autonomous vibe-coding run for:

<args>
$ARGUMENTS
</args>

Parse any optional flags from `<args>`:
- `--max-turns <N>` (default `6`)
- `--verify "<cmd>"` (local zero-token verification command, e.g. `npm test` or `tsc --noEmit`)
- `--safe` (isolate edits first using OpenCode V2 native `worktree_create` before modifying files)

Setup & execution steps:
1. If `<args>` is empty, do NOT create files or run tools—ask the user for their goal and optional `--verify` command first.
2. If `--safe` is specified, call `worktree_create` to create an isolated worktree for this run.
3. Write `.fern/TASK.md` with a concise, concrete checklist of `- [ ]` items covering the goal.
4. Write `.fern/vibe-state.json` using `edit` with:
   ```json
   {
     "active": true,
     "sessionID": "<current session ID if known, or omit to bind on first idle>",
     "goal": "<concise goal>",
     "maxTurns": 6,
     "turns": 0,
     "verifyCmd": "<cmd or empty string>",
     "strikeCount": 0,
     "lastFingerprint": ""
   }
   ```
5. Begin executing **Step 1** immediately. Delegate any external MCP calls to `mcp-worker`. Check off `- [x]` items in `.fern/TASK.md` only after observing real verification output.

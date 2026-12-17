---
description: Emit a strict <400-token cache-safe continuation summary for starting a fresh /new session
agent: fern
subagent: false
---

Current workspace snapshot (injected locally at zero token cost):
```text
!`git status -sb && git diff --stat`
```

Write a strict **under-400-token** handoff note the user can paste into `/new` (do NOT call any tools):
1. **Goal & Current State** (2–3 bullets)
2. **Files Touched & Verified Facts** (exact paths + what passed/failed)
3. **Locked Decisions & Dead Ends** (what NOT to retry)
4. **Exact Next Step** (1 concrete action to start the new session)

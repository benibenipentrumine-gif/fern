---
description: Brutally stress-test an idea, plan, or diff before committing to it
agent: re-reviewer
subagent: false
---

Roast and stress-test the following idea, plan, or code:

$ARGUMENTS

Be direct, specific, and constructive—no fluff:
1. **Biggest Flaws & Fragile Assumptions** — what will break first in practice?
2. **Scope & Over-Engineering Traps** — what should be cut or simplified right now?
3. **Missing Edge Cases & Failure Modes** — auth, state, concurrency, error handling, or data loss.
4. **Hard Questions to Decide** — 3–5 sharp decisions the user must lock down before coding.

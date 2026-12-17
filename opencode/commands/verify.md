---
description: Run a local zero-token verification check before waking Fern
agent: fern
subagent: false
---

Repository status:
```text
!`git status -sb && git diff --stat`
```

Local verification output (`$ARGUMENTS`):
```text
!`if [ -n "$ARGUMENTS" ]; then eval "$ARGUMENTS" 2>&1 | tail -n 80; else echo "No verify command passed. Usage: /verify <cmd>"; fi`
```

Review the pre-computed verification output above:
- If it passed cleanly, confirm in 1–2 lines and suggest the next logical step.
- If it failed, diagnose the exact root cause from the output above and propose or apply the minimal fix—do not re-run the same command before editing.

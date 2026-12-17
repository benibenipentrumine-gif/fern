---
name: debug-loop
description: Disciplined reproduce-isolate-patch-verify loop for diagnosing and fixing bugs without thrashing
---

# Skill: Debug Loop

1. **Reproduce First** — Run the smallest command or test that triggers the exact failure. Never guess a fix before observing the failure.
2. **Isolate Root Cause** — Read the exact stack trace, failing line, and caller. Confirm *why* it fails, not just *where*.
3. **Minimal Patch** — Apply the smallest targeted `edit` that fixes the root cause. Do not refactor unrelated code in the same step.
4. **Re-Verify** — Re-run the exact reproduction command plus relevant tests (`| tail -n 80`).
5. **Stop After 2 Failed Hypotheses** — If two distinct fixes fail, pause and re-check assumptions or ask the user rather than thrashing.

---
name: test-first
description: Write a tiny deterministic failing repro or unit test before implementing logic changes or fixes
---

# Skill: Test First

1. **Write a Failing Test First** — Add the smallest unit or integration test that captures the required behavior or reproduces the bug.
2. **Confirm It Fails for the Right Reason** — Run the test and inspect the failure output.
3. **Implement the Fix** — Write the cleanest minimal implementation using targeted `edit` patches.
4. **Confirm Green + No Regressions** — Run the new test and surrounding test suite (`| tail -n 80`).
5. **Keep Tests Deterministic** — Avoid flaky sleeps, live external network calls, or hardcoded machine paths.

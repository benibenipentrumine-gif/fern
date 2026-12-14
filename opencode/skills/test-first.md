# Skill: Test First

Use this playbook for logic changes, parsers, APIs, and bug fixes.

1. **Write a Failing Test First** — Add the smallest unit or integration test that captures the required behavior or reproduces the bug.
2. **Confirm It Fails for the Right Reason** — Run the test and save the failure log to `artifacts/`.
3. **Implement the Fix** — Write the cleanest minimal implementation using `edit` patches.
4. **Confirm Green + No Regressions** — Run the new test and the surrounding test suite. Save the full passing output to `artifacts/`.
5. **Keep Tests Deterministic** — Avoid flaky sleeps, live external network calls, or hardcoded local paths in tests.

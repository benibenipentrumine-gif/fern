# Skill: Debug Loop

Use this playbook when diagnosing and fixing a bug.

1. **Reproduce First** — Run the smallest command or test that triggers the exact failure. Save output to `artifacts/`. Never guess a fix before seeing the failure.
2. **Isolate Root Cause** — Read the exact stack trace, failing line, and caller. Confirm *why* it fails, not just *where*.
3. **Minimal Patch** — Apply the smallest targeted `edit` that fixes the root cause. Do not refactor unrelated code in the same step.
4. **Re-Verify** — Re-run the exact reproduction command plus relevant tests. Save the passing output to `artifacts/`.
5. **Stop After 2 Failed Hypotheses** — If two distinct fixes fail, do not thrash; report the evidence and blocker back to `re-planner`.

# Skill: Git Safety

Use this playbook for all git operations during a Fern run.

1. **Protect Existing Work** — Run `git status --short` first. Never discard, reset, or overwrite uncommitted user changes.
2. **Isolate on a Branch** — Start work on `fern/<project-name>` (`git checkout -b fern/<project-name>`). Never commit directly to `main` or `master` unless the user explicitly asks.
3. **Phase Checkpoints** — Commit only after `re-verifier` passes a phase: `git commit -m "fern: phase N — <short summary>"`.
4. **Never Commit Secrets** — Check `git diff --cached --name-only` before committing. Never stage `.env`, credentials, tokens, or private keys.
5. **Diff for Review** — Before final handoff, export `git diff main...HEAD > <run-dir>/artifacts/final.diff` (or against the base commit) so `re-reviewer` can audit it cleanly.

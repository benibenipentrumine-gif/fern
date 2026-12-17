---
name: git-safety
description: Safe branching, native OpenCode V2 worktree isolation, atomic commits, and secret protection
---

# Skill: Git Safety

1. **Protect Existing Work** — Run `git status --short` first. Never discard, reset, or overwrite uncommitted user changes.
2. **Isolate Risky Edits** — Use OpenCode V2 native `worktree_create` (or a dedicated `fern/<slug>` branch) before large refactors; clean up with `worktree_remove` when done.
3. **Atomic Checkpoints** — Commit only after local verification passes: `git commit -m "fern: <short summary>"`.
4. **Never Commit Secrets** — Check `git diff --cached --name-only` before committing. Never stage `.env`, credentials, tokens, or private keys.
5. **Never Force-Push Unasked** — Avoid `git push --force` and `git reset --hard` unless explicitly instructed.

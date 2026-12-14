<p align="center">
  <img src="assets/fern-logo.png" alt="Fern" width="220" />
</p>

# Fern

A lightweight, zero-dependency OpenCode V2 harness that makes smaller and free models (DeepSeek, local Qwen, etc.) perform like senior engineers on vibecoding, software, and reverse-engineering tasks—without context rot, MCP schema bloat, lazy stubs, or infinite retry loops.

## Install

**One-liner (remote):**

```bash
curl -fsSL https://raw.githubusercontent.com/benibenipentrumine-gif/fern/main/install.sh | bash
```

**Local clone:**

```bash
git clone https://github.com/benibenipentrumine-gif/fern.git && cd fern && ./install.sh
```

## What Gets Installed

| Component | Purpose |
| --- | --- |
| `commands/fern.md`, `commands/roast.md` | `/fern` (Grill & Roast + 3-Gate run) and `/roast` (standalone devil's advocate critic) |
| `agents/re-planner.md` | Primary orchestrator enforcing `00-RUN.md`, Grill & Roast gates, git checkpoints, and MCP diet |
| `agents/re-scout.md` | Scoped execution worker running shell, edits, git, and MCP tools, saving evidence to `artifacts/` |
| `agents/re-verifier.md`, `agents/re-reviewer.md` | Strict read-only evidence auditor (`00-RUN.md` vs `artifacts/`) and diff/idea critic |
| `skills/*.md` | 4 tiny on-demand micro-skills (`debug-loop`, `vibecode-ui`, `git-safety`, `test-first`) |
| `plugins/fern-guard/index.ts` | Zero-dep V2 plugin: loop blocker, Gate 3 halt, anti-stub guard, destructive-shell guard, compaction safeguard |

All runs live in `~/fern-runs/<project-name>/` (`00-RUN.md` + `artifacts/`).

## Usage

```text
/fern Build a local habit tracker web app with SQLite and keyboard shortcuts
/roast My idea to build a multi-tenant auth layer from scratch in a weekend
```

`re-planner` grills your requirements (Gate 1A), roasts weak assumptions (Gate 1B), writes `00-RUN.md` and waits for approval (Gate 2), delegates scoped tasks + git checkpoints to `re-scout`, pauses on 3 dead ends (Gate 3), and verifies + reviews before handoff.

## Uninstall

```bash
./uninstall.sh
```

Removes only Fern's files and `plugins/fern-guard/`. Your `opencode.json(c)` and `~/fern-runs/` logs are never touched.

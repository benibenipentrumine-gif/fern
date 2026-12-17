<p align="center">
  <img src="assets/fern-logo.png" alt="Fern" width="220" />
</p>

# Fern V2

An ultra-lean, cache-safe OpenCode V2 (`>= 2.4.3`) autonomous vibe-coding harness engineered to survive strict free-tier API limits while seamlessly supporting 1 to 20+ user-installed MCP servers.

## Install

**One-liner:**
```bash
curl -fsSL https://raw.githubusercontent.com/benibenipentrumine-gif/fern/main/install.sh | bash
```

**Local clone:**
```bash
git clone https://github.com/benibenipentrumine-gif/fern.git && cd fern && ./install.sh
```

*(Optional Lane 1 shell compression: install [RTK](https://github.com/rtk-ai/rtk) and run `FERN_INIT_RTK=1 ./install.sh` or `rtk init -g --opencode`.)*

## Architecture

| Component | Purpose |
| --- | --- |
| `agents/fern.md` | Primary coding agent — zero MCP schema bloat, cache-safe, restores V1 safety rules last |
| `agents/mcp-worker.md` | Isolated Code Mode subagent (`steps: 8`) with full MCP access & strict read-only local boundary |
| `agents/re-reviewer.md` | Strict read-only devil's advocate (`/roast`) & diff reviewer |
| `plugins/fern-core/index.ts` | Native `@opencode/plugin` V2 plugin: static MCP roster sync, compaction tool-strip, free-tier retry guard + Gemini 12.5s pacing, and opt-in bounded `/vibe` loop |
| `commands/` | `/fern`, `/vibe`, `/vibe-stop`, `/verify`, `/handoff`, `/roast` |
| `skills/*/SKILL.md` | 5 lazy-loaded micro-skills (`debug-loop`, `vibecode-ui`, `git-safety`, `test-first`, `mcp2cli-overflow`) |
| `templates/opencode.*.jsonc` | Strict V2 config profiles: `free` (default), `ultra-tight` (Groq/Ollama 32K), `power` (OpenCode Go) |

## Usage

```text
/fern                                          # Natural interactive activation
/vibe Build a habit tracker --verify "npm test" --max-turns 6 --safe
/vibe-stop                                     # Cleanly deactivate autonomous loop
/verify npm test                               # Zero-token local verification before waking Fern
/handoff                                       # <400-token cache-safe summary for /new
/roast My architecture plan                    # Devil's advocate stress test
```

## CLI & Profiles

```bash
npm run doctor                                 # Pre-flight V2 environment & config check
npm run profile -- free                        # Generate V2 opencode.jsonc (free | ultra-tight | power)
npm run profile -- free --direct-mcp my-docs   # Opt-in 1 small direct MCP (preserves hyphens!)
```

## Uninstall

```bash
./uninstall.sh
```

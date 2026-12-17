---
name: mcp2cli-overflow
description: Lane 3 overflow playbook using mcp2cli for rarely used MCPs, OpenAPI/GraphQL specs, or small local models (<=14B)
---

# Skill: Lane 3 — `mcp2cli` Overflow

Use `mcp2cli` via `shell` when:
- Calling a rarely used MCP server you do not want permanently mounted in `opencode.jsonc`.
- Querying an OpenAPI or GraphQL spec directly without adding an MCP server.
- Running on a small local Ollama model (<= 14B) that struggles with chained Code Mode scripts.

## Quick Commands
- Inspect tools on an MCP server: `mcp2cli --mcp "<server-cmd>" --list`
- Call a single tool: `mcp2cli --mcp "<server-cmd>" <tool-name> --arg key=value`
- Query an OpenAPI spec: `mcp2cli --spec <url-or-file> --list`

Always pipe large JSON output through `jq` or `head -n 80` so raw responses never bloat context.

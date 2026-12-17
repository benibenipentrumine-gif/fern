---
name: vibecode-ui
description: Ship real, complete UI slices with zero dead handlers, zero stubs, and verified builds
---

# Skill: Vibecode UI

1. **No Fake Wiring** — Every button, form, route, and state transition must be wired to real handlers and data. Never leave dead `onClick={() => {}}` stubs unless explicitly requested.
2. **Complete Components** — Write clean, complete code. Never truncate sections with `// ... rest of component` or `// TODO: implement`.
3. **Build & Typecheck** — Run the project's build/typecheck command after edits and fix all errors before moving on.
4. **Runtime Verification** — If a browser MCP (e.g. Camoufox) is configured, delegate a quick page check to `mcp-worker` to verify console errors and layout.
5. **Small Vertical Slices** — Ship one working end-to-end flow at a time before polishing visuals.

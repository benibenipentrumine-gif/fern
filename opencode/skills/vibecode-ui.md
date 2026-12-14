# Skill: Vibecode UI

Use this playbook when building or modifying frontend/UI features.

1. **No Fake Wiring** — Every button, form, route, and state transition must be wired to real handlers and data. Never leave dead `onClick={() => {}}` handlers or hardcoded mock stubs unless explicitly requested.
2. **Complete Components** — Write clean, complete code. Never truncate sections with `// ... rest of component` or `// TODO: implement`.
3. **Build & Typecheck** — Run the project's build/typecheck command after edits and save errors/results to `artifacts/`.
4. **Runtime Verification** — If a dev server or browser tool is available, load the page and check for runtime console errors, failed network requests, and broken layouts.
5. **Small Vertical Slices** — Ship one working end-to-end flow at a time before polishing visuals.

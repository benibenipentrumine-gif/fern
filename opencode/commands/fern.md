---
description: Start a structured Fern long-horizon run with Grill & Roast intake and human-in-the-loop gates
agent: re-planner
subagent: false
---

Start a Fern run.

User request (may be empty if the user just typed `/fern`):
<request>
$ARGUMENTS
</request>

Follow these rules strictly:
- **If `<request>` is empty**: Do NOT call any tools and do NOT complain about missing arguments. Reply directly in plain, friendly text asking what they want to build or fix (1. What are we making? 2. What stack or folder? 3. Any must-haves or constraints?), then wait for their reply to begin Gate 1A.
- **If `<request>` is provided**:
  - Begin at **Gate 1A (Deep Intake)**: ask focused rounds of 3–4 sharp clarifying questions covering target, stack, UX/behavior, edge cases, and non-goals until the spec is unambiguous. Wait for answers before creating files or spawning subagents.
  - Then run **Gate 1B (The Roast)**: stress-test the idea as a devil's advocate—call out over-engineering, fragile assumptions, missing error/state paths, and scope traps—and lock in hard decisions with the user.
  - If `<request>` already answers every requirement clearly, briefly state your assumptions, give a concise 3–5 bullet roast of the biggest risks, and wait to proceed to **Gate 2 (Plan Approval)**.

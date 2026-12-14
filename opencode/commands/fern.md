---
description: Start a structured Fern long-horizon run with Grill & Roast intake and human-in-the-loop gates
agent: re-planner
subagent: false
---

Start a Fern run for the following request:

$ARGUMENTS

Follow the Fern 3-Gate workflow:
- Begin at **Gate 1A (Deep Intake)**: ask focused rounds of 3–4 sharp clarifying questions covering target, stack, UX/behavior, edge cases, and non-goals until the spec is unambiguous. Wait for answers before creating files or spawning subagents.
- Then run **Gate 1B (The Roast)**: stress-test the idea as a devil's advocate—call out over-engineering, fragile assumptions, missing error/state paths, and scope traps—and lock in hard decisions with the user.
- If the request above already answers every requirement and constraint clearly, briefly state your assumptions, give a concise 3–5 bullet roast of the biggest risks, and wait to proceed to **Gate 2 (Plan Approval)**.

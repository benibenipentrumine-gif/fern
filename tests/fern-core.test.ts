import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import fernCore from "../opencode/plugins/fern-core/index.ts";
import type { FernCoreOptions, VibeState } from "../opencode/plugins/fern-core/index.ts";

interface MockHarness {
  workDir: string;
  mcpTransforms: Array<(editor: unknown) => void>;
  agentTransforms: Array<(editor: unknown) => void>;
  sessionHooks: Array<{ name: string; providerID?: string; fn: (event: unknown) => Promise<void> | void }>;
  agentReloadCount: number;
  syntheticCalls: Array<{ sessionID: string; text: string }>;
  cleanup: () => Promise<void>;
  fireMcpTransform: (servers: Array<[string, { disabled?: boolean }]>) => void;
  fireAgentTransform: (agents: Record<string, { description: string }>) => void;
  fireCompaction: (tools: Record<string, unknown>) => Promise<void>;
  fireRetry: (event: {
    sessionID: string;
    providerID: string;
    errorType: string;
    attempt: number;
    decision: { retry: false } | { retry: true; delay: number };
  }) => Promise<{ retry: false } | { retry: true; delay: number }>;
  fireIdle: (event: {
    sessionID: string;
    background?: Array<{ kind: "shell" | "subagent"; sessionID: string }>;
  }) => Promise<void>;
}

async function createHarness(options: FernCoreOptions = {}): Promise<MockHarness> {
  const workDir = mkdtempSync(join(tmpdir(), "fern-core-test-"));
  const mcpTransforms: Array<(editor: unknown) => void> = [];
  const agentTransforms: Array<(editor: unknown) => void> = [];
  const sessionHooks: Array<{ name: string; providerID?: string; fn: (event: unknown) => Promise<void> | void }> = [];
  const syntheticCalls: Array<{ sessionID: string; text: string }> = [];
  let agentReloadCount = 0;

  const ctx = {
    location: { directory: workDir },
    options,
    mcp: {
      transform: async (cb: (editor: unknown) => void) => {
        mcpTransforms.push(cb);
        return { dispose: async () => {} };
      },
    },
    agent: {
      transform: async (cb: (editor: unknown) => void) => {
        agentTransforms.push(cb);
        return { dispose: async () => {} };
      },
      reload: async () => {
        agentReloadCount += 1;
      },
    },
    session: {
      hook: async (
        name: string,
        fn: (event: unknown) => Promise<void> | void,
        hookOpts?: { providerID?: string },
      ) => {
        sessionHooks.push({ name, providerID: hookOpts?.providerID, fn });
        return { dispose: async () => {} };
      },
      synthetic: async (input: { sessionID: string; text: string }) => {
        syntheticCalls.push(input);
      },
    },
  };

  const cleanupFn = await fernCore.setup(ctx as unknown as Parameters<typeof fernCore.setup>[0]);

  const harness: MockHarness = {
    workDir,
    mcpTransforms,
    agentTransforms,
    sessionHooks,
    get agentReloadCount() {
      return agentReloadCount;
    },
    syntheticCalls,
    cleanup: async () => {
      if (typeof cleanupFn === "function") await cleanupFn();
      rmSync(workDir, { recursive: true, force: true });
    },
    fireMcpTransform(servers) {
      const editor = { list: () => servers };
      for (const cb of mcpTransforms) cb(editor);
    },
    fireAgentTransform(agents) {
      const editor = {
        update: (id: string, fn: (agent: { description: string }) => void) => {
          if (agents[id]) fn(agents[id]);
        },
      };
      for (const cb of agentTransforms) cb(editor);
    },
    async fireCompaction(tools) {
      const event = { tools };
      for (const h of sessionHooks) {
        if (h.name === "compaction") await h.fn(event);
      }
    },
    async fireRetry(input) {
      const event = {
        sessionID: input.sessionID,
        agent: "fern",
        model: { providerID: input.providerID, id: "test-model" },
        error: { type: input.errorType },
        attempt: input.attempt,
        decision: input.decision,
      };
      for (const h of sessionHooks) {
        if (h.name !== "retry") continue;
        if (h.providerID && h.providerID !== input.providerID) continue;
        await h.fn(event);
      }
      return event.decision;
    },
    async fireIdle(input) {
      const event = {
        sessionID: input.sessionID,
        background: input.background ?? [],
      };
      for (const h of sessionHooks) {
        if (h.name === "experimental.idle") await h.fn(event);
      }
    },
  };

  return harness;
}

describe("fern-core plugin", () => {
  it("exports id 'fern-core' and syncs MCP roster into mcp-worker description without duplicating", async () => {
    assert.equal(fernCore.id, "fern-core");
    const h = await createHarness();
    try {
      const agents = {
        "mcp-worker": { description: "Isolated MCP subagent." },
      };

      // Initial roster with one disabled server
      h.fireMcpTransform([
        ["github", {}],
        ["camoufox", {}],
        ["disabled-srv", { disabled: true }],
      ]);
      assert.equal(h.agentReloadCount, 1);
      h.fireAgentTransform(agents);
      assert.equal(
        agents["mcp-worker"].description,
        "Isolated MCP subagent. Connected MCP servers: camoufox, github.",
      );

      // Identical roster should NOT trigger another reload
      h.fireMcpTransform([
        ["camoufox", {}],
        ["github", {}],
      ]);
      assert.equal(h.agentReloadCount, 1);

      // Adding a server triggers reload and replaces suffix cleanly (preserving base description)
      h.fireMcpTransform([
        ["camoufox", {}],
        ["github", {}],
        ["my-docs", {}],
      ]);
      assert.equal(h.agentReloadCount, 2);
      h.fireAgentTransform(agents);
      assert.equal(
        agents["mcp-worker"].description,
        "Isolated MCP subagent. Connected MCP servers: camoufox, github, my-docs.",
      );
    } finally {
      await h.cleanup();
    }
  });

  it("strips all tool keys during compaction", async () => {
    const h = await createHarness();
    try {
      const tools: Record<string, unknown> = {
        read: { description: "read" },
        shell: { description: "shell" },
        execute: { description: "execute" },
      };
      await h.fireCompaction(tools);
      assert.deepEqual(Object.keys(tools), []);
    } finally {
      await h.cleanup();
    }
  });

  it("enforces maxRetries (attempt starts at 2) and Google 12500ms floor only for google provider", async () => {
    const h = await createHarness({ maxRetries: 2, geminiMinRetryDelayMs: 12500 });
    try {
      // Attempt 2 (1st retry) on non-google: allowed with original delay
      const d1 = await h.fireRetry({
        sessionID: "s1",
        providerID: "openrouter",
        errorType: "provider.rate-limit",
        attempt: 2,
        decision: { retry: true, delay: 2000 },
      });
      assert.deepEqual(d1, { retry: true, delay: 2000 });

      // Attempt 3 (2nd retry) on google: allowed, delay floored to 12500ms
      const d2 = await h.fireRetry({
        sessionID: "s1",
        providerID: "google",
        errorType: "provider.rate-limit",
        attempt: 3,
        decision: { retry: true, delay: 3000 },
      });
      assert.deepEqual(d2, { retry: true, delay: 12500 });

      // Attempt 4 (> maxRetries + 1 = 3): stopped!
      const d3 = await h.fireRetry({
        sessionID: "s1",
        providerID: "google",
        errorType: "provider.rate-limit",
        attempt: 4,
        decision: { retry: true, delay: 5000 },
      });
      assert.deepEqual(d3, { retry: false });

      // Non-rate-limit errors are untouched
      const d4 = await h.fireRetry({
        sessionID: "s1",
        providerID: "google",
        errorType: "provider.network",
        attempt: 9,
        decision: { retry: true, delay: 1000 },
      });
      assert.deepEqual(d4, { retry: true, delay: 1000 });
    } finally {
      await h.cleanup();
    }
  });

  it("vibe loop stays silent when inactive and skips when session owns background work", async () => {
    const h = await createHarness();
    try {
      // No .fern/vibe-state.json -> silent
      await h.fireIdle({ sessionID: "s1" });
      assert.equal(h.syntheticCalls.length, 0);

      // Active state + running background work owned by s1 -> skip
      const fernDir = join(h.workDir, ".fern");
      mkdirSync(fernDir, { recursive: true });
      writeFileSync(join(fernDir, "TASK.md"), "- [ ] Build feature\n");
      writeFileSync(
        join(fernDir, "vibe-state.json"),
        JSON.stringify({ active: true, sessionID: "s1", maxTurns: 6, turns: 0 }),
      );

      await h.fireIdle({
        sessionID: "s1",
        background: [{ kind: "subagent", sessionID: "s1" }],
      });
      assert.equal(h.syntheticCalls.length, 0);

      // Background work owned by a DIFFERENT session does not block s1
      await h.fireIdle({
        sessionID: "s1",
        background: [{ kind: "shell", sessionID: "child-session" }],
      });
      assert.equal(h.syntheticCalls.length, 1);
      assert.match(h.syntheticCalls[0].text, /Turn 1\/6/);
      assert.match(h.syntheticCalls[0].text, /Build feature/);
    } finally {
      await h.cleanup();
    }
  });

  it("vibe loop stops cleanly when TASK.md is complete and local verify passes", async () => {
    const h = await createHarness();
    try {
      const fernDir = join(h.workDir, ".fern");
      mkdirSync(fernDir, { recursive: true });
      writeFileSync(join(fernDir, "TASK.md"), "- [x] Done item\n");
      const statePath = join(fernDir, "vibe-state.json");
      writeFileSync(
        statePath,
        JSON.stringify({
          active: true,
          sessionID: "s2",
          maxTurns: 6,
          turns: 0,
          verifyCmd: "node -e \"process.exit(0)\"",
        }),
      );

      await h.fireIdle({ sessionID: "s2" });
      assert.equal(h.syntheticCalls.length, 0);
      const saved = JSON.parse(readFileSync(statePath, "utf8")) as VibeState;
      assert.equal(saved.active, false);
      assert.equal(saved.stopReason, "completed");
    } finally {
      await h.cleanup();
    }
  });

  it("vibe loop trips 3-strike circuit breaker on identical failures", async () => {
    const h = await createHarness();
    try {
      const fernDir = join(h.workDir, ".fern");
      mkdirSync(fernDir, { recursive: true });
      writeFileSync(join(fernDir, "TASK.md"), "- [ ] Fix build\n");
      const statePath = join(fernDir, "vibe-state.json");
      writeFileSync(
        statePath,
        JSON.stringify({
          active: true,
          sessionID: "s3",
          maxTurns: 6,
          turns: 0,
          verifyCmd: "node -e \"console.error('TS2322: type mismatch'); process.exit(1)\"",
        }),
      );

      await h.fireIdle({ sessionID: "s3" }); // strike 1 -> synthetic turn 1
      await h.fireIdle({ sessionID: "s3" }); // strike 2 -> synthetic turn 2
      await h.fireIdle({ sessionID: "s3" }); // strike 3 -> circuit breaker!

      const saved = JSON.parse(readFileSync(statePath, "utf8")) as VibeState;
      assert.equal(saved.active, false);
      assert.equal(saved.stopReason, "circuit-breaker");
      assert.equal(h.syntheticCalls.length, 3);
      assert.match(h.syntheticCalls[2].text, /3-strike circuit breaker/i);
    } finally {
      await h.cleanup();
    }
  });

  it("vibe loop stops at maxTurns and stops after rate-limit exhaustion", async () => {
    const h = await createHarness({ maxRetries: 1 });
    try {
      const fernDir = join(h.workDir, ".fern");
      mkdirSync(fernDir, { recursive: true });
      writeFileSync(join(fernDir, "TASK.md"), "- [ ] Task A\n");
      const statePath = join(fernDir, "vibe-state.json");

      // Test maxTurns cap
      writeFileSync(
        statePath,
        JSON.stringify({ active: true, sessionID: "s4", maxTurns: 2, turns: 2 }),
      );
      await h.fireIdle({ sessionID: "s4" });
      assert.equal(h.syntheticCalls.length, 0);
      assert.equal((JSON.parse(readFileSync(statePath, "utf8")) as VibeState).stopReason, "max-turns");

      // Test rate-limit exhaustion kill switch
      await h.fireRetry({
        sessionID: "s5",
        providerID: "openrouter",
        errorType: "provider.rate-limit",
        attempt: 3, // > maxRetries(1) + 1
        decision: { retry: true, delay: 1000 },
      });
      writeFileSync(
        statePath,
        JSON.stringify({ active: true, sessionID: "s5", maxTurns: 6, turns: 0 }),
      );
      await h.fireIdle({ sessionID: "s5" });
      assert.equal(h.syntheticCalls.length, 0);
      const saved = JSON.parse(readFileSync(statePath, "utf8")) as VibeState;
      assert.equal(saved.active, false);
      assert.equal(saved.stopReason, "rate-limit-exhausted");
    } finally {
      await h.cleanup();
    }
  });
});

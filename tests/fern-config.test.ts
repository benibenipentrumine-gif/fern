import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  auditConfigForV1Keys,
  buildFernConfigObject,
  generateFernJsonc,
  type PermissionRule,
} from "../scripts/fern-cli.ts";

function stripJsoncComments(raw: string): string {
  return raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

describe("fern V2 config generator", () => {
  it("generates valid V2 JSONC for all 3 profiles with zero legacy V1 keys", () => {
    for (const profile of ["free", "ultra-tight", "power"] as const) {
      const jsonc = generateFernJsonc({ profile });
      const parsed = JSON.parse(stripJsoncComments(jsonc)) as Record<string, unknown>;
      assert.deepEqual(auditConfigForV1Keys(parsed), []);
      assert.equal(parsed.default_agent, "fern");

      const compaction = parsed.compaction as { background: boolean; keep: { tokens: number } };
      if (profile === "power") {
        assert.equal(compaction.background, true);
      } else {
        assert.equal(compaction.background, false);
      }

      const toolOutput = parsed.tool_output as { max_lines: number; max_bytes: number };
      if (profile === "ultra-tight") {
        assert.equal(toolOutput.max_lines, 250);
        assert.equal(toolOutput.max_bytes, 8192);
      } else {
        assert.equal(toolOutput.max_lines, 400);
        assert.equal(toolOutput.max_bytes, 16384);
      }
    }
  });

  it("preserves hyphens verbatim in direct MCP allowlist and places safety rules last", () => {
    const cfg = buildFernConfigObject({
      profile: "free",
      directMcp: "my-docs-server",
      includeRateLimitFallback: true,
    });

    const mcp = cfg.mcp as { servers: Record<string, { codemode?: boolean }> };
    assert.equal(mcp.servers["my-docs-server"]?.codemode, false);

    const agents = cfg.agents as { fern: { permissions: PermissionRule[] } };
    const perms = agents.fern.permissions;
    const mcpIdx = perms.findIndex((r) => r.action === "my-docs-server_*" && r.effect === "allow");
    const envAskIdx = perms.findIndex((r) => r.action === "read" && r.resource === "*.env" && r.effect === "ask");
    const rmDenyIdx = perms.findIndex((r) => r.action === "shell" && r.resource === "rm -rf *" && r.effect === "deny");

    assert.ok(mcpIdx > 0, "direct MCP allow rule must exist with hyphens preserved");
    assert.ok(envAskIdx > mcpIdx, "safety rules must appear AFTER direct MCP allow rule");
    assert.ok(rmDenyIdx > mcpIdx, "rm -rf deny rule must appear AFTER direct MCP allow rule");

    const plugins = cfg.plugins as unknown[];
    assert.ok(plugins.includes("@azumag/opencode-rate-limit-fallback@2.1.0"));
  });

  it("detects deprecated V1 config keys accurately", () => {
    const legacy = auditConfigForV1Keys({
      permission: {},
      small_model: "foo",
      compaction: { prune: true, tail_turns: 4 },
      mcp: { github: { type: "local" } },
    });
    assert.ok(legacy.includes("permission"));
    assert.ok(legacy.includes("small_model"));
    assert.ok(legacy.includes("compaction.prune"));
    assert.ok(legacy.includes("compaction.tail_turns"));
    assert.ok(legacy.some((k) => k.startsWith("mcp.github")));
  });
});

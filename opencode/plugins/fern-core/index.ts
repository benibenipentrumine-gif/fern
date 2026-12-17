import { exec } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { Plugin } from "@opencode/plugin";

interface Disposable {
  readonly dispose: () => Promise<void>;
}

const execAsync = promisify(exec);

export interface FernCoreOptions {
  mcpRosterSync?: boolean;
  compactionToolStrip?: boolean;
  rateLimitGuard?: boolean;
  maxRetries?: number;
  geminiMinRetryDelayMs?: number;
  vibeLoop?: boolean;
  defaultMaxTurns?: number;
  verifyTimeoutMs?: number;
  verifyMaxLines?: number;
  mcpWorkerAgentId?: string;
}

export interface VibeState {
  active: boolean;
  sessionID?: string;
  goal?: string;
  maxTurns?: number;
  turns?: number;
  verifyCmd?: string;
  strikeCount?: number;
  lastFingerprint?: string;
  stopReason?: string;
}

export interface VerifyResult {
  ok: boolean;
  exitCode: number;
  output: string;
}

const ANSI_RE = /\x1B\[[0-?]*[ -/]*[@-~]/g;
const ROSTER_SUFFIX_RE = /\s*Connected MCP servers:[^\n]*$/m;

export function stripAnsiAndTail(raw: string, maxLines = 40): string {
  const cleaned = raw.replace(ANSI_RE, "").replace(/\r\n/g, "\n");
  const lines = cleaned
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);
  return lines.slice(-maxLines).join("\n");
}

export function extractUncheckedTasks(markdown: string): string[] {
  const tasks: string[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const match = /^\s*[-*]\s+\[\s\]\s+(.+?)\s*$/.exec(line);
    if (match?.[1]) tasks.push(match[1]);
  }
  return tasks;
}

export function fingerprintProgress(nextTask: string | undefined, verify: VerifyResult | null): string {
  const payload = JSON.stringify({
    nextTask: nextTask ?? "",
    exitCode: verify ? verify.exitCode : 0,
    output: verify ? verify.output : "",
  });
  return createHash("sha256").update(payload).digest("hex").slice(0, 16);
}

export async function runLocalVerify(
  command: string,
  cwd: string,
  timeoutMs = 30_000,
  maxLines = 40,
): Promise<VerifyResult> {
  try {
    const { stdout, stderr } = await execAsync(command, {
      cwd,
      timeout: timeoutMs,
      maxBuffer: 2 * 1024 * 1024,
      env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
    });
    return {
      ok: true,
      exitCode: 0,
      output: stripAnsiAndTail(`${stdout}\n${stderr}`, maxLines),
    };
  } catch (err: unknown) {
    const execErr = err as { code?: number | string; stdout?: string; stderr?: string; message?: string };
    const exitCode = typeof execErr.code === "number" ? execErr.code : 1;
    const combined = `${execErr.stdout ?? ""}\n${execErr.stderr ?? ""}`.trim() || execErr.message || "Verification failed";
    return {
      ok: false,
      exitCode,
      output: stripAnsiAndTail(combined, maxLines),
    };
  }
}

function readOptions(raw: Readonly<Record<string, unknown>> | undefined): Required<FernCoreOptions> {
  const opt = raw ?? {};
  const bool = (key: string, fallback: boolean): boolean =>
    typeof opt[key] === "boolean" ? (opt[key] as boolean) : fallback;
  const num = (key: string, fallback: number): number =>
    typeof opt[key] === "number" && Number.isFinite(opt[key] as number) ? (opt[key] as number) : fallback;
  const str = (key: string, fallback: string): string =>
    typeof opt[key] === "string" && (opt[key] as string).length > 0 ? (opt[key] as string) : fallback;

  return {
    mcpRosterSync: bool("mcpRosterSync", true),
    compactionToolStrip: bool("compactionToolStrip", true),
    rateLimitGuard: bool("rateLimitGuard", true),
    maxRetries: Math.max(0, num("maxRetries", 2)),
    geminiMinRetryDelayMs: Math.max(0, num("geminiMinRetryDelayMs", 12_500)),
    vibeLoop: bool("vibeLoop", true),
    defaultMaxTurns: Math.max(1, num("defaultMaxTurns", 6)),
    verifyTimeoutMs: Math.max(1_000, num("verifyTimeoutMs", 30_000)),
    verifyMaxLines: Math.max(5, num("verifyMaxLines", 40)),
    mcpWorkerAgentId: str("mcpWorkerAgentId", "mcp-worker"),
  };
}

function readVibeState(statePath: string): VibeState | null {
  if (!existsSync(statePath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(statePath, "utf8")) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as VibeState;
  } catch {
    return null;
  }
}

function writeVibeState(statePath: string, state: VibeState): void {
  writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n", "utf8");
}

export default Plugin.define({
  id: "fern-core",
  async setup(ctx) {
    const opts = readOptions(ctx.options);
    const registrations: Disposable[] = [];
    const rateLimitExhaustedSessions = new Set<string>();
    let enabledMcpNames: string[] = [];
    let lastRosterKey = "";

    // (a) Static Cache-Safe MCP Roster Sync
    if (opts.mcpRosterSync) {
      registrations.push(
        await ctx.mcp.transform((editor) => {
          try {
            const names = editor
              .list()
              .filter(([, cfg]) => !cfg.disabled)
              .map(([name]) => name)
              .sort((a, b) => a.localeCompare(b));
            const rosterKey = names.join(", ");
            if (rosterKey !== lastRosterKey) {
              enabledMcpNames = names;
              lastRosterKey = rosterKey;
              void Promise.resolve(ctx.agent.reload()).catch(() => {});
            }
          } catch {
            // Fail open
          }
        }),
      );

      registrations.push(
        await ctx.agent.transform((editor) => {
          try {
            editor.update(opts.mcpWorkerAgentId, (agent) => {
              const base = (agent.description ?? "").replace(ROSTER_SUFFIX_RE, "").trimEnd();
              agent.description =
                enabledMcpNames.length > 0
                  ? `${base} Connected MCP servers: ${enabledMcpNames.join(", ")}.`.trim()
                  : base;
            });
          } catch {
            // Fail open
          }
        }),
      );

      // Trigger initial transform pass so mcp-worker gets the connected MCP roster on turn 1
      if (typeof ctx.mcp.reload === "function") {
        void Promise.resolve(ctx.mcp.reload()).catch(() => {});
      }
    }

    // (b) Compaction Tool-Strip Guard (fixes V2 #54697 / #53242)
    if (opts.compactionToolStrip) {
      registrations.push(
        await ctx.session.hook("compaction", (event) => {
          try {
            for (const key of Object.keys(event.tools)) {
              delete event.tools[key];
            }
          } catch {
            // Fail open
          }
        }),
      );
    }

    // (c) Free-Tier Rate-Limit Guard & Pacing
    if (opts.rateLimitGuard) {
      registrations.push(
        await ctx.session.hook("retry", (event) => {
          try {
            if (event.error.type !== "provider.rate-limit") return;
            // event.attempt starts at 2 on the first retry
            if (event.attempt > opts.maxRetries + 1) {
              event.decision = { retry: false };
              rateLimitExhaustedSessions.add(event.sessionID);
            }
          } catch {
            // Fail open
          }
        }),
      );

      registrations.push(
        await ctx.session.hook(
          "retry",
          (event) => {
            try {
              if (event.error.type !== "provider.rate-limit") return;
              if (event.decision.retry) {
                event.decision = {
                  retry: true,
                  delay: Math.max(event.decision.delay, opts.geminiMinRetryDelayMs),
                };
              }
            } catch {
              // Fail open
            }
          },
          { providerID: "google" },
        ),
      );
    }

    // (d) Opt-In, Strictly Bounded Autonomous Vibe Loop
    if (opts.vibeLoop) {
      registrations.push(
        await ctx.session.hook("experimental.idle", async (event) => {
          try {
            const workDir = ctx.location.directory;
            const fernDir = join(workDir, ".fern");
            const statePath = join(fernDir, "vibe-state.json");
            const state = readVibeState(statePath);
            if (!state || state.active !== true) return;

            // Bind sessionID on first idle if omitted by /vibe, otherwise require exact match
            if (state.sessionID && state.sessionID !== event.sessionID) return;
            if (!state.sessionID) {
              state.sessionID = event.sessionID;
            }

            // Wait if this session still owns running background work
            const hasOwnBackground = event.background.some((job) => job.sessionID === event.sessionID);
            if (hasOwnBackground) return;

            // Rate-limit kill switch
            if (rateLimitExhaustedSessions.has(event.sessionID)) {
              state.active = false;
              state.stopReason = "rate-limit-exhausted";
              writeVibeState(statePath, state);
              return;
            }

            const taskPath = join(fernDir, "TASK.md");
            const taskMarkdown = existsSync(taskPath) ? readFileSync(taskPath, "utf8") : "";
            const unchecked = extractUncheckedTasks(taskMarkdown);

            const verifyCmd = typeof state.verifyCmd === "string" ? state.verifyCmd.trim() : "";
            const verifyResult =
              verifyCmd.length > 0
                ? await runLocalVerify(verifyCmd, workDir, opts.verifyTimeoutMs, opts.verifyMaxLines)
                : null;

            // All checklist items done AND verification passed (or none configured)
            if (unchecked.length === 0 && (!verifyResult || verifyResult.ok)) {
              state.active = false;
              state.stopReason = "completed";
              writeVibeState(statePath, state);
              return;
            }

            const maxTurns =
              typeof state.maxTurns === "number" && state.maxTurns > 0
                ? state.maxTurns
                : opts.defaultMaxTurns;
            const turns = typeof state.turns === "number" && state.turns >= 0 ? state.turns : 0;

            if (turns >= maxTurns) {
              state.active = false;
              state.stopReason = "max-turns";
              writeVibeState(statePath, state);
              return;
            }

            // 3-strike identical-failure/checklist circuit breaker
            const fp = fingerprintProgress(unchecked[0], verifyResult);
            const strikes = fp === state.lastFingerprint ? (state.strikeCount ?? 0) + 1 : 1;
            state.lastFingerprint = fp;
            state.strikeCount = strikes;

            if (strikes >= 3) {
              state.active = false;
              state.stopReason = "circuit-breaker";
              writeVibeState(statePath, state);
              await ctx.session.synthetic({
                sessionID: event.sessionID,
                text:
                  "Fern vibe loop paused (3-strike circuit breaker: identical blocker repeated 3 times). " +
                  "Summarize the blocker concisely and ask the user for direction before doing more work.",
              });
              return;
            }

            state.turns = turns + 1;
            writeVibeState(statePath, state);

            const parts: string[] = [
              `[Fern Vibe Loop — Turn ${state.turns}/${maxTurns}]`,
            ];
            if (verifyResult && !verifyResult.ok) {
              parts.push(
                `Local verify (\`${verifyCmd}\`) failed (exit ${verifyResult.exitCode}):\n\`\`\`text\n${verifyResult.output}\n\`\`\``,
              );
            }
            if (unchecked.length > 0) {
              parts.push(`Next unchecked task in .fern/TASK.md: ${unchecked[0]}`);
            }
            parts.push("Fix the failure or complete the next item cleanly, then update .fern/TASK.md.");

            await ctx.session.synthetic({
              sessionID: event.sessionID,
              text: parts.join("\n\n"),
            });
          } catch {
            // Fail open — never crash an OpenCode session
          }
        }),
      );
    }

    return async () => {
      rateLimitExhaustedSessions.clear();
      for (const reg of registrations) {
        await Promise.resolve(reg.dispose()).catch(() => {});
      }
      registrations.length = 0;
    };
  },
});

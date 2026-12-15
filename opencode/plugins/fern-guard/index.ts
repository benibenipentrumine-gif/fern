// Fern Guard — zero-dependency OpenCode V2 loop, stub, safety & compaction safeguard plugin

interface WorkspaceState {
  mutationEpoch: number;
  failedFingerprints: Set<string>;
  readCounts: Map<string, number>;
  consecutiveFailures: number;
  gate3Armed: boolean;
}

class FernGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FernGuardError";
  }
}

const MUTATING_FILE_TOOLS = new Set(["edit", "write", "patch"]);
const READ_ONLY_TOOLS = new Set(["read", "glob", "grep", "question"]);
const LEDGER_TOOLS = new Set(["read", "edit", "write", "patch"]);
const NON_CODE_EXT_RE = /\.(?:md|markdown|txt|rst|adoc)$/i;

const LAZY_STUB_PATTERNS: ReadonlyArray<{ label: string; re: RegExp }> = [
  {
    label: "ellipsis truncation comment",
    re: /^\+?\s*(?:\/\/|#|\/\*|<!--)\s*\.\.\.\s*(?:existing|rest|remaining|previous|unchanged|more|omitted|snip)\b/im,
  },
  {
    label: "existing-code placeholder comment",
    re: /^\+?\s*(?:\/\/|#|\/\*|<!--)\s*(?:existing|rest of|remaining)\s+(?:code|file|implementation|component)\b/im,
  },
  {
    label: "unimplemented TODO stub",
    re: /^\+?\s*(?:\/\/|#|\/\*)\s*TODO\s*:\s*(?:implement|add implementation|fill in|complete this)\b/im,
  },
];

const DESTRUCTIVE_SHELL_PATTERNS: ReadonlyArray<{ label: string; re: RegExp }> = [
  {
    label: "git force push",
    re: /\bgit\s+push\b[^\n]*(?:\s--force\b|\s-f(?:\s|$))/,
  },
  {
    label: "git reset --hard",
    re: /\bgit\s+reset\s+--hard\b/,
  },
  {
    label: "git clean -fd",
    re: /\bgit\s+clean\s+-(?:[a-zA-Z]*f[a-zA-Z]*d|[a-zA-Z]*d[a-zA-Z]*f)[a-zA-Z]*\b/,
  },
  {
    label: "catastrophic rm -rf",
    re: /\brm\s+-(?:[a-zA-Z]*r[a-zA-Z]*f|[a-zA-Z]*f[a-zA-Z]*r)[a-zA-Z]*\s+(?:\/(?:\s|$|\*)|~(?:\/)?(?:\s|$)|\$HOME(?:\/)?(?:\s|$)|\.\.(?:\/)?(?:\s|$))/,
  },
  {
    label: "staging secret/.env file",
    re: /\bgit\s+add\b[^\n]*(?:^|\s|\/)(?:\.env(?:\.local|\.prod|\.production)?|id_rsa|id_ed25519|[^\s/]*\.pem)(?:\s|$)/,
  },
];

function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map(canonicalize).join(",") + "]";
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalize(obj[k])).join(",") + "}";
}

function hashString(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

function makeFingerprint(tool: string, args: unknown): string {
  return hashString(tool + "::" + canonicalize(args ?? {}));
}

function getTargetPath(args: Record<string, unknown> | undefined): string {
  if (typeof args?.path === "string") return args.path;
  if (typeof args?.filePath === "string") return args.filePath;
  return "";
}

function isLedgerOrQuestion(tool: string, args: Record<string, unknown> | undefined): boolean {
  if (tool === "question") return true;
  if (!LEDGER_TOOLS.has(tool)) return false;
  return /(?:^|[\\/])00-RUN\.md$/i.test(getTargetPath(args));
}

function checkLazyStub(tool: string, args: Record<string, unknown> | undefined): void {
  if (!MUTATING_FILE_TOOLS.has(tool) || !args) return;
  const target = getTargetPath(args);
  if (target && NON_CODE_EXT_RE.test(target)) return;

  const text =
    (typeof args.content === "string" && args.content) ||
    (typeof args.newString === "string" && args.newString) ||
    (typeof args.replacement === "string" && args.replacement) ||
    (typeof args.patch === "string" && args.patch) ||
    "";
  if (!text) return;

  for (const { label, re } of LAZY_STUB_PATTERNS) {
    if (re.test(text)) {
      throw new FernGuardError(
        `Fern Guard blocked a lazy/truncated ${tool} in "${target || "file"}" (${label}). Write complete, working code or use a targeted edit instead.`
      );
    }
  }
}

function checkDestructiveShell(tool: string, args: Record<string, unknown> | undefined): void {
  if (tool !== "shell" || !args) return;
  const cmd =
    (typeof args.command === "string" && args.command) ||
    (typeof args.cmd === "string" && args.cmd) ||
    "";
  if (!cmd) return;

  for (const { label, re } of DESTRUCTIVE_SHELL_PATTERNS) {
    if (re.test(cmd)) {
      throw new FernGuardError(
        `Fern Guard blocked a destructive or secret-exposing shell command (${label}). Ask the user for explicit approval before running destructive operations.`
      );
    }
  }
}

export default {
  id: "fern-guard",
  async setup(ctx: any) {
    const workspaces = new Map<string, WorkspaceState>();

    function getWorkspaceKey(event: any): string {
      return (
        (typeof event?.directory === "string" && event.directory) ||
        (typeof event?.workspace === "string" && event.workspace) ||
        (typeof ctx?.directory === "string" && ctx.directory) ||
        (typeof ctx?.worktree === "string" && ctx.worktree) ||
        "default"
      );
    }

    function getState(key: string): WorkspaceState {
      let state = workspaces.get(key);
      if (!state) {
        state = {
          mutationEpoch: 0,
          failedFingerprints: new Set<string>(),
          readCounts: new Map<string, number>(),
          consecutiveFailures: 0,
          gate3Armed: false,
        };
        workspaces.set(key, state);
      }
      return state;
    }

    function resetState(state: WorkspaceState): void {
      state.mutationEpoch += 1;
      state.failedFingerprints.clear();
      state.readCounts.clear();
      state.consecutiveFailures = 0;
      state.gate3Armed = false;
    }

    if (ctx?.tool?.hook) {
      ctx.tool.hook("execute.before", async (event: any) => {
        try {
          const tool = typeof event?.tool === "string" ? event.tool : "";
          if (!tool) return;
          const args = (event?.args ?? event?.input) as Record<string, unknown> | undefined;
          const state = getState(getWorkspaceKey(event));

          if (state.gate3Armed && !isLedgerOrQuestion(tool, args)) {
            throw new FernGuardError(
              "Fern Gate 3 halt: 3 consecutive tool failures reached. Record what failed in ## Dead Ends in 00-RUN.md and ask the user for direction before running more tools."
            );
          }

          checkDestructiveShell(tool, args);
          checkLazyStub(tool, args);

          const fp = `${state.mutationEpoch}:${makeFingerprint(tool, args)}`;
          if (state.failedFingerprints.has(fp)) {
            throw new FernGuardError(
              `Fern Guard blocked a duplicate failed "${tool}" call (no file edits since last failure). Check ## Dead Ends in 00-RUN.md and try a different approach.`
            );
          }

          if (tool === "read" && !isLedgerOrQuestion(tool, args)) {
            const count = state.readCounts.get(fp) ?? 0;
            if (count >= 2) {
              throw new FernGuardError(
                `Fern Guard blocked a redundant re-read of "${getTargetPath(args) || "file"}" (already read twice with no file edits since). Use the content already in context and produce your answer.`
              );
            }
          }
        } catch (err) {
          if (err instanceof FernGuardError) throw err;
        }
      });

      ctx.tool.hook("execute.after", async (event: any) => {
        try {
          const tool = typeof event?.tool === "string" ? event.tool : "";
          if (!tool) return;
          const args = (event?.args ?? event?.input) as Record<string, unknown> | undefined;
          const state = getState(getWorkspaceKey(event));
          const status = event?.status;
          const meta = event?.result?.metadata;
          const exitCode = typeof meta?.exit === "number" ? meta.exit : meta?.exitCode;
          const failed =
            status === "error" ||
            (tool === "shell" && typeof exitCode === "number" && exitCode !== 0);

          if (failed) {
            const fp = `${state.mutationEpoch}:${makeFingerprint(tool, args)}`;
            state.failedFingerprints.add(fp);
            state.consecutiveFailures += 1;
            if (state.consecutiveFailures >= 3) {
              state.gate3Armed = true;
            }
            return;
          }

          if (tool === "read" && status === "completed" && !isLedgerOrQuestion(tool, args)) {
            const fp = `${state.mutationEpoch}:${makeFingerprint(tool, args)}`;
            state.readCounts.set(fp, (state.readCounts.get(fp) ?? 0) + 1);
          }

          if (MUTATING_FILE_TOOLS.has(tool) && status === "completed") {
            state.mutationEpoch += 1;
            state.failedFingerprints.clear();
            state.readCounts.clear();
          }

          if (!READ_ONLY_TOOLS.has(tool)) {
            state.consecutiveFailures = 0;
          }
        } catch {
          // Fail open on unexpected hook payloads
        }
      });
    }

    if (ctx?.session?.hook) {
      ctx.session.hook("prompt", async (event: any) => {
        try {
          if (event?.synthetic) return;
          const key =
            (typeof event?.directory === "string" && event.directory) ||
            (typeof event?.workspace === "string" && event.workspace);
          if (key) {
            resetState(getState(key));
          } else {
            for (const state of workspaces.values()) {
              resetState(state);
            }
          }
        } catch {
          // Fail open
        }
      });

      ctx.session.hook("compaction", async (event: any) => {
        try {
          if (event?.tools && typeof event.tools === "object") {
            for (const key of Object.keys(event.tools)) {
              delete event.tools[key];
            }
          }
        } catch {
          // Fail open
        }
      });
    }

    return () => {
      for (const state of workspaces.values()) {
        state.failedFingerprints.clear();
        state.readCounts.clear();
      }
      workspaces.clear();
    };
  },
};

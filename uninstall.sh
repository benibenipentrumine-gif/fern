#!/usr/bin/env bash
set -euo pipefail

OPENCODE_DIR="${HOME}/.config/opencode"

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  GREEN=$'\033[38;2;0;196;107m'
  YELLOW=$'\033[33m'
  RESET=$'\033[0m'
else
  GREEN="" YELLOW="" RESET=""
fi

step() { printf '%s▸%s %s\n' "$GREEN" "$RESET" "$1"; }
ok()   { printf '  %s✓%s %s\n' "$GREEN" "$RESET" "$1"; }
warn() { printf '  %s!%s %s\n' "$YELLOW" "$RESET" "$1"; }

FILES=(
  "${OPENCODE_DIR}/commands/fern.md"
  "${OPENCODE_DIR}/commands/roast.md"
  "${OPENCODE_DIR}/commands/vibe.md"
  "${OPENCODE_DIR}/commands/vibe-stop.md"
  "${OPENCODE_DIR}/commands/verify.md"
  "${OPENCODE_DIR}/commands/handoff.md"
  "${OPENCODE_DIR}/agents/fern.md"
  "${OPENCODE_DIR}/agents/mcp-worker.md"
  "${OPENCODE_DIR}/agents/re-reviewer.md"
  "${OPENCODE_DIR}/agents/re-planner.md"
  "${OPENCODE_DIR}/agents/re-scout.md"
  "${OPENCODE_DIR}/agents/re-verifier.md"
  "${OPENCODE_DIR}/plugins/fern-core/index.ts"
  "${OPENCODE_DIR}/plugins/fern-guard/index.ts"
)

SKILL_DIRS=(
  "${OPENCODE_DIR}/skills/debug-loop"
  "${OPENCODE_DIR}/skills/vibecode-ui"
  "${OPENCODE_DIR}/skills/git-safety"
  "${OPENCODE_DIR}/skills/test-first"
  "${OPENCODE_DIR}/skills/mcp2cli-overflow"
)

step "Removing Fern files"
for f in "${FILES[@]}"; do
  if [ -f "$f" ]; then
    rm -f "$f"
    ok "Removed $f"
  fi
done

for d in "${SKILL_DIRS[@]}" "${OPENCODE_DIR}/plugins/fern-core" "${OPENCODE_DIR}/plugins/fern-guard"; do
  if [ -d "$d" ]; then
    rm -rf "$d"
    ok "Removed $d/"
  fi
done

if [ -d "${OPENCODE_DIR}/skills" ]; then
  rmdir "${OPENCODE_DIR}/skills" 2>/dev/null && ok "Removed empty ${OPENCODE_DIR}/skills/" || true
fi

warn "Preserved ${OPENCODE_DIR}/opencode.json(c) and your project .fern/ / ~/fern-runs/ logs"

if command -v opencode >/dev/null 2>&1; then
  step "Restarting OpenCode"
  if opencode service restart >/dev/null 2>&1; then
    ok "OpenCode service restarted"
  else
    warn "Skipped opencode service restart (service unavailable)"
  fi
fi

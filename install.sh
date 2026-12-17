#!/usr/bin/env bash
set -euo pipefail

FERN_REPO="${FERN_REPO:-benibenipentrumine-gif/fern}"
FERN_BRANCH="${FERN_BRANCH:-main}"
RAW_BASE="https://raw.githubusercontent.com/${FERN_REPO}/${FERN_BRANCH}/opencode"
OPENCODE_DIR="${HOME}/.config/opencode"

IS_TTY=0
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  IS_TTY=1
  GREEN=$'\033[38;2;0;196;107m'
  MINT=$'\033[38;2;110;231;183m'
  MUTED=$'\033[38;2;120;130;140m'
  YELLOW=$'\033[38;2;245;194;66m'
  BOLD=$'\033[1m'
  RESET=$'\033[0m'
  trap 'printf "\033[?25h"' EXIT INT TERM
else
  GREEN="" MINT="" MUTED="" YELLOW="" BOLD="" RESET=""
fi

printf '\n%s' "$GREEN"
cat <<'EOF'
                                 ▄▄▀
                              ▄▄███
                        ▄█   █████
                   ▄█   ██  ▄████▀
                   ██   ██ ▄█▀▀
                   ██▄  ████▄▄▄▄▄▄
        ▄██▄▄▄▄▄▄▄ ███ ▄████████▀
       ███▀▀████▀  █████▀
  ██   ▀██▄        ▀██▀  ▄█▄
 ▄██▄   ███       ▄█▀    ▀██▄
 ████   ▀██▄    ▄█▀       ▀██▄
  ████   ███  ▄██  ▄██████████▀
  ▀███▄   ▀ ▄██▀       ▀▀▀▀▀▀
   ████   ▄██▀ ▄█▄▄▄▄▄
    ██▀ ▄██▀  ▀▀███████████
    ▀ ▄██▀           ▀▀▀▀▀
    ▄███▀ ▄████▄▄▄▄▄
   ▄██▀  ▀▀█████████████
 ▄██▀          ▀▀▀▀▀█▀▀
▀█▀
EOF
printf '%s\n' "$RESET"
printf '  %s────────────────────────────────────────────%s\n\n' "$MUTED" "$RESET"

ok()   { printf '  %s✓%s %-14s %s%s%s\n' "$GREEN" "$RESET" "$1" "$MUTED" "$2" "$RESET"; }
warn() { printf '  %s!%s %-14s %s%s%s\n' "$YELLOW" "$RESET" "$1" "$MUTED" "$2" "$RESET"; }

spin() {
  local label="$1" detail="$2"
  shift 2
  if [ "$IS_TTY" -eq 1 ]; then
    local frames=('⠋' '⠙' '⠹' '⠸' '⠼' '⠴' '⠦' '⠧' '⠇' '⠏') i=0 pid
    printf '\033[?25l'
    "$@" &
    pid=$!
    while kill -0 "$pid" 2>/dev/null; do
      printf '\r\033[K  %s%s%s %-14s %s%s%s' "$MINT" "${frames[$((i % 10))]}" "$RESET" "$label" "$MUTED" "$detail" "$RESET"
      i=$((i + 1))
      sleep 0.08
    done
    wait "$pid"
    printf '\r\033[K\033[?25h'
  else
    "$@"
  fi
}

# 1. Environment check
if command -v opencode >/dev/null 2>&1; then
  OC_VER="$(opencode --version 2>/dev/null || true)"
  if printf '%s' "$OC_VER" | grep -qE '(^|[^0-9])1\.[0-9]'; then
    warn "OpenCode" "${OC_VER} detected (Fern V2 requires >= 2.4.3)"
  else
    ok "OpenCode" "${OC_VER:-v2}"
  fi
else
  warn "OpenCode" "not in PATH (installing files anyway)"
fi

# 2. Directories & legacy Fern v1 cleanup
mkdir -p \
  "${OPENCODE_DIR}/commands" \
  "${OPENCODE_DIR}/agents" \
  "${OPENCODE_DIR}/plugins/fern-core" \
  "${OPENCODE_DIR}/skills/debug-loop" \
  "${OPENCODE_DIR}/skills/vibecode-ui" \
  "${OPENCODE_DIR}/skills/git-safety" \
  "${OPENCODE_DIR}/skills/test-first" \
  "${OPENCODE_DIR}/skills/mcp2cli-overflow"

rm -rf \
  "${OPENCODE_DIR}/agents/re-planner.md" \
  "${OPENCODE_DIR}/agents/re-scout.md" \
  "${OPENCODE_DIR}/agents/re-verifier.md" \
  "${OPENCODE_DIR}/skills/debug-loop.md" \
  "${OPENCODE_DIR}/skills/vibecode-ui.md" \
  "${OPENCODE_DIR}/skills/git-safety.md" \
  "${OPENCODE_DIR}/skills/test-first.md" \
  "${OPENCODE_DIR}/plugins/fern-guard"

SCRIPT_DIR=""
if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi

install_group() {
  local rel
  for rel in "$@"; do
    if [ -n "$SCRIPT_DIR" ] && [ -d "${SCRIPT_DIR}/opencode" ]; then
      cp "${SCRIPT_DIR}/opencode/${rel}" "${OPENCODE_DIR}/${rel}"
    else
      curl -fsSL "${RAW_BASE}/${rel}" -o "${OPENCODE_DIR}/${rel}"
    fi
  done
}

spin "Commands" "installing /fern, /vibe, /vibe-stop, /verify, /handoff, /roast..." \
  install_group "commands/fern.md" "commands/roast.md" "commands/vibe.md" "commands/vibe-stop.md" "commands/verify.md" "commands/handoff.md"
ok "Commands" "/fern, /vibe, /vibe-stop, /verify, /handoff, /roast"

spin "Agents" "installing fern, mcp-worker, re-reviewer..." \
  install_group "agents/fern.md" "agents/mcp-worker.md" "agents/re-reviewer.md"
ok "Agents" "fern (primary), mcp-worker, re-reviewer"

spin "Skills" "installing 5 lazy-loaded SKILL.md playbooks..." \
  install_group \
    "skills/debug-loop/SKILL.md" \
    "skills/vibecode-ui/SKILL.md" \
    "skills/git-safety/SKILL.md" \
    "skills/test-first/SKILL.md" \
    "skills/mcp2cli-overflow/SKILL.md"
ok "Skills" "debug-loop, vibecode-ui, git-safety, test-first, mcp2cli-overflow"

spin "Plugin" "installing fern-core (native V2)..." \
  install_group "plugins/fern-core/index.ts"
ok "Plugin" "fern-core (roster sync, compaction, rate-limit, vibe loop)"

# Optional Lane 1 RTK integration
if command -v rtk >/dev/null 2>&1; then
  if [ "${FERN_INIT_RTK:-0}" = "1" ]; then
    spin "RTK" "running rtk init -g --opencode..." rtk init -g --opencode >/dev/null 2>&1 || true
    ok "RTK" "initialized for OpenCode (Lane 1)"
  else
    ok "RTK" "detected (run 'rtk init -g --opencode' to enable Lane 1 compression)"
  fi
fi

# Restart OpenCode & verify fern-core
if command -v opencode >/dev/null 2>&1; then
  restart_and_verify() {
    opencode service restart >/dev/null 2>&1 || return 0
    for _ in 1 2 3 4 5 6 7 8; do
      if opencode plugin list 2>/dev/null | grep -q "fern-core"; then
        return 0
      fi
      sleep 1
    done
  }
  spin "Runtime" "restarting OpenCode & verifying fern-core..." restart_and_verify
  if opencode plugin list 2>/dev/null | grep -q "fern-core"; then
    ok "Runtime" "fern-core active"
  else
    warn "Runtime" "restart OpenCode session to activate fern-core"
  fi
fi

printf '\n  %s╭──────────────────────────────────────────────────╮%s\n' "$GREEN" "$RESET"
printf '  %s│%s  %sReady.%s Type %s/fern%s, %s/vibe%s, or %s/roast%s in OpenCode  %s│%s\n' "$GREEN" "$RESET" "$BOLD" "$RESET" "$MINT$BOLD" "$RESET" "$MINT$BOLD" "$RESET" "$MINT$BOLD" "$RESET" "$GREEN" "$RESET"
printf '  %s╰──────────────────────────────────────────────────╯%s\n\n' "$GREEN" "$RESET"

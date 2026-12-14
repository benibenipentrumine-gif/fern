#!/usr/bin/env bash
set -euo pipefail

FERN_REPO="${FERN_REPO:-benibenipentrumine-gif/fern}"
FERN_BRANCH="${FERN_BRANCH:-main}"
RAW_BASE="https://raw.githubusercontent.com/${FERN_REPO}/${FERN_BRANCH}/opencode"
OPENCODE_DIR="${HOME}/.config/opencode"
RUNS_DIR="${HOME}/fern-runs"

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  GREEN=$'\033[38;2;0;196;107m'
  YELLOW=$'\033[33m'
  BOLD=$'\033[1m'
  RESET=$'\033[0m'
else
  GREEN="" YELLOW="" BOLD="" RESET=""
fi

printf '%s' "$GREEN"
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

step() { printf '%s▸%s %s\n' "$GREEN" "$RESET" "$1"; }
ok()   { printf '  %s✓%s %s\n' "$GREEN" "$RESET" "$1"; }
warn() { printf '  %s!%s %s\n' "$YELLOW" "$RESET" "$1"; }

step "Checking OpenCode"
if command -v opencode >/dev/null 2>&1; then
  OC_VER="$(opencode --version 2>/dev/null || true)"
  if printf '%s' "$OC_VER" | grep -qE '(^|[^0-9])1\.[0-9]'; then
    warn "Detected OpenCode 1.x (${OC_VER}). Fern requires OpenCode V2."
  else
    ok "Found ${OC_VER:-opencode}"
  fi
else
  warn "opencode not found in PATH — installing files anyway."
fi

step "Creating directories"
mkdir -p "${OPENCODE_DIR}/commands" "${OPENCODE_DIR}/agents" "${OPENCODE_DIR}/skills" "${OPENCODE_DIR}/plugins/fern-guard" "${RUNS_DIR}"
ok "${OPENCODE_DIR}/{commands,agents,skills,plugins/fern-guard}"
ok "${RUNS_DIR}"

SCRIPT_DIR=""
if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi

FILES=(
  "commands/fern.md"
  "commands/roast.md"
  "agents/re-planner.md"
  "agents/re-scout.md"
  "agents/re-verifier.md"
  "agents/re-reviewer.md"
  "skills/debug-loop.md"
  "skills/vibecode-ui.md"
  "skills/git-safety.md"
  "skills/test-first.md"
  "plugins/fern-guard/index.ts"
)

if [ -n "$SCRIPT_DIR" ] && [ -d "${SCRIPT_DIR}/opencode" ]; then
  step "Installing Fern files (local)"
  for rel in "${FILES[@]}"; do
    cp "${SCRIPT_DIR}/opencode/${rel}" "${OPENCODE_DIR}/${rel}"
    ok "${OPENCODE_DIR}/${rel}"
  done
else
  step "Downloading Fern files (${FERN_REPO}@${FERN_BRANCH})"
  for rel in "${FILES[@]}"; do
    curl -fsSL "${RAW_BASE}/${rel}" -o "${OPENCODE_DIR}/${rel}"
    ok "${OPENCODE_DIR}/${rel}"
  done
fi

if command -v opencode >/dev/null 2>&1; then
  step "Restarting OpenCode and verifying plugin"
  if opencode service restart >/dev/null 2>&1; then
    ok "OpenCode service restarted"
  else
    warn "Skipped opencode service restart (service unavailable)"
  fi
  FOUND_PLUGIN=0
  for _ in 1 2 3 4 5 6 7 8; do
    if opencode plugin list 2>/dev/null | grep -q "fern-guard"; then
      FOUND_PLUGIN=1
      break
    fi
    sleep 1
  done
  if [ "$FOUND_PLUGIN" -eq 1 ]; then
    ok "fern-guard active in opencode plugin list"
  else
    warn "fern-guard not shown in opencode plugin list yet (restart OpenCode session)"
  fi
fi

printf '\n%s╭────────────────────────────────────────────╮%s\n' "$GREEN" "$RESET"
printf '%s│%s  Run %s/fern <your goal>%s or %s/roast <idea>%s    %s│%s\n' "$GREEN" "$RESET" "$BOLD" "$RESET" "$BOLD" "$RESET" "$GREEN" "$RESET"
printf '%s╰────────────────────────────────────────────╯%s\n' "$GREEN" "$RESET"

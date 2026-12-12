#!/usr/bin/env bash
# RTK (Rust Token Killer) kurulumu: https://github.com/rtk-ai/rtk
# Sadece Claude Code bulut oturumlarında çalışır; yerel bilgisayara bir şey kurmaz.
set -u
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0

RTK_SURUM="v1.3.0"
RTK_BIN="$HOME/.local/bin/rtk"

if [ ! -x "$RTK_BIN" ]; then
  tmp="$(mktemp -d)"
  if curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh -o "$tmp/install.sh"; then
    RTK_VERSION="$RTK_SURUM" sh "$tmp/install.sh" >/dev/null 2>&1 || echo "RTK kurulamadı (devam ediliyor)" >&2
  fi
  rm -rf "$tmp"
fi

if [ -x "$RTK_BIN" ] && [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  echo "export PATH=\"$HOME/.local/bin:\$PATH\"" >> "$CLAUDE_ENV_FILE"
fi
exit 0

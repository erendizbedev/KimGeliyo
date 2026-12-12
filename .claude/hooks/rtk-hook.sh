#!/usr/bin/env bash
# Bash komutlarını RTK'ya yönlendirir (ör. git status -> rtk git status).
# RTK kurulu değilse hiçbir şey yapmaz, komut olduğu gibi çalışır.
RTK_BIN="$(command -v rtk 2>/dev/null || echo "$HOME/.local/bin/rtk")"
[ -x "$RTK_BIN" ] || exit 0
exec "$RTK_BIN" hook claude

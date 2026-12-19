#!/bin/sh
# Run a Factory telemetry script with a Node runtime that supports node:sqlite.
# Usage: sh scripts/factory/run-node.sh <script relative to the repository root> [arguments]
#
# Resolution order: $FACTORY_NODE, the .nvmrc version under ~/.nvm, then node on PATH.
# A candidate is accepted only if it is Node 24 or later and loads node:sqlite.
# The accepted path is cached, keyed by the .nvmrc version, $FACTORY_NODE and the binary
# mtime, so the common path starts no extra Node process. Capture must never block the
# agent: when no runtime qualifies, the failure is counted privately and the hook exits 0.
umask 077
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd -P) || exit 0
state=${FACTORY_TELEMETRY_ROOT:-$HOME/.software-factory/telemetry}
cache="$state/node-resolution"
errors="$state/capture-errors.log"
script=$1
[ -n "$script" ] && shift

# GNU stat first: on GNU, -f means file-system status, so the BSD form must come second.
mtime() {
  stat -c %Y "$1" 2>/dev/null || stat -f %m "$1" 2>/dev/null
}

# The cache and the failure log are used only inside a private state folder owned by this user.
private_state() {
  [ -d "$state" ] && [ -O "$state" ] && [ -n "$(find "$state" -maxdepth 0 -perm 700 2>/dev/null)" ]
}

count_failure() {
  if mkdir -p "$state" 2>/dev/null && private_state && { [ ! -e "$errors" ] || { [ -f "$errors" ] && [ ! -L "$errors" ] && [ -O "$errors" ]; }; }; then
    printf '%s %s launcher\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$1" >> "$errors"
  fi
  exit 0
}

[ -n "$script" ] && [ -f "$root/$script" ] || count_failure script-missing

wanted=$(sed -e 's/^v//' -e 's/[[:space:]]//g' "$root/.nvmrc" 2>/dev/null)
key="$wanted|${FACTORY_NODE:-}"

if private_state && [ -r "$cache" ] && [ -O "$cache" ]; then
  IFS='	' read -r cached_key cached_node cached_mtime < "$cache"
  if [ "$cached_key" = "$key" ] && [ -x "$cached_node" ] && [ "$(mtime "$cached_node")" = "$cached_mtime" ]; then
    exec "$cached_node" "$root/$script" "$@"
  fi
fi

probe() {
  [ -n "$1" ] && [ -x "$1" ] && "$1" -e '
    if (Number(process.versions.node.split(".")[0]) < 24) process.exit(1);
    require("node:sqlite");' >/dev/null 2>&1
}

node_bin=
for candidate in "${FACTORY_NODE:-}" "${wanted:+$HOME/.nvm/versions/node/v$wanted/bin/node}" "$(command -v node 2>/dev/null)"; do
  if probe "$candidate"; then node_bin=$candidate; break; fi
done
[ -n "$node_bin" ] || count_failure node-unavailable

if mkdir -p "$state" 2>/dev/null && private_state && staged=$(mktemp "$state/node-resolution.XXXXXX" 2>/dev/null); then
  printf '%s\t%s\t%s\n' "$key" "$node_bin" "$(mtime "$node_bin")" > "$staged" && mv -f "$staged" "$cache" || rm -f "$staged"
fi
exec "$node_bin" "$root/$script" "$@"

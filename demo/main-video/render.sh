#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CACHED_HF="/home/andrew/.npm/_npx/a92f3e21dff93426/node_modules/.bin/hyperframes"

run_hf() {
  if [[ -n "${HF_BIN:-}" ]]; then
    "$HF_BIN" "$@"
  elif [[ -x "$CACHED_HF" ]]; then
    "$CACHED_HF" "$@"
  elif command -v hyperframes >/dev/null 2>&1; then
    hyperframes "$@"
  else
    npx --yes hyperframes "$@"
  fi
}

cd "$DIR"
node build-composition.mjs
run_hf check --json
OUT_PATH="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("trailer.config.json","utf8")).outputPath || "../demo.mp4")')"
run_hf render --output "$OUT_PATH"
echo "[main-video] Rendered $OUT_PATH"

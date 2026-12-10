#!/usr/bin/env bash
# Starts, stops or reports the approved local model runtime for the P2-04
# pilot (D-32): llama.cpp v1.1.1 (build b12977) serving IBM Granite 4.2 3B
# Q4_K_M on 127.0.0.1:9931. Weights and binaries stay in the ignored .local/
# directory. Every start verifies their SHA-256 values first and runs the
# server with an empty environment, so no inherited LLAMA_* or proxy variable
# can enable tools, agents, downloads or another address.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
pilot="$root/.local/pilot"
runtime="$pilot/runtime/llama-b12977"
model="$pilot/models/granite-4.2-3b-GGUF-c40945d/granite-4.2-3b-Q4_K_M.gguf"
logs="$pilot/logs"
pidfile="$logs/llama-server.pid"
# D-49: when this file exists, the runtime requires its key as a bearer token
# on every inference route, so it can sit behind an HTTPS tunnel. The app
# sends the same key from SIGNAL_MODEL_KEY. Create it with:
#   openssl rand -hex 32 > .local/pilot/api-key && chmod 600 .local/pilot/api-key
keyfile="$pilot/api-key"

pinned=(
  "4f93ed7028b726f0df2db407d81621d939c7afff92625abd48ae1bba8f74bed6  $runtime/llama-server"
  "2baaaa5db7146c47729341cc7bc1b674e84e68bcd733843cf5806567b0ae0477  $runtime/libllama-server-impl.dylib"
  "d825ca30edf07dd050feb6cce36e74d49c4d3d5fa2cd62a305fc42653debe80f  $runtime/libllama-common.1.1.1.dylib"
  "30bf9856068f13ffcc7ecb80a6f1c0165a5ac27568ff3570b5422cc9a838c3a1  $runtime/libllama.1.1.1.dylib"
  "85a2933244b74b08f2ff0eaf02586a591373f1e159254dbcbb25c283703545f2  $runtime/libmtmd.1.1.1.dylib"
  "1262f63cdbf6f1765d04bbf4845b89c195fac65680a6ff52155b7f162560c92c  $runtime/libggml-base.1.2.0.dylib"
  "4b9151acb5060111cb53a78b0e05ae12f713fb2aeb8f7932072ba4818d1e26bc  $runtime/libggml-blas.1.2.0.dylib"
  "547cabafb36b9f1b006cf7d706c9f41504243ae9394e55f97827e20b0c5bc70f  $runtime/libggml-cpu.1.2.0.dylib"
  "93d0ebb096bae83aa1b89ed18db2795b31034919d42c0ed1855a6ab889f948c8  $runtime/libggml-metal.1.2.0.dylib"
  "359f9de597e7864ea0cda2a77fe604c7c4ed60ae70aac6612e530c8182f71a36  $runtime/libggml-rpc.1.2.0.dylib"
  "584c41dd68ce78b360f4e979217b1510b4b95624de2374fbec8e8db97d46980d  $runtime/libggml.1.2.0.dylib"
  "e0406663965846ae22a403456eb826ccce5f450840491f71952f18a7cb78e7d5  $model"
)

running() {
  [[ -f "$pidfile" ]] && kill -0 "$(cat "$pidfile")" 2>/dev/null
}

case "${1:-}" in
  start)
    if running; then
      echo "The local model runtime is already running (pid $(cat "$pidfile"))." >&2
      exit 1
    fi
    if lsof -nP -iTCP:9931 -sTCP:LISTEN >/dev/null 2>&1; then
      echo "Port 9931 is already in use by another process." >&2
      exit 1
    fi
    printf '%s\n' "${pinned[@]}" | shasum -a 256 --check --quiet
    auth=()
    if [[ -f "$keyfile" ]]; then
      auth=(--api-key-file "$keyfile")
      echo "Requiring the bearer key in $keyfile."
    fi
    mkdir -p "$logs"
    log="$logs/llama-server-$(date -u +%Y%m%dT%H%M%SZ).log"
    started=$(date +%s)
    env -i PATH=/usr/bin:/bin HOME="$HOME" TMPDIR="${TMPDIR:-/tmp}" \
      "$runtime/llama-server" \
      --model "$model" \
      --alias granite-4.2-3b-q4-k-m \
      --host 127.0.0.1 \
      --port 9931 \
      --ctx-size 4096 \
      --parallel 1 \
      --n-gpu-layers all \
      --reasoning off \
      --reasoning-budget 0 \
      --no-reasoning-preserve \
      --temp 0 \
      --n-predict 350 \
      --no-ui \
      --no-slots \
      --no-agent \
      --cors-origins localhost \
      --offline \
      ${auth[@]+"${auth[@]}"} \
      >"$log" 2>&1 &
    echo $! >"$pidfile"
    for _ in $(seq 1 240); do
      if curl -fsS --max-time 1 http://127.0.0.1:9931/health >/dev/null 2>&1; then
        echo "Ready after $(($(date +%s) - started)) s (pid $(cat "$pidfile"), log $log)."
        exit 0
      fi
      running || { echo "The runtime exited during startup. See $log." >&2; exit 1; }
      sleep 0.25
    done
    echo "The runtime did not become ready within 60 s. See $log." >&2
    exit 1
    ;;
  stop)
    if running; then
      kill "$(cat "$pidfile")"
      for _ in $(seq 1 40); do
        running || break
        sleep 0.25
      done
    fi
    rm -f "$pidfile"
    echo "Stopped."
    ;;
  status)
    if running; then
      echo "Running (pid $(cat "$pidfile"))."
      lsof -nP -a -p "$(cat "$pidfile")" -i || true
    else
      echo "Not running."
    fi
    ;;
  *)
    echo "Usage: $0 start|stop|status" >&2
    exit 2
    ;;
esac

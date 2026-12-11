#!/usr/bin/env bash
# Downloads the approved local model runtime and weights (D-32) into the
# ignored .local/pilot/ directory, so a fresh clone can run
# `npm run pilot:runtime start`. It follows README Path B: llama.cpp b12977
# for macOS arm64 and IBM Granite 4.2 3B Q4_K_M at a pinned revision. Every
# download stops if its SHA-256 does not match. Files already present with the
# right checksum are kept, so the script is safe to run again. No installation
# script from a download runs.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
P="$root/.local/pilot"

tag=b12977
archive_name="llama-$tag-bin-macos-arm64.tar.gz"
archive="$P/downloads/llama-$tag/$archive_name"
archive_sha=3eca6041c3a4e1a42c56136c34b88c55f5dc52028b8947f3e688548de1d7b1c9
extract="$P/downloads/llama-$tag/extract"
runtime="$P/runtime/llama-$tag"

revision=c40945d71cd90f249a56985e8155551a9188dc30
model_dir="$P/models/granite-4.2-3b-GGUF-c40945d"
model="$model_dir/granite-4.2-3b-Q4_K_M.gguf"
model_sha=e0406663965846ae22a403456eb826ccce5f450840491f71952f18a7cb78e7d5

runtime_files=(
  llama-server LICENSE libllama-server-impl.dylib
  libllama-common.1.1.1.dylib libllama-common.1.dylib libllama-common.dylib
  libllama.1.1.1.dylib libllama.1.dylib libllama.dylib
  libmtmd.1.1.1.dylib libmtmd.1.dylib libmtmd.dylib
  libggml.1.2.0.dylib libggml.1.dylib libggml.dylib
  libggml-base.1.2.0.dylib libggml-base.1.dylib libggml-base.dylib
  libggml-metal.1.2.0.dylib libggml-metal.1.dylib libggml-metal.dylib
  libggml-cpu.1.2.0.dylib libggml-cpu.1.dylib libggml-cpu.dylib
  libggml-blas.1.2.0.dylib libggml-blas.1.dylib libggml-blas.dylib
  libggml-rpc.1.2.0.dylib libggml-rpc.1.dylib libggml-rpc.dylib
)

die() {
  echo "pilot:install: $*" >&2
  exit 1
}

matches() {
  [[ -f "$2" ]] && echo "$1  $2" | shasum -a 256 --check --status
}

[[ "$(uname -s)" == Darwin && "$(uname -m)" == arm64 ]] ||
  die "only Apple silicon macOS is supported, because the runtime is pinned to the macOS arm64 build."
command -v curl >/dev/null || die "curl is required."
command -v shasum >/dev/null || die "shasum is required."

mkdir -p "$extract" "$runtime" "$model_dir"

# Runtime
if matches "$archive_sha" "$archive"; then
  echo "Runtime archive already downloaded and verified."
else
  echo "Downloading llama.cpp $tag (about 17 MB)..."
  curl -sS --fail -L -o "$archive.part" \
    "https://github.com/ggml-org/llama.cpp/releases/download/$tag/$archive_name"
  mv "$archive.part" "$archive"
  matches "$archive_sha" "$archive" || {
    rm -f "$archive"
    die "the runtime archive checksum does not match; the download was deleted."
  }
  echo "Runtime archive checksum verified."
fi

if command -v gh >/dev/null; then
  gh attestation verify "$archive" --repo ggml-org/llama.cpp ||
    die "GitHub build-provenance verification failed for the runtime archive."
else
  echo "GitHub CLI not found; skipping the optional build-provenance check (the SHA-256 check passed)."
fi

tar -xzf "$archive" -C "$extract"
(cd "$extract/llama-$tag" && cp -a "${runtime_files[@]}" "$runtime/")
echo "Runtime installed in .local/pilot/runtime/llama-$tag."

# Weights
if matches "$model_sha" "$model"; then
  echo "Model weights already downloaded and verified."
else
  echo "Downloading Granite 4.2 3B Q4_K_M (about 2.2 GB)..."
  curl --fail -L -C - -o "$model.part" \
    "https://huggingface.co/ibm-granite/granite-4.2-3b-GGUF/resolve/$revision/granite-4.2-3b-Q4_K_M.gguf"
  mv "$model.part" "$model"
  matches "$model_sha" "$model" || {
    rm -f "$model"
    die "the model checksum does not match; the download was deleted."
  }
  echo "Model checksum verified."
fi

echo
echo "Done. Start the runtime with: npm run pilot:runtime start"

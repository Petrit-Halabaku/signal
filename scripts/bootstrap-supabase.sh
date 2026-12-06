#!/usr/bin/env bash
set -euo pipefail
umask 077

version=3.5.0
export SUPABASE_TELEMETRY_DISABLED=1 SUPABASE_NO_UPDATE_NOTIFIER=1
cd "$(dirname "$0")/.."
if [[ -n "${SIGNAL_SUPABASE_BIN:-}" ]]; then
  [[ "$("$SIGNAL_SUPABASE_BIN" --version)" == "$version" ]]
  printf 'Verified Supabase CLI %s from SIGNAL_SUPABASE_BIN.\n' "$version"
  exit 0
fi

case "$(uname -s):$(uname -m)" in
  Darwin:arm64)
    platform=darwin_arm64
    sha256=cb2a3640d496c20ad376b4a7bae709c228ef22d95bd6860c9c250f0dd35ba282
    ;;
  Linux:x86_64)
    platform=linux_amd64
    sha256=bde26c74b368a8f564e931fd2094c1549405ed62e047e42238eb8e38a9fa869c
    ;;
  *)
    printf 'This native stack bootstrap supports Apple silicon and Linux x64.\n' >&2
    exit 1
    ;;
esac

if [[ $# -gt 1 ]]; then exit 2; fi
mkdir -p .local/bin
scratch=$(mktemp -d .local/bin/bootstrap.XXXXXXXX)
trap 'rm -rf "$scratch"' EXIT
asset="supabase_${version}_${platform}.tar.gz"
if [[ $# -eq 1 ]]; then
  cp -- "$1" "$scratch/$asset"
else
  curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' \
    --output "$scratch/$asset" "https://github.com/supabase/cli/releases/download/v$version/$asset"
fi
printf '%s  %s\n' "$sha256" "$scratch/$asset" | shasum -a 256 --check --status
tar -xzf "$scratch/$asset" -C "$scratch" supabase
[[ "$("$scratch/supabase" --version)" == "$version" ]]
mv "$scratch/supabase" .local/bin/supabase
printf 'Verified Supabase CLI %s and its release checksum. Installed .local/bin/supabase.\n' "$version"

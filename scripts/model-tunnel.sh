#!/usr/bin/env bash
# D-49: checks that production can draft through the named Cloudflare tunnel,
# a cloudflared service on this Mac that sends granite.petrithalabaku.com to
# the local Granite runtime on 127.0.0.1:9931. It starts Granite if needed,
# makes sure Granite refuses requests without the key, checks the tunnel from
# outside and keeps the Mac awake. The address never changes, so Vercel needs
# it only once. The key is never read or printed.
#
#   npm run tunnel:deploy                 check everything, start what is missing
#   npm run tunnel:deploy -- --redeploy   also set SIGNAL_MODEL_URL in Vercel
#                                         Production and redeploy production
#   SIGNAL_TUNNEL_URL=https://… npm run tunnel:deploy   use another address
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
keyfile="$root/.local/pilot/api-key"
vercel_log="$root/.local/tunnel/vercel.log"
runtime="http://127.0.0.1:9931"
production="signal-rouge-one.vercel.app"
url="${SIGNAL_TUNNEL_URL:-https://granite.petrithalabaku.com}"
url="${url%/}"

redeploy=0
for arg in "$@"; do
  case "$arg" in
    --redeploy) redeploy=1 ;;
    *)
      echo "Usage: npm run tunnel:deploy [-- --redeploy]" >&2
      exit 2
      ;;
  esac
done

die() {
  echo "Stopped: $*" >&2
  exit 1
}

# HTTP status of a request, or 000 when there is no answer.
status() {
  curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$@" || true
}

anonymous_post() {
  status -X POST -H 'Content-Type: application/json' -d '{}' "$@"
}

# The app accepts only a bare https origin as SIGNAL_MODEL_URL.
origin_pattern='^https://[a-z0-9.-]+$'
[[ "$url" =~ $origin_pattern ]] || die "SIGNAL_TUNNEL_URL must be a bare https:// address, like https://granite.example.com."
cd "$root"

# 1. Granite must be up and must refuse requests without the key before it is
#    reachable from the internet.
[[ -f "$keyfile" ]] || die "there is no key at .local/pilot/api-key. Create it first (docs/DEPLOYMENT.md, Drafting on Vercel, step 1)."
if [[ "$(status "$runtime/health")" != 200 ]]; then
  echo "Granite is not answering on 127.0.0.1:9931; starting it."
  npm run --silent pilot:runtime -- start
fi
[[ "$(status "$runtime/health")" == 200 ]] || die "Granite is not answering on 127.0.0.1:9931."
[[ "$(anonymous_post "$runtime/v1/chat/completions")" == 401 ]] ||
  die "Granite answers without the key. Run npm run pilot:runtime -- stop, then -- start, so it requires the key."
echo "✓ Granite is up on 127.0.0.1:9931 and requires the key."

# 2. The tunnel, from outside. After a reboot the cloudflared service can take
#    a few seconds to reconnect, so this retries for up to a minute.
health="000"
anonymous="000"
deadline=$((SECONDS + 60))
while ((SECONDS < deadline)); do
  health="$(status "$url/health")"
  anonymous="$(anonymous_post "$url/v1/chat/completions")"
  [[ "$health" == 200 && "$anonymous" == 401 ]] && break
  sleep 3
done
if [[ "$health" != 200 || "$anonymous" != 401 ]]; then
  die "the tunnel did not pass its check (/health $health, POST without the key $anonymous). Check that the cloudflared service runs on this Mac (pgrep -fl 'cloudflared tunnel run') and that the tunnel is Healthy in the Cloudflare dashboard (Zero Trust → Networks → Tunnels). A 403 means the public hostname lacks the HTTP Host Header 127.0.0.1:9931."
fi
echo "✓ $url: /health $health, POST without the key $anonymous."

# 3. Keep the Mac awake.
if pgrep -f 'caffeinate -dims' >/dev/null; then
  echo "✓ caffeinate is already running."
else
  nohup caffeinate -dims >/dev/null 2>&1 &
  echo "✓ Started caffeinate (pid $!)."
fi

# 4. Only with --redeploy: Vercel Production, then a redeploy, because
#    variables apply only to new deployments. A Vercel build sometimes fails
#    while npm downloads a package binary, so the redeploy is tried twice.
if ((redeploy)); then
  mkdir -p "$(dirname "$vercel_log")"
  : >"$vercel_log"
  if vercel env update SIGNAL_MODEL_URL --environment production --value "$url" --yes </dev/null >>"$vercel_log" 2>&1 ||
    vercel env add SIGNAL_MODEL_URL --environment production --value "$url" --yes </dev/null >>"$vercel_log" 2>&1; then
    echo "✓ Vercel Production: SIGNAL_MODEL_URL=$url"
  else
    die "Vercel did not take SIGNAL_MODEL_URL (see .local/tunnel/vercel.log). Production is unchanged."
  fi
  deployment=""
  for attempt in 1 2; do
    echo "Redeploying $production (about a minute, attempt $attempt)…"
    if deployment="$(vercel redeploy "$production" --environment production </dev/null 2>>"$vercel_log")"; then
      break
    fi
    deployment=""
  done
  [[ -n "$deployment" ]] ||
    die "the redeploy failed twice (see .local/tunnel/vercel.log). Vercel holds the address, but the running deployment does not use it yet. Try again with: vercel redeploy $production"
  echo "✓ Redeployed: $deployment"
  echo "✓ https://$production/api/health $(status "https://$production/api/health")"
fi

echo
echo "Production drafts through $url while this Mac, Granite and the tunnel service run."

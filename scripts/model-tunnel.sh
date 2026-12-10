#!/usr/bin/env bash
# D-49: puts the local Granite runtime behind a new Cloudflare quick tunnel and
# points the app at it. It starts the runtime if needed, starts a new tunnel,
# checks it from outside, saves its address as SIGNAL_MODEL_URL in .env.local,
# sets the same address in Vercel Production and redeploys production. The old
# tunnel keeps running until the redeploy succeeds, so a failure part-way
# leaves production on the address it had. The key is never read or printed.
#
#   npm run tunnel:deploy                 everything above
#   npm run tunnel:deploy -- --local-too  also set it in .local/hosted.env
#   npm run tunnel:deploy -- --check      start a second, temporary tunnel,
#                                         check it, stop it; change nothing
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
keyfile="$root/.local/pilot/api-key"
dir="$root/.local/tunnel"
pidfile="$dir/cloudflared.pid"
logfile="$dir/cloudflared.log"
urlfile="$dir/url"
vercel_log="$dir/vercel.log"
runtime="http://127.0.0.1:9931"
production="signal-rouge-one.vercel.app"

local_too=0
check_only=0
for arg in "$@"; do
  case "$arg" in
    --local-too) local_too=1 ;;
    --check) check_only=1 ;;
    *)
      echo "Usage: npm run tunnel:deploy [-- --local-too | --check]" >&2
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

is_cloudflared() {
  [[ -n "${1:-}" ]] && [[ "$(ps -p "$1" -o comm= 2>/dev/null || true)" == *cloudflared ]]
}

# Replaces the NAME= line of a file, or adds one, keeping the file's
# permissions: the new text goes through a temporary file and `cat`.
set_line() {
  local file="$1" name="$2" value="$3" tmp
  [[ -f "$file" ]] || : >"$file"
  tmp="$(mktemp "$file.XXXXXX")"
  awk -v k="$name" -v v="$value" '
    index($0, k "=") == 1 { if (!done) print k "=" v; done = 1; next }
    { print }
    END { if (!done) print k "=" v }
  ' "$file" >"$tmp"
  cat "$tmp" >"$file"
  rm -f "$tmp"
}

# Starts a tunnel logging to $1 and sets tunnel_pid and tunnel_url. Cloudflare
# rate-limits new quick tunnels (cloudflared then exits with "status 429"), so
# it tries up to four times, waiting longer each time.
start_tunnel() {
  local attempt i
  tunnel_url=""
  for attempt in 1 2 3 4; do
    nohup cloudflared tunnel --no-autoupdate \
      --http-host-header 127.0.0.1:9931 --url "$runtime" >"$1" 2>&1 &
    tunnel_pid=$!
    for i in $(seq 1 30); do
      tunnel_url="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$1" | head -1 || true)"
      [[ -n "$tunnel_url" ]] && return 0
      kill -0 "$tunnel_pid" 2>/dev/null || break
      sleep 1
    done
    kill "$tunnel_pid" 2>/dev/null || true
    grep -q 'status 429' "$1" || return 1
    ((attempt < 4)) || return 1
    echo "Cloudflare is rate-limiting new quick tunnels (429); trying again in $((attempt * 20)) s." >&2
    sleep $((attempt * 20))
  done
  return 1
}

# Checks $1 from outside: /health must answer 200 and a POST without the key
# 401. A new address can take a minute or two to appear in DNS, so it retries
# for two minutes. It asks public DNS (1.1.1.1) first and pins curl to that
# answer, because asking this Mac's resolver too early makes it cache "not
# found" for minutes. Sets checked_health and checked_anonymous.
verify() {
  local url="$1" host="${1#https://}" ip deadline=$((SECONDS + 120))
  checked_health="no DNS yet"
  checked_anonymous="no DNS yet"
  while ((SECONDS < deadline)); do
    ip="$(dig +short "$host" A @1.1.1.1 2>/dev/null | grep -E '^[0-9.]+$' | head -1 || true)"
    if [[ -n "$ip" ]]; then
      checked_health="$(status --resolve "$host:443:$ip" "$url/health")"
      checked_anonymous="$(anonymous_post --resolve "$host:443:$ip" "$url/v1/chat/completions")"
      [[ "$checked_health" == 200 && "$checked_anonymous" == 401 ]] && return 0
    fi
    sleep 3
  done
  return 1
}

mkdir -p "$dir"
cd "$root"
command -v cloudflared >/dev/null || die "cloudflared is not installed (brew install cloudflared)."

# 1. The runtime must be up and must refuse requests without the key before
#    it goes on the internet.
[[ -f "$keyfile" ]] || die "there is no key at .local/pilot/api-key. Create it first (docs/DEPLOYMENT.md, Drafting on Vercel, step 1)."
if [[ "$(status "$runtime/health")" != 200 ]]; then
  echo "Granite is not answering on 127.0.0.1:9931; starting it."
  npm run --silent pilot:runtime -- start
fi
[[ "$(status "$runtime/health")" == 200 ]] || die "Granite is not answering on 127.0.0.1:9931."
[[ "$(anonymous_post "$runtime/v1/chat/completions")" == 401 ]] ||
  die "Granite answers without the key. Run npm run pilot:runtime -- stop, then -- start, so it requires the key."
echo "✓ Granite is up on 127.0.0.1:9931 and requires the key."

if ((check_only)); then
  start_tunnel "$dir/check.log" || {
    kill "$tunnel_pid" 2>/dev/null || true
    die "the temporary tunnel printed no address (see .local/tunnel/check.log; 429 means Cloudflare is rate-limiting new tunnels, try again in a few minutes)."
  }
  echo "Temporary tunnel: $tunnel_url (checking; this can take two minutes)"
  if verify "$tunnel_url"; then result=0; else result=1; fi
  kill "$tunnel_pid" 2>/dev/null || true
  echo "  /health $checked_health, POST without the key $checked_anonymous"
  ((result == 0)) || die "the temporary tunnel failed its check. Nothing was changed."
  echo "✓ Check passed. The temporary tunnel is stopped; nothing else was changed."
  exit 0
fi

# 2. The tunnel this script started last time, if it is still running.
old_pid="$(cat "$pidfile" 2>/dev/null || true)"
is_cloudflared "$old_pid" || old_pid=""

# 3. A new tunnel, next to the old one.
[[ -f "$logfile" ]] && mv "$logfile" "$dir/cloudflared.previous.log"
start_tunnel "$logfile" || {
  kill "$tunnel_pid" 2>/dev/null || true
  die "cloudflared printed no address (see .local/tunnel/cloudflared.log; 429 means Cloudflare is rate-limiting new tunnels, try again in a few minutes). Nothing was changed."
}
new_pid="$tunnel_pid"
url="$tunnel_url"
echo "New tunnel: $url (pid $new_pid; checking, this can take two minutes)"

# 4. Check it before changing anything else.
if ! verify "$url"; then
  kill "$new_pid" 2>/dev/null || true
  die "the new tunnel failed its check (/health $checked_health, POST without the key $checked_anonymous). It is stopped. .env.local, Vercel and the old tunnel are unchanged."
fi
echo "✓ Through the tunnel: /health $checked_health, POST without the key $checked_anonymous."
echo "$new_pid" >"$pidfile"
echo "$url" >"$urlfile"

# 5. Local files.
set_line "$root/.env.local" SIGNAL_MODEL_URL "$url"
echo "✓ .env.local: SIGNAL_MODEL_URL=$url"
if ((local_too)); then
  set_line "$root/.local/hosted.env" SIGNAL_MODEL_URL "$url"
  echo "✓ .local/hosted.env: SIGNAL_MODEL_URL=$url"
fi
echo "  Note: with SIGNAL_MODEL_URL set, the local app reaches Granite through the tunnel (about 2 s slower per request) instead of 127.0.0.1. Restart the local app to pick it up."

# 6. Vercel Production, then a redeploy, because variables apply only to new
#    deployments.
: >"$vercel_log"
if vercel env update SIGNAL_MODEL_URL --environment production --value "$url" --yes </dev/null >>"$vercel_log" 2>&1 ||
  vercel env add SIGNAL_MODEL_URL --environment production --value "$url" --yes </dev/null >>"$vercel_log" 2>&1; then
  echo "✓ Vercel Production: SIGNAL_MODEL_URL=$url"
else
  die "Vercel did not take SIGNAL_MODEL_URL (see .local/tunnel/vercel.log). Production still uses the old address, and both tunnels are running."
fi
echo "Redeploying $production (about a minute)…"
if deployment="$(vercel redeploy "$production" --environment production </dev/null 2>>"$vercel_log")"; then
  echo "✓ Redeployed: $deployment"
else
  die "the redeploy failed (see .local/tunnel/vercel.log). Vercel now holds the new address, but the running production deployment still uses the old one, and both tunnels are running. Redeploy again with: vercel redeploy $production"
fi
production_health="$(status "https://$production/api/health")"

# The old tunnel is no longer used.
if [[ -n "$old_pid" && "$old_pid" != "$new_pid" ]] && is_cloudflared "$old_pid"; then
  kill "$old_pid"
  echo "✓ Stopped the old tunnel (pid $old_pid)."
fi

# 7. Keep the Mac awake.
if pgrep -f 'caffeinate -dims' >/dev/null; then
  echo "✓ caffeinate is already running."
else
  nohup caffeinate -dims >/dev/null 2>&1 &
  echo "✓ Started caffeinate (pid $!)."
fi

# 8. Summary.
echo
echo "Tunnel      $url (pid $new_pid)"
echo "Checks      /health $checked_health, POST without the key $checked_anonymous"
echo "Deployment  ${deployment:-none}"
echo "Production  https://$production/api/health $production_health"

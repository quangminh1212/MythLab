#!/usr/bin/env bash
# Build and deploy MythLab to the bnix host (web + server). Usage: tools/deploy.sh [name]   (default name: timestamp)
# Safe by design: refuses to run on a nearly full disk, ships the web build without the Piper models (the client
# fetches them from Hugging Face / GitHub releases, never from this server), keeps only the last 3 rollbacks,
# health-checks after the swap and rolls back automatically on failure.
set -euo pipefail
HOST=${DEPLOY_HOST:-bnix}
URL=${DEPLOY_URL:-https://myth.xlabrnd.com}
NAME=${1:-$(date +%Y%m%d%H%M%S)}
KEEP=3
ROOT=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "== build server"
(cd "$ROOT/server" && GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o "$TMP/mythlab-server" ./cmd/mythlab-server)
echo "== build web"
(cd "$ROOT/web" && npm run build >/dev/null)
tar -czf "$TMP/web.tgz" --exclude=./tts/models -C "$ROOT/web/dist" .
ls -lh "$TMP/web.tgz" "$TMP/mythlab-server" | awk '{print $5, $9}'

echo "== upload"
ssh "$HOST" 'avail=$(df --output=avail -BM / | tail -1 | tr -dc 0-9); [ "$avail" -ge 1024 ] || { echo "disk too full: ${avail}MB free (need >=1024)"; exit 1; }'
scp -q "$TMP/web.tgz" "$TMP/mythlab-server" "$HOST:/tmp/"

echo "== swap + restart"
ssh "$HOST" NAME="$NAME" KEEP="$KEEP" URL="$URL" bash -s <<'REMOTE'
set -euo pipefail
S=/opt/stacks/mythlab; W=/opt/mythlab/web
cp -p $S/mythlab-server $S/mythlab-server.bak-$NAME
tar -czf /opt/mythlab/backup-web-pre-$NAME.tgz --exclude=./tts/models -C $W .
install -m 755 /tmp/mythlab-server $S/mythlab-server
find $W -mindepth 1 -delete
tar -xzf /tmp/web.tgz -C $W
rm -f /tmp/web.tgz /tmp/mythlab-server
(cd $S && docker compose up -d --build 2>&1 | tail -1)
ok=0
for i in $(seq 1 20); do
  sleep 2
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8765/)" = 200 ] && { ok=1; break; }
done
if [ $ok != 1 ]; then
  echo "HEALTH CHECK FAILED - rolling back"
  install -m 755 $S/mythlab-server.bak-$NAME $S/mythlab-server
  find $W -mindepth 1 -delete; tar -xzf /opt/mythlab/backup-web-pre-$NAME.tgz -C $W
  (cd $S && docker compose up -d --build 2>&1 | tail -1)
  exit 1
fi
# retention: last $KEEP rollbacks, then drop build cache older than 3 days and dangling images
ls -1t /opt/mythlab/backup-web-pre-*.tgz | tail -n +$((KEEP+1)) | xargs -r rm -f
ls -1t $S/mythlab-server.bak-* | tail -n +$((KEEP+1)) | xargs -r rm -f
docker builder prune -f --filter until=72h >/dev/null 2>&1 || true
docker image prune -f >/dev/null 2>&1 || true
df -h / | tail -1
REMOTE
curl -s -o /dev/null -w "public check: %{http_code}\n" "$URL/"

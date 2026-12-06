#!/usr/bin/env bash
# Holt die neueste Version aus GitHub und startet den Bot neu. Demo-Konto und Einstellungen bleiben erhalten.
# Läuft automatisch alle 5 Minuten (tiefsee-update.timer), kann aber auch von Hand gestartet werden.
set -euo pipefail
cd "$(dirname "$0")/.."
AUTO="${1:-}"
post(){ # Zusatz-Einrichtung einmal je Version von post-update.sh
  [ -f deploy/post-update.sh ] || return 0
  local h; h="$(sha256sum deploy/post-update.sh | cut -c1-16)"
  [ "$(cat data/.post_v 2>/dev/null || true)" = "$h" ] && return 0
  bash deploy/post-update.sh && echo "$h" > data/.post_v
}
git fetch -q origin main
if [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ]; then
  post
  [ "$AUTO" = "--auto" ] || echo "Schon auf dem neuesten Stand ($(git log -1 --format='%h %s'))."
  exit 0
fi
git pull -q --ff-only origin main
node --check engine.js && node --check server/server.js
systemctl restart tiefsee
for b in tiefsee-b tiefsee-c; do systemctl is-enabled --quiet $b 2>/dev/null && systemctl restart $b || true; done
post
echo "Aktualisiert auf $(git log -1 --format='%h %s') und neu gestartet."

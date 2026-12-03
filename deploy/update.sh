#!/usr/bin/env bash
# Holt die neueste Version aus GitHub und startet den Bot neu. Demo-Konto und Einstellungen bleiben erhalten.
# Läuft automatisch alle 5 Minuten (tiefsee-update.timer), kann aber auch von Hand gestartet werden.
set -euo pipefail
cd "$(dirname "$0")/.."
AUTO="${1:-}"
git fetch -q origin
if [ "$(git rev-parse HEAD)" = "$(git rev-parse '@{u}')" ]; then
  [ "$AUTO" = "--auto" ] || echo "Schon auf dem neuesten Stand ($(git log -1 --format='%h %s'))."
  exit 0
fi
git pull -q --ff-only
node --check engine.js && node --check server/server.js
systemctl restart tiefsee
echo "Aktualisiert auf $(git log -1 --format='%h %s') und neu gestartet."

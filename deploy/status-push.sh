#!/usr/bin/env bash
# Schiebt den Statusbericht (data/status.json) in den Zweig "status" des GitHub-Repos,
# damit der Bot auch bei ausgeschaltetem PC überwacht werden kann. Enthält keine Passwörter oder Keys.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$DIR/data/status.json"
[ -f "$SRC" ] || exit 0
W=/var/lib/tiefsee-status
mkdir -p "$W"
cp "$SRC" "$W/status.json"
for b in b c; do [ -f "$DIR/data/$b/status.json" ] && cp "$DIR/data/$b/status.json" "$W/status-$b.json" || true; done
cd "$W"
rm -rf .git
git init -q -b status
git remote add origin "$(git -C "$DIR" remote get-url origin)"
SSHC="$(git -C "$DIR" config core.sshCommand || true)"
[ -n "$SSHC" ] && git config core.sshCommand "$SSHC"
git add status*.json
git -c user.name="tiefsee-server" -c user.email="server@tiefsee.invalid" commit -q -m "Status $(date -u +%FT%TZ)"
git push -q -f origin status 2>/dev/null || { echo "Status-Push fehlgeschlagen (Deploy-Key ohne Schreibrecht?)"; exit 0; }

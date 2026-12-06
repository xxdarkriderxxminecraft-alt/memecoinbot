#!/usr/bin/env bash
# Wird nach Updates einmal ausgeführt, wenn sich diese Datei geändert hat: richtet Zusatzdienste ein.
# v2: Statusbericht-Timer + zwei weitere Demo-Bots (B und C) mit eigener Strategie, eigenem Konto und eigenem Datenordner.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
cat > /etc/systemd/system/tiefsee-status.service <<UNIT
[Unit]
Description=Tiefsee Terminal Statusbericht nach GitHub
[Service]
Type=oneshot
ExecStart=/usr/bin/bash $DIR/deploy/status-push.sh
UNIT
cat > /etc/systemd/system/tiefsee-status.timer <<UNIT
[Unit]
Description=Tiefsee Terminal Statusbericht alle 10 Minuten
[Timer]
OnBootSec=3min
OnUnitActiveSec=10min
[Install]
WantedBy=timers.target
UNIT

# Zusätzliche Bots: nur Demo-Geld, laufen nur lokal (127.0.0.1), Passwort wie Bot A
mkdir -p "$DIR/data/cache"
for B in b c; do
  case $B in b) PORT=8081;; c) PORT=8082;; esac
  D="$DIR/data/$B"; mkdir -p "$D"
  if [ ! -f "$D/config.json" ]; then
    node -e 'const fs=require("fs");const c=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));fs.writeFileSync(process.argv[2],JSON.stringify({password:c.password,port:+process.argv[3],host:"127.0.0.1"}))' "$DIR/data/config.json" "$D/config.json" "$PORT"
  fi
  # Helius-Key (vom Nutzer in Bot A eingetragen) für die Echtzeit-Kurse übernehmen; bleibt nur auf dem Server
  node -e 'const fs=require("fs");let a={},b={};try{a=JSON.parse(fs.readFileSync(process.argv[1],"utf8"))}catch(e){};try{b=JSON.parse(fs.readFileSync(process.argv[2],"utf8"))}catch(e){};if(a.tiefsee_helius&&!b.tiefsee_helius){b.tiefsee_helius=a.tiefsee_helius;fs.writeFileSync(process.argv[2],JSON.stringify(b))}' "$DIR/data/store.json" "$D/store.json"
  cat > /etc/systemd/system/tiefsee-$B.service <<UNIT
[Unit]
Description=Tiefsee Terminal Bot ${B^^} (Demo-Bot, kein echtes Geld)
After=network-online.target
Wants=network-online.target

[Service]
User=tiefsee
Group=tiefsee
WorkingDirectory=$DIR
Environment=TS_DATA=$D
Environment=TS_PORT=$PORT
Environment=TS_NAME=${B^^}
Environment=TS_TUNING=tuning-$B.json
ExecStart=/usr/bin/node $DIR/server/server.js
Restart=always
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$DIR/data
MemoryMax=500M

[Install]
WantedBy=multi-user.target
UNIT
done
chown -R tiefsee:tiefsee "$DIR/data"; chmod 700 "$DIR/data"
systemctl daemon-reload
systemctl enable --now tiefsee-status.timer >/dev/null 2>&1
systemctl enable tiefsee-b tiefsee-c >/dev/null 2>&1
systemctl restart tiefsee-b tiefsee-c
echo "Statusbericht-Timer und Bots B/C eingerichtet."

#!/usr/bin/env bash
# Wird nach Updates einmal ausgeführt, wenn sich diese Datei geändert hat: richtet Zusatzdienste ein.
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
systemctl daemon-reload
systemctl enable --now tiefsee-status.timer >/dev/null 2>&1
echo "Statusbericht-Timer eingerichtet."

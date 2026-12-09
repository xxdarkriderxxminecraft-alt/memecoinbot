#!/usr/bin/env bash
# v3: Auf Wunsch des Besitzers wird der Bot vollständig vom Server entfernt.
# Entfernt: alle Tiefsee-Dienste und Timer, Auto-Update, Statusbericht, Caddy-Seite, Firewall-Freigaben,
# Deploy-Key, Benutzer "tiefsee", den Programmordner samt Daten (Demo-Konten, Passwort, Helius-Key).
# Das GitHub-Repo bleibt erhalten. Läuft als eigener Dienst, damit sich das Update nicht selbst beendet.
set -u
DIR="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$DIR/engine.js" ] && [ -d "$DIR/deploy" ] || { echo "Unerwarteter Ordner $DIR, Abbruch."; exit 1; }
cat > /root/tiefsee-cleanup.sh <<SCRIPT
#!/usr/bin/env bash
systemctl disable --now tiefsee-update.timer tiefsee-status.timer 2>/dev/null
systemctl stop tiefsee-update.service tiefsee-status.service 2>/dev/null
systemctl disable --now tiefsee tiefsee-b tiefsee-c 2>/dev/null
rm -f /etc/systemd/system/tiefsee.service /etc/systemd/system/tiefsee-b.service /etc/systemd/system/tiefsee-c.service \
      /etc/systemd/system/tiefsee-update.service /etc/systemd/system/tiefsee-update.timer \
      /etc/systemd/system/tiefsee-status.service /etc/systemd/system/tiefsee-status.timer
systemctl daemon-reload
systemctl disable --now caddy 2>/dev/null
rm -f /etc/caddy/Caddyfile
ufw delete allow 80/tcp >/dev/null 2>&1; ufw delete allow 443/tcp >/dev/null 2>&1; ufw delete allow 8080/tcp >/dev/null 2>&1
rm -rf /var/lib/tiefsee-status
rm -f /root/.ssh/tiefsee /root/.ssh/tiefsee.pub
rm -rf "$DIR"
userdel tiefsee 2>/dev/null
echo "Tiefsee Terminal am \$(date -u +%FT%TZ) entfernt." > /root/tiefsee-entfernt.txt
rm -f /root/tiefsee-cleanup.sh
SCRIPT
chmod 700 /root/tiefsee-cleanup.sh
# 60 s später als eigener Dienst starten, wenn dieses Update sicher fertig ist
systemd-run --unit=tiefsee-cleanup --on-active=60 /usr/bin/bash /root/tiefsee-cleanup.sh >/dev/null 2>&1 \
  || nohup setsid bash -c 'sleep 60; bash /root/tiefsee-cleanup.sh' >/dev/null 2>&1 &
echo "Entfernen in 60 s geplant."

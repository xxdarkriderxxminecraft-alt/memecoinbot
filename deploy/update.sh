#!/usr/bin/env bash
# Auf Wunsch des Besitzers: Tiefsee Terminal vollständig vom Server entfernen (läuft beim nächsten Auto-Update als root).
# Entfernt alle Tiefsee-Dienste und Timer, Statusbericht, Caddy-Seite, Firewall-Freigaben, Deploy-Key,
# Benutzer "tiefsee" und den Programmordner samt Daten. Das GitHub-Repo bleibt erhalten.
set -u
DIR="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$DIR/engine.js" ] && [ -d "$DIR/deploy" ] || { echo "Unerwarteter Ordner $DIR, Abbruch."; exit 1; }
LOG=/root/tiefsee-entfernt.txt
echo "Entfernen gestartet $(date -u +%FT%TZ) in $DIR" >> "$LOG"
systemctl disable --now tiefsee-update.timer tiefsee-status.timer >> "$LOG" 2>&1
systemctl stop tiefsee-status.service >> "$LOG" 2>&1
systemctl disable --now tiefsee tiefsee-b tiefsee-c >> "$LOG" 2>&1
systemctl stop tiefsee-cleanup.timer tiefsee-cleanup.service >/dev/null 2>&1
rm -f /etc/systemd/system/tiefsee.service /etc/systemd/system/tiefsee-b.service /etc/systemd/system/tiefsee-c.service \
      /etc/systemd/system/tiefsee-update.service /etc/systemd/system/tiefsee-update.timer \
      /etc/systemd/system/tiefsee-status.service /etc/systemd/system/tiefsee-status.timer
systemctl daemon-reload
systemctl disable --now caddy >> "$LOG" 2>&1
rm -f /etc/caddy/Caddyfile
ufw delete allow 80/tcp >/dev/null 2>&1; ufw delete allow 443/tcp >/dev/null 2>&1; ufw delete allow 8080/tcp >/dev/null 2>&1
rm -rf /var/lib/tiefsee-status /root/tiefsee-cleanup.sh
rm -f /root/.ssh/tiefsee /root/.ssh/tiefsee.pub
rm -rf "$DIR"
userdel tiefsee >/dev/null 2>&1
echo "Tiefsee Terminal entfernt $(date -u +%FT%TZ)" >> "$LOG"
exit 0

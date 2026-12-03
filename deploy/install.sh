#!/usr/bin/env bash
# Tiefsee Terminal: Installation auf einem frischen Ubuntu-24.04-Server (als root ausführen).
# Richtet ein: Node 22, Dienst "tiefsee" (läuft dauerhaft, startet nach Neustart von selbst),
# HTTPS über Caddy (Adresse <IP>.sslip.io), Firewall, automatische Updates aus dem GitHub-Repo.
# Nur Demo-Geld: keine Wallet, keine echten Orders.
# Aufruf:  bash deploy/install.sh          (Standard, mit HTTPS)
#          bash deploy/install.sh --http   (Notlösung ohne HTTPS, Port 8080)
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Bitte als root ausführen."; exit 1; }
DIR="$(cd "$(dirname "$0")/.." && pwd)"
MODE="${1:-}"
export DEBIAN_FRONTEND=noninteractive
echo "== Tiefsee Terminal: Installation in $DIR =="

apt-get update -y -q
apt-get install -y -q ca-certificates curl git ufw openssl

# Node.js 22 (Ubuntu selbst hat nur Node 18, der Bot braucht 22)
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  echo "== Installiere Node.js 22 =="
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -q nodejs
fi
echo "Node $(node -v)"

# Eigener Benutzer ohne Login für den Dienst
id tiefsee &>/dev/null || useradd --system --no-create-home --shell /usr/sbin/nologin tiefsee

# Daten und Passwort (bleiben bei Updates erhalten)
mkdir -p "$DIR/data"
HOSTBIND=127.0.0.1
[ "$MODE" = "--http" ] && HOSTBIND=0.0.0.0
if [ ! -f "$DIR/data/config.json" ]; then
  PW="$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | cut -c1-20)"
  printf '{"password":"%s","port":8080,"host":"%s"}\n' "$PW" "$HOSTBIND" > "$DIR/data/config.json"
else
  sed -i "s/\"host\":\"[^\"]*\"/\"host\":\"$HOSTBIND\"/" "$DIR/data/config.json"
fi
chown -R tiefsee:tiefsee "$DIR/data"; chmod 700 "$DIR/data"; chmod 600 "$DIR/data/config.json"
chmod 755 "$DIR"

# Dienst
cat > /etc/systemd/system/tiefsee.service <<UNIT
[Unit]
Description=Tiefsee Terminal (Demo-Bot, kein echtes Geld)
After=network-online.target
Wants=network-online.target

[Service]
User=tiefsee
Group=tiefsee
WorkingDirectory=$DIR
ExecStart=/usr/bin/node $DIR/server/server.js
Restart=always
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$DIR/data
MemoryMax=700M

[Install]
WantedBy=multi-user.target
UNIT

# Automatische Updates: alle 5 Minuten neue Version aus GitHub holen
cat > /etc/systemd/system/tiefsee-update.service <<UNIT
[Unit]
Description=Tiefsee Terminal Update aus GitHub
[Service]
Type=oneshot
ExecStart=/usr/bin/bash $DIR/deploy/update.sh --auto
UNIT
cat > /etc/systemd/system/tiefsee-update.timer <<UNIT
[Unit]
Description=Tiefsee Terminal alle 5 Minuten auf Updates prüfen
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
UNIT

# Git-Zugang über Deploy-Key (falls vorhanden)
if [ -f /root/.ssh/tiefsee ] && [ -d "$DIR/.git" ]; then
  git -C "$DIR" config core.sshCommand "ssh -i /root/.ssh/tiefsee -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
fi

# Firewall
ufw allow OpenSSH >/dev/null
if [ "$MODE" = "--http" ]; then
  ufw allow 8080/tcp >/dev/null
else
  ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
fi
ufw --force enable >/dev/null

IP="$(ip -4 route get 1.1.1.1 | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}')"
if [ "$MODE" = "--http" ]; then
  URL="http://$IP:8080"
  systemctl disable --now caddy 2>/dev/null || true
else
  # HTTPS mit echtem Zertifikat über <IP>.sslip.io (kostenlos, keine eigene Domain nötig)
  NAME="${IP//./-}.sslip.io"
  apt-get install -y -q caddy
  cat > /etc/caddy/Caddyfile <<CADDY
$NAME {
	reverse_proxy 127.0.0.1:8080
}
CADDY
  systemctl enable caddy >/dev/null 2>&1
  systemctl restart caddy
  URL="https://$NAME"
fi

systemctl daemon-reload
systemctl enable tiefsee tiefsee-update.timer >/dev/null 2>&1
systemctl restart tiefsee
systemctl start tiefsee-update.timer
sleep 3
systemctl is-active --quiet tiefsee && STATUS="läuft" || STATUS="FEHLER (siehe: journalctl -u tiefsee -n 50)"

PW="$(node -p "require('$DIR/data/config.json').password")"
echo
echo "=============================================="
echo " Tiefsee Terminal: $STATUS"
echo " Adresse:  $URL"
echo " Benutzer: beliebig (z.B. leon)"
echo " Passwort: $PW"
echo " Nur Demo-Geld. Passwort später anzeigen:"
echo "   cat $DIR/data/config.json"
echo "=============================================="

#!/usr/bin/env bash
# Wallet-Bot (nur Demo-Geld) auf einem Ubuntu-Server einrichten. Als root ausführen, darf mehrfach laufen.
# Richtet ein: Node 22, Dienst "walletbot", Webseite mit Passwort (https), Updates aus GitHub alle 10 Minuten.
set -euo pipefail
REPO=https://github.com/xxdarkriderxxminecraft-alt/memecoinbot.git
BRANCH=claude/project-thread-mlcj8j
DIR=/opt/walletbot
CONF=/etc/walletbot
main() {
  [ "$(id -u)" = 0 ] || { echo "Bitte als root ausführen."; exit 1; }
  export DEBIAN_FRONTEND=noninteractive
  echo "== 1/4 Programme installieren (dauert 1-3 Minuten) =="
  apt-get update -y -q >/dev/null
  apt-get install -y -q ca-certificates curl git ufw openssl iproute2 caddy >/dev/null
  if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
    apt-get install -y -q nodejs >/dev/null
  fi
  # Kleine Server haben wenig Arbeitsspeicher: 2 GB Auslagerungsdatei anlegen, falls keine da ist
  if [ -z "$(swapon --show --noheadings)" ] && [ ! -e /swapfile ]; then
    fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab || echo "Hinweis: keine Auslagerungsdatei möglich."
  fi

  echo "== 2/4 Bot laden =="
  if [ -d "$DIR/.git" ]; then git -C "$DIR" fetch -q origin "$BRANCH"; git -C "$DIR" reset -q --hard FETCH_HEAD
  else git clone -q --single-branch --branch "$BRANCH" "$REPO" "$DIR"; fi
  id walletbot &>/dev/null || useradd --system --no-create-home --shell /usr/sbin/nologin walletbot

  echo "== 3/4 Dienste einrichten =="
  cat > /etc/systemd/system/walletbot.service <<UNIT
[Unit]
Description=Wallet-Bot (Demo, kein echtes Geld)
After=network-online.target
Wants=network-online.target
[Service]
User=walletbot
Group=walletbot
StateDirectory=walletbot
StateDirectoryMode=0700
Environment=WB_DATA=/var/lib/walletbot WB_PORT=8790
WorkingDirectory=$DIR/walletbot
ExecStart=$(command -v node) bot.js
Restart=always
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
[Install]
WantedBy=multi-user.target
UNIT
  # Der Updater liegt außerhalb des Repos und führt nichts daraus als root aus
  cat > /usr/local/bin/walletbot-update <<UPD
#!/usr/bin/env bash
set -e
cd $DIR
alt=\$(git rev-parse HEAD:walletbot)
git fetch -q origin $BRANCH
git reset -q --hard FETCH_HEAD
[ "\$alt" = "\$(git rev-parse HEAD:walletbot)" ] || systemctl restart walletbot
UPD
  chmod 755 /usr/local/bin/walletbot-update
  printf '[Unit]\nDescription=Wallet-Bot Update\n[Service]\nType=oneshot\nExecStart=/usr/local/bin/walletbot-update\n' > /etc/systemd/system/walletbot-update.service
  printf '[Unit]\nDescription=Wallet-Bot Updates alle 10 Minuten\n[Timer]\nOnBootSec=5min\nOnUnitActiveSec=10min\n[Install]\nWantedBy=timers.target\n' > /etc/systemd/system/walletbot-update.timer

  # Webseite: nur mit Passwort, https über <IP>.sslip.io
  mkdir -p "$CONF"; chmod 700 "$CONF"
  [ -f "$CONF/passwort" ] || (umask 077; openssl rand -hex 8 > "$CONF/passwort")
  PW="$(cat "$CONF/passwort")"; HASH="$(caddy hash-password --plaintext "$PW")"
  IP="$(ip -4 route get 1.1.1.1 | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}')"; NAME="${IP//./-}.sslip.io"
  cat > /etc/caddy/walletbot.caddy <<CADDY
$NAME {
	basicauth {
		leon $HASH
	}
	reverse_proxy 127.0.0.1:8790
}
CADDY
  chmod 644 /etc/caddy/walletbot.caddy
  # Andere Seiten auf dem Server bleiben erhalten; nur die Beispielseite von Caddy wird ersetzt
  C=/etc/caddy/Caddyfile
  if [ ! -s "$C" ] || grep -q 'root \* /usr/share/caddy' "$C"; then echo 'import /etc/caddy/walletbot.caddy' > "$C"
  elif ! grep -q walletbot.caddy "$C"; then cp "$C" "$C.vorher"; printf '\nimport /etc/caddy/walletbot.caddy\n' >> "$C"; fi
  chmod 644 "$C"
  if ufw status | grep -q 'Status: active'; then ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; fi

  echo "== 4/4 Starten =="
  systemctl daemon-reload
  systemctl enable -q walletbot walletbot-update.timer caddy
  systemctl restart walletbot caddy; systemctl start walletbot-update.timer
  sleep 20
  if curl -fs http://127.0.0.1:8790/api | grep -q '"feed":"[12] von'; then S="läuft und empfängt Daten"; elif systemctl is-active -q walletbot; then S="läuft, wartet noch auf Daten"; else S="FEHLER, bitte Ausgabe von: journalctl -u walletbot -n 30"; fi
  echo; echo "=============================================="
  echo " Wallet-Bot: $S"
  echo " Adresse:    https://$NAME"
  echo " Benutzer:   leon"
  echo " Passwort:   $PW"
  echo " Nur Demo-Geld. Handelt nach 60 Stunden Lernzeit."
  echo "=============================================="
}
main "$@"

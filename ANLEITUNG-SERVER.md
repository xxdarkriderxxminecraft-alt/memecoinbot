# Tiefsee Terminal auf dem Hetzner-Server

Der Bot läuft dann rund um die Uhr auf dem Server, dein PC kann aus sein. Du öffnest nur eine Webseite (mit Passwort) und siehst alles live. **Weiterhin nur Demo-Geld**: keine Wallet, keine echten Orders.

## 1. Server anlegen (einmalig)
1. In der [Hetzner Cloud Console](https://console.hetzner.cloud) ein Projekt anlegen, dann **Server hinzufügen**.
2. Standort: Falkenstein oder Nürnberg. Image: **Ubuntu 24.04**. Typ: der kleinste x86-Server (z. B. Cost-Optimized x86 oder **CPX02**, 1 vCPU und 1 GB reichen).
3. SSH-Key kannst du weglassen, dann schickt Hetzner dir das root-Passwort per Mail.
4. Erstellen. Notiere die **IPv4-Adresse**.

## 2. Mit dem Server verbinden
Auf deinem PC: Windows-Taste, „Terminal" (oder „PowerShell") öffnen und eingeben:

```
ssh root@DEINE-IP
```

Beim ersten Mal mit `yes` bestätigen, dann das Passwort aus der Hetzner-Mail eingeben (beim Tippen sieht man nichts, das ist normal). Beim ersten Login musst du ein neues Passwort setzen.

## 3. Zugangsschlüssel für GitHub erzeugen
Im Server-Terminal einfügen (Rechtsklick fügt ein):

```
ssh-keygen -t ed25519 -N "" -f /root/.ssh/tiefsee -q && cat /root/.ssh/tiefsee.pub
```

Die ausgegebene Zeile (beginnt mit `ssh-ed25519`) kopieren und auf GitHub eintragen:
**https://github.com/xxdarkriderxxminecraft-alt/memecoinbot/settings/keys/new** → Titel „Hetzner", Key einfügen, *Allow write access* **nicht** anhaken → *Add key*.

## 4. Installieren
Wieder im Server-Terminal:

```
GIT_SSH_COMMAND="ssh -i /root/.ssh/tiefsee -o StrictHostKeyChecking=accept-new" git clone git@github.com:xxdarkriderxxminecraft-alt/memecoinbot.git /opt/tiefsee && bash /opt/tiefsee/deploy/install.sh
```

Dauert 1–3 Minuten. Am Ende stehen **Adresse** und **Passwort** da, z. B. `https://12-34-56-78.sslip.io`. Öffnen, Benutzername beliebig, Passwort eingeben. Dann oben rechts **Bot: AN** klicken. Fertig, das Terminal kannst du schließen.

## Änderungen später
Ich ändere den Code im GitHub-Repo. Der Server holt sich neue Versionen **automatisch alle 5 Minuten** und startet den Bot neu. Demo-Konto, Trades und Einstellungen bleiben dabei erhalten. Sofort aktualisieren geht mit:

```
bash /opt/tiefsee/deploy/update.sh
```

## Nützliche Befehle
| Wozu | Befehl |
|---|---|
| Passwort anzeigen | `cat /opt/tiefsee/data/config.json` |
| Läuft der Bot? | `systemctl status tiefsee` |
| Letzte Meldungen | `journalctl -u tiefsee -n 50` |
| Neu starten | `systemctl restart tiefsee` |
| Passwort ändern | in `/opt/tiefsee/data/config.json` ändern, dann neu starten |

**Falls die https-Adresse nicht lädt** (Zertifikat klappt selten nicht): `bash /opt/tiefsee/deploy/install.sh --http` ausführen, dann läuft es unter `http://DEINE-IP:8080` (ohne Verschlüsselung, also ein Passwort verwenden, das du sonst nirgends nutzt).

Den Helius-Key trägst du einmal in der Weboberfläche unter *Bot & Simulation* ein. Er wird nur auf dem Server gespeichert, nicht im GitHub-Repo.

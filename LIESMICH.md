# Tiefsee Terminal: Memecoin-Scanner mit Demo-Bot

Nur Demo-Geld. Keine Wallet, keine Keys für Geld, keine echten Orders.

## Variante A: auf dem eigenen PC (Live-Daten)
1. Doppelklick auf `start.bat` (braucht Python 3, https://www.python.org).
2. Der Browser öffnet http://localhost:8787/index.html. Oben steht "LIVE".
3. "Bot: AUS" anklicken, um den Demo-Bot zu starten. Der Bot läuft nur, solange die Seite offen ist.

## Variante B: auf einem Server, rund um die Uhr
Siehe `ANLEITUNG-SERVER.md` (Hetzner, kleinster Server, Ubuntu 24.04). Der Bot läuft dort dauerhaft, du schaust nur per Browser mit Passwort rein.

## Dateien
- `index.html`: Oberfläche (Scanner, Score, Rug-Check, Chart, Bot, Journal, Einstellungen)
- `engine.js`: Bot-Logik (Scoring, Ausführungs-Simulation, Ausstiege, Live-Daten, Echtzeit). Läuft im Browser und auf dem Server.
- `server.py` + `start.bat`: lokaler Daten-Proxy für Variante A, nur Python-Standardbibliothek
- `server/`: Node-Server für Variante B (keine Zusatzpakete)
- `deploy/install.sh`, `deploy/update.sh`: Einrichtung und Updates auf dem Server

## Drei Bots parallel (Demo)
Auf dem Server laufen drei Demo-Bots mit je 2 SOL und eigener Strategie:
- **A** `tuning.json` – Ruhig graduiert+ (Oberfläche unter der normalen Adresse)
- **B** `tuning-b.json` – Momentum Curve (Dienst `tiefsee-b`, Daten in `data/b`)
- **C** `tuning-c.json` – Früheinstieg Micro-Caps (Dienst `tiefsee-c`, Daten in `data/c`)
Statusberichte: Zweig `status`, Dateien `status.json`, `status-b.json`, `status-c.json`.

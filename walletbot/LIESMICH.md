# Wallet-Bot (nur Demo-Geld)

Der Bot liest alle pump.fun-Trades mit, lernt daraus, welchen Wallets sich folgen lohnt, und kauft per Modell mit Spielgeld nach.
Keine Wallet, keine Keys, keine echten Orders.

## Starten
1. Node.js 22 oder neuer installieren (https://nodejs.org).
2. `start-walletbot.bat` doppelklicken. Die Oberfläche öffnet sich unter http://localhost:8790.
3. PC anlassen (kein Ruhezustand). Der Bot sammelt erst 60 Stunden eigene Daten, dann handelt er. Volle Datenbasis nach rund 5 Tagen. Nach einem Neustart macht er weiter.

Ausgewertet wird immer um 01:00 und 13:00 Uhr (Winterzeit). Auf einem Server: `node bot.js`, etwa 1 GB freier Arbeitsspeicher.

## Regeln
- Kauf: Modell erwartet mehr als 4 % Gewinn nach Kosten (6 % in den ersten 5 Tagen), 0,2 SOL, höchstens 10 % des Kontos, höchstens 10 Positionen
- Verkauf: +200 %, −50 %, kurz vor der Graduation oder nach 1 Stunde
- Stopp für den Tag bei 35 % Tagesverlust
- Simuliert: 1,25 % Gebühr je Richtung, eigener Preiseinfluss, 5 Slots (rund 2 s) Verzögerung, Abbruch bei über 20 % Slippage

## Backtest
Daten: Slinky21/Pumpfun_v2_dataset (CC BY 4.0). Training 16.08.–25.09.2026, Test 27.09.–08.10.2026.
Erste Auswertung der Testdaten: rund 227 Trades/Tag, +5,3 % (±1,4) je Trade. Mit nur 2 Tagen Wallet-Daten: +1,5 %. Mit dem schlechtesten Kaufpreis der ersten 4 Sekunden: rund −4 %.
Das ausgelieferte `model.json` ist danach mit allen Daten bis 07.10.2026 neu trainiert. Es wurde noch nicht mit Live-Daten geprüft.

## Einstellungen (optional)
`data/config.json`, z. B. `{"bot":{"sizeSol":0.1,"startSol":2},"minHours":60}`

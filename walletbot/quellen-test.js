#!/usr/bin/env node
// Prüft 40 Sekunden lang, welche Solana-Quellen von diesem Rechner aus wie viele pump.fun-Trades liefern. Nur lesend.
'use strict';
const { PROGRAM } = require('./feed.js');
const SEC = 40, URLS = process.argv.length > 2 ? process.argv.slice(2) : require('./quellen.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function test(url) {
  const r = { host: new URL(url).host, versuche: 0, offen: 0, angemeldet: 0, trades: 0, mb: 0, sek: new Set(), info: new Set() }, end = Date.now() + SEC * 1000;
  while (Date.now() < end) {
    r.versuche++; const t0 = Date.now(); let ws;
    await new Promise(done => {
      const stop = setTimeout(done, end - t0); const fin = () => { clearTimeout(stop); done(); };
      ws = new WebSocket(url);
      ws.onopen = () => { r.offen++; r.tOffen ??= Date.now() - t0; ws.send(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'logsSubscribe', params: [{ mentions: [PROGRAM] }, { commitment: 'processed' }] })); };
      ws.onmessage = m => {
        r.mb += m.data.length / 1e6; let j; try { j = JSON.parse(m.data); } catch (e) { return; }
        if (j.error) { r.info.add(String(j.error.message).slice(0, 60)); return fin(); }
        if (j.result !== undefined) { r.angemeldet++; return; }
        const v = j.params?.result?.value; if (!v) return; r.tDaten ??= Date.now() - t0; r.sek.add(Math.floor(Date.now() / 1000));
        if (!v.err) for (const x of v.logs) if (x.startsWith('Program data: vdt/')) r.trades++;
      };
      ws.onerror = e => { const x = e.error?.cause || e.error; if (x || e.message) r.info.add(String(x?.code || x?.message || e.message).slice(0, 60)); };
      ws.onclose = e => { r.info.add('Ende ' + e.code + (e.reason ? ' ' + e.reason.slice(0, 40) : '')); fin(); };
    });
    try { ws.close(); } catch (e) {} await sleep(1500);
  }
  return r;
}
Promise.all(URLS.map(test)).then(R => {
  for (const r of R) console.log(`${r.host}: Daten in ${r.sek.size} von ${SEC} s, ${r.trades} Trades, ${r.mb.toFixed(0)} MB | verbunden ${r.offen}/${r.versuche} (${r.tOffen ?? '-'} ms), angemeldet ${r.angemeldet}, erste Daten ${r.tDaten ?? '-'} ms | ${[...r.info].join(', ')}`);
  process.exit(0);
});

#!/usr/bin/env node
// Prüft in rund 65 Sekunden, welche kostenlosen Quellen von diesem Rechner aus pump.fun-Trades liefern. Nur lesend.
'use strict';
const { connect } = require('./rohws.js'), { PROGRAM } = require('./feed.js'), dns = require('dns').promises;
const EVENT = 'Ce6TQqeHC9p8KetsN6JsjHK7UTZk7nasjjnr7XxXp9F1'; // Konto, das jeder erfolgreiche pump.fun-Trade mit erwähnt
const logs = (a, c = 'processed') => ({ method: 'logsSubscribe', params: [{ mentions: [a] }, { commitment: c }] });
const PN = 'solana-rpc.publicnode.com', M = 'api.mainnet.solana.com', MB = 'api.mainnet-beta.solana.com';
const run = (name, host, abo, sec, ip) => new Promise(done => {
  const t0 = Date.now(), r = { n: 0, b: 0, tr: 0, s: new Set() }; let c; const fin = w => { clearTimeout(t); if (c) c.close(); const node = (/x-rpc-node: *(\S+)/i.exec(r.h) || /x-pn-region: *(\S+)/i.exec(r.h) || [])[1] || '-';
    console.log(`${name.padEnd(34)} | Knoten ${node} | offen ${r.open ?? '-'} erste ${r.first ?? '-'} ms | Daten in ${r.s.size}/${sec} s | ${r.n} Meldungen, ${r.tr} Trades, ${(r.b / 1e6).toFixed(1)} MB${w ? ' | ' + String(w).slice(0, 90) : ''}`); done(); };
  const t = setTimeout(fin, sec * 1000);
  c = connect(host, 0, { ip, onHead: h => { r.h = h; }, onOpen: send => { r.open = Date.now() - t0; send(JSON.stringify({ jsonrpc: '2.0', id: 1, ...abo })); }, onEnd: fin, onMessage: m => {
    r.b += m.length; const j = JSON.parse(m); if (j.error) return fin(j.error.message); if (j.id === 1) return; if (!r.n++) r.first = Date.now() - t0; r.s.add(Math.floor(Date.now() / 1000)); r.tr += m.split('"Program data: vdt/').length - 1; } });
});
async function ips(host, net) { try { const r = await fetch(`https://dns.google/resolve?name=${host}&type=A&edns_client_subnet=${net}`, { signal: AbortSignal.timeout(5000) }); return ((await r.json()).Answer || []).filter(a => a.type === 1).map(a => a.data); } catch (e) { return []; } }
(async () => {
  console.log('Node', process.version, new Date().toISOString());
  const eu = await dns.resolve4(MB).catch(() => []), us = await ips(MB, '8.8.8.0/24'), as = await ips(MB, '203.104.0.0/16'); console.log('Adressen hier', eu.join(' '), '| USA', us.join(' '), '| Asien', as.join(' '));
  const long = Promise.all([run('PublicNode, 60 s', PN, logs(PROGRAM), 60), run('PublicNode Ereigniskonto, 60 s', PN, logs(EVENT), 60)]);
  const step = async l => { await Promise.all(l); };
  await step([run('Solana, Ereigniskonto', M, logs(EVENT), 14), run('Solana, finalized', MB, logs(PROGRAM, 'finalized'), 14), run('Solana, anderes Programm', M, logs('pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA'), 14)]);
  const far = [...new Set([...us, ...as])].filter(x => !eu.includes(x)).slice(0, 4);
  await step(far.map(ip => run('Solana über ' + ip, MB, logs(PROGRAM), 14, ip)));
  await step([run('Solana, blockSubscribe', M, { method: 'blockSubscribe', params: [{ mentionsAccountOrProgram: PROGRAM }, { commitment: 'confirmed', encoding: 'base64', transactionDetails: 'full', maxSupportedTransactionVersion: 0, showRewards: false }] }, 8), run('Solana, normal', M, logs(PROGRAM), 14)]);
  await long; process.exit(0);
})();

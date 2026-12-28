#!/usr/bin/env node
// Prüft in rund 45 Sekunden, warum Quellen keine Daten liefern: je Adresse IPv4/IPv6, einfache und pump.fun-Abos. Nur lesend.
'use strict';
const { connect } = require('./rohws.js'), { PROGRAM } = require('./feed.js'), os = require('os');
const logs = c => ({ method: 'logsSubscribe', params: [{ mentions: [PROGRAM] }, { commitment: c }] });
const ABOS = { Slots: { method: 'slotSubscribe', params: [] }, 'pump processed': logs('processed'), 'pump confirmed': logs('confirmed') };
const run = (host, family, abo, lib) => new Promise(done => {
  const t0 = Date.now(), r = { n: 0, b: 0 }; let c; const fin = w => { clearTimeout(t); if (w) r.w = w; try { c && c.close(); } catch (e) {} done(r); };
  const t = setTimeout(fin, 12000), sub = JSON.stringify({ jsonrpc: '2.0', id: 1, ...ABOS[abo] });
  const msg = m => { r.b += m.length; const j = JSON.parse(m); if (j.error) return fin(j.error.message); if (j.id === 1) { r.ack = Date.now() - t0; return; } if (!r.n++) r.first = Date.now() - t0; };
  if (lib) { c = new WebSocket('wss://' + host); c.onopen = () => { r.open = Date.now() - t0; c.send(sub); }; c.onmessage = m => msg(m.data); c.onclose = e => fin('Ende ' + e.code); }
  else c = connect(host, family, { onOpen: send => { r.open = Date.now() - t0; send(sub); }, onMessage: msg, onEnd: fin });
});
const show = (h, f, a, r) => console.log(`${h.slice(0, 27).padEnd(27)} ${f.padEnd(4)} ${a.padEnd(15)} offen ${r.open ?? '-'} | bestätigt ${r.ack ?? '-'} | erste ${r.first ?? '-'} ms | ${r.n} Meldungen, ${(r.b / 1e6).toFixed(1)} MB ${r.w ? '| ' + String(r.w).slice(0, 70) : ''}`);
(async () => {
  console.log('Node', process.version, '|', os.release());
  const hosts = ['solana-rpc.publicnode.com', 'api.mainnet.solana.com', 'api.mainnet-beta.solana.com'];
  for (const abo of Object.keys(ABOS)) { const jobs = []; for (const h of hosts) for (const f of [4, 6]) jobs.push(run(h, f, abo).then(r => show(h, 'IPv' + f, abo, r))); await Promise.all(jobs); }
  await Promise.all(hosts.map(h => run(h, 0, 'pump processed', true).then(r => show(h, 'Node', 'pump processed', r)))); process.exit(0);
})();

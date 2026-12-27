// Backtest mit demselben Kern wie live. Aufruf: node backtest.js <Datenordner> <Modell> <Abschnitt> [weitere Abschnitte] 
'use strict';
const fs = require('fs'), path = require('path'), { Model, History, Bot, NF } = require('./core.js');
const read = f => { const b = fs.readFileSync(f); return new Float64Array(b.buffer, b.byteOffset, b.length / 8); };
const [dir, modelFile, ...ids] = process.argv.slice(2), model = new Model(JSON.parse(fs.readFileSync(modelFile)));
const env = process.env, cfg = env.CFG ? JSON.parse(env.CFG) : {};
let all = [];
for (const id of ids.map(Number)) {
  const periods = [];
  for (let j = id - 10; j < id; j++) {
    const wal = new Map(), cre = new Map(), w = read(path.join(dir, `w${j}.f64`)), c = read(path.join(dir, `c${j}.f64`));
    for (let i = 0; i < w.length; i += 7) wal.set(w[i], [w[i + 1], w[i + 2], w[i + 3], w[i + 4], w[i + 5], w[i + 6]]);
    for (let i = 0; i < c.length; i += 4) cre.set(c[i], [c[i + 1], c[i + 2], c[i + 3]]);
    periods.push({ wal, cre });
  }
  const bot = new Bot({ model, history: new History(periods), cfg }), T = read(path.join(dir, `tape${id}.f64`)), out = [];
  if (env.PROBE) bot.probe = (tk, e, f) => { const r = new Float64Array(3 + NF); r[0] = tk.mint; r[1] = e.t; r[2] = e.slot; r.set(f, 3); out.push(Buffer.from(r.buffer)); };
  let last = 0;
  for (let i = 0; i < T.length; i += 13) {
    const e = { mint: T[i], u: T[i + 1], cr: T[i + 2], slot: T[i + 3], ti: T[i + 4], t: T[i + 5], b: T[i + 6] === 1, s: T[i + 7], k: T[i + 8], vs: T[i + 9], vt: T[i + 10], rt: T[i + 11], fb: T[i + 12] };
    bot.create(e.mint); bot.trade(e);
    if (e.t - last > 10) { last = e.t; bot.timeouts(); if (!env.PROBE) bot.prune(); }
  }
  bot.advance(bot.slot + 100); for (const p of bot.acct.pos) bot.sell(p, 'Ende', bot.slot); bot.advance(bot.slot + 100);
  const a = bot.acct, r = a.trades.map(x => x.ret), days = (T[T.length - 8] - T[5]) / 86400;
  console.log(id, new Date(T[5] * 1000).toISOString().slice(0, 16), 'Signale', bot.stats.signals, 'Trades', a.n, 'Fehlkäufe', a.fails, 'Ø', (100 * r.reduce((x, y) => x + y, 0) / r.length).toFixed(2) + '%', 'Treffer', (100 * a.wins / a.n).toFixed(0) + '%', 'Konto', bot.equity().toFixed(3));
  all.push(...a.trades); if (env.PROBE) fs.writeFileSync(env.PROBE, Buffer.concat(out));
}
const r = all.map(x => x.ret), m = r.reduce((x, y) => x + y, 0) / r.length, sd = Math.sqrt(r.reduce((x, y) => x + (y - m) ** 2, 0) / r.length);
console.log('GESAMT Trades', r.length, 'Ø', (100 * m).toFixed(2) + '%', '±', (100 * sd / Math.sqrt(r.length)).toFixed(2), 'Summe SOL', all.reduce((x, y) => x + y.pnl, 0).toFixed(2));

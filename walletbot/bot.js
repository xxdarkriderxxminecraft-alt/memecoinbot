#!/usr/bin/env node
// Wallet-Bot (Demo): beobachtet alle pump.fun-Trades, lernt welche Wallets gut sind, und handelt mit Spielgeld.
// Keine Wallet, keine Keys für Geld, keine echten Orders.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
if (typeof WebSocket === 'undefined') { console.error('Bitte Node.js 22 oder neuer installieren: https://nodejs.org'); process.exit(1); }
const { Model, History, Bot } = require('./core.js'), { Feed, b58 } = require('./feed.js'), { Recorder, analysePeriod, loadHistory, PERIOD } = require('./store.js');
const DATA = process.env.WB_DATA || path.join(__dirname, 'data'); fs.mkdirSync(DATA, { recursive: true });
const load = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch (e) { return d; } };
const save = (f, v) => { const p = path.join(DATA, f); fs.writeFileSync(p + '.tmp', JSON.stringify(v)); fs.renameSync(p + '.tmp', p); };
const conf = load('config.json', {}), PORT = +(process.env.WB_PORT || conf.port || 8790);
const URLS = conf.rpc || require('./quellen.js');
const MIN_HOURS = conf.minHours || 60;
const nowS = () => Math.floor(Date.now() / 1000);

const log = []; const say = m => { log.unshift({ t: nowS(), m }); if (log.length > 200) log.pop(); console.log(new Date().toISOString().slice(0, 19), m); };
// Live-Bedingungen für die Demo (Annahmen): 2 bis 5 s Verzögerung, 10 % Fehlkäufe, schlechtere Preise, doppelte Netzwerkkosten.
// Schwelle 8 %: schwächere Signale tragen diese Kosten im Backtest nicht.
const LIVE = { threshold: 0.08, growPct: 0.04, growMax: 0.5, extraSlots: 8, failRate: 0.1, worseBuy: 0.02, worseSell: 0.01, txSol: 0.0015 };
const model = new Model(JSON.parse(fs.readFileSync(path.join(__dirname, 'model.json'))));
let hist = loadHistory(DATA, nowS());
const addr = new Map(), curve = load('curve.json', []);
const bot = new Bot({ model, history: new History(hist.periods), cfg: { ...LIVE, ...conf.bot }, onEvent: (k, x) => {
  const n = x.name || '?', p = v => (v * 100).toFixed(1).replace('.', ',') + ' %';
  if (k === 'buy') say(`Kauf ${n} für ${x.sol.toFixed(2)} SOL (Erwartung ${p(x.score)})`); else if (k === 'sell') say(`Verkauf ${n}: ${p(x.ret)} (${x.why})`); else if (k === 'fail') say(`Kauf ${n} fehlgeschlagen`);
  if (k !== 'signal') persist();
} });
const sv = load('konto.json', null); if (sv) { bot.acct = sv; for (const p of sv.pos) { delete p.selling; bot.create(p.mint); const tk = bot.tokens.get(p.mint); tk.traded = true; tk.born = nowS(); tk.name = p.name; addr.set(p.mint, p.addr); } }
function persist() { for (const p of bot.acct.pos) p.addr = p.addr || addr.get(p.mint); save('konto.json', bot.acct); }
function ready() { bot.trading = hist.hours >= MIN_HOURS; }
ready();

// Warum endete der letzte Lauf? Ohne Eintrag in ende.json wurde er hart abgebrochen (meist Speicher voll oder Server-Neustart).
const memory = () => { const m = process.memoryUsage(); return { heap: Math.round(m.heapUsed / 1e6), rss: Math.round(m.rss / 1e6), limit: Math.round(require('v8').getHeapStatistics().heap_size_limit / 1e6) }; };
const lebt = load('lebt.json', null), ende = load('ende.json', null), starts = load('starts.json', []);
starts.push({ t: nowS(), ende: ende ? ende.why : 'hart abgebrochen', lebt }); save('starts.json', starts.slice(-50)); fs.rmSync(path.join(DATA, 'ende.json'), { force: true });

const rec = new Recorder(DATA); let period = Math.floor(nowS() / PERIOD), minutes = new Set(load('minuten.json', { p: period, m: [] }).p === period ? load('minuten.json', { m: [] }).m : []);
const feedLog = [];
const secs = { last: 0, min: 0, n: 0 };
const last = new Map(); // letzter Pool-Stand je Coin, zur Kontrolle auf fehlende Trades
const st = { gaps: 0, broken: 0, made: 0, chk: 0, ok: 0, events: 0, trades: 0, rate: 0, lastSlotT: 0, lag: null };
const feed = new Feed(URLS, {
  onStatus: (m, host) => { const z = `${new Date().toISOString().slice(0, 19)} ${host} ${m}`; feedLog.unshift(z); feedLog.length = Math.min(feedLog.length, 150); console.log(z); },
  onGap: () => { st.gaps++; },
  onEvent: (e, slot) => {
    st.events++;
    if (e.kind === 'create') { if (Math.abs(e.vs - 30) < 1e-6 && !e.mayhem) { bot.create(e.mint); const tk = bot.tokens.get(e.mint); last.set(e.mint, 30); st.made++; tk.born = nowS(); tk.name = e.symbol.slice(0, 20); addr.set(e.mint, b58(e.mintB)); } return; }
    if (!(e.s > 0) || !(Math.abs(e.vs * e.vt / 3.219e10 - 1) < 0.01)) return; // nur normale Coins gegen SOL (Pool-Konstante 30 x 1.073 Mrd.)
    e.slot = slot; st.trades++;
    const v = last.get(e.mint); if (v !== undefined) { st.chk++; const d = e.vs - v; if ((d > 0) === e.b && Math.abs(Math.abs(d) - e.s) < 1e-3 + e.s * 0.02) st.ok++; else { const tk = bot.tokens.get(e.mint); if (tk && !tk.traded) { tk.traded = true; st.broken++; } } } // Trade verpasst: Coin nicht mehr kaufen
    last.set(e.mint, e.vs); if (last.size > 20000) last.clear();
    st.lag = Date.now() / 1000 - e.t; const sec = Math.floor(Date.now() / 1000); if (sec !== secs.last) { const mi = Math.floor(sec / 60); if (mi !== secs.min) { secs.min = mi; secs.n = 0; } secs.last = sec; if (++secs.n >= 40) minutes.add(mi); } // nur Minuten mit mindestens 40 s Daten zählen als Lernzeit
   
    rec.add(e); if (bot.has(e.mint)) { delete e.mintB; bot.trade(e); }
  },
});

let closing = false;
async function tick() {
  const now = nowS(), p = Math.floor(now / PERIOD); rec.flush(period);
  if (p !== period && !closing) { // Abschnitt fertig: Wallets auswerten
    closing = true; const old = period, m = minutes.size; period = p; minutes = new Set(); say('Abschnitt fertig, werte Wallets aus …');
    try { const r = await analysePeriod(DATA, old, m); say(`${r.trades} Trades ausgewertet, ${r.wallets} Wallets`); reload(); } catch (e) { say('Auswertung fehlgeschlagen: ' + e.message); }
    closing = false;
  }
}
function reload() { hist = loadHistory(DATA, nowS()); bot.history = new History(hist.periods); ready(); }
async function leftovers() { // Abschnitte, die beim letzten Lauf nicht mehr ausgewertet wurden
  const dir = path.join(DATA, 'roh'), m = load('minuten.json', null);
  for (const f of fs.readdirSync(dir)) { const p = parseInt(f); if (p < period) { try { await analysePeriod(DATA, p, m && m.p === p ? m.m.length : 0); } catch (e) { say('Alter Abschnitt nicht auswertbar: ' + e.message); } } } reload();
}
let lastN = 0;
setInterval(() => { st.rate = (st.trades - lastN) / 10; lastN = st.trades; tick().catch(e => say('Fehler: ' + e.message)); }, 10000);
setInterval(() => { bot.t = Math.max(bot.t, nowS() - 5); bot.timeouts(); if (bot.orders.length) bot.advance(bot.slot + 1); }, 5000);
setInterval(() => {
  bot.prune(); for (const k of addr.keys()) if (!bot.tokens.has(k) && !bot.acct.trades.slice(-200).some(t => t.mint === k)) addr.delete(k);
  const last = curve[curve.length - 1]; if (!last || nowS() - last[0] >= 300) { curve.push([nowS(), +bot.equity().toFixed(4)]); if (curve.length > 9000) curve.splice(0, 3000); save('curve.json', curve); }
  save('minuten.json', { p: period, m: [...minutes] }); persist(); save('lebt.json', { t: nowS(), up: Math.round(require('os').uptime()), ...memory() });
}, 60000);

function status() {
  const a = bot.acct, r = a.trades.map(t => t.ret), day = nowS() - 86400, D = a.trades.filter(t => t.t1 > day);
  return { demo: true, memory: memory(), starts: starts.slice(-10), sources: feed.lines.map(l => ({ host: l.host, state: l.state })), feed: feed.live() + ' von ' + feed.lines.length + ' Quellen verbunden', complete: st.chk ? st.ok / st.chk : null, gaps: st.gaps, coins: st.made, broken: st.broken, mb: feed.bytes / 1e6, rate: st.rate, lag: st.lag, hours: hist.hours + minutes.size / 60, histHours: hist.hours, minHours: MIN_HOURS, trading: bot.trading, wallets: bot.history.idx.size, tokens: bot.tokens.size, decisions: bot.stats.decisions, signals: bot.stats.signals,
    start: bot.cfg.startSol, equity: bot.equity(), n: a.n, wins: a.wins, fails: a.fails, fees: a.fees, avg: r.length ? r.reduce((x, y) => x + y, 0) / r.length : null, dayN: D.length, dayPnl: D.reduce((x, y) => x + y.pnl, 0),
    pos: a.pos.map(p => ({ name: p.name, addr: addr.get(p.mint) || p.addr, sol: p.sol, ret: p.last / p.p0 - 1, t: p.t })), trades: a.trades.slice(-60).reverse().map(t => ({ ...t, addr: addr.get(t.mint) })), log: log.slice(0, 40), curve: curve.filter((_, i) => i % Math.ceil(curve.length / 400 || 1) === 0) };
}
const PAGE = fs.readFileSync(path.join(__dirname, 'seite.html'));
let diag = null; // Verbindungstest: höchstens einer gleichzeitig, Ergebnis per erneutem Aufruf abholen
function diagnose() {
  if (diag && (diag.running || Date.now() - diag.t < 60000)) return diag; const d = diag = { t: Date.now(), running: true, out: '' };
  const c = require('child_process').spawn(process.execPath, [path.join(__dirname, 'diagnose.js')], { timeout: 150000 }); const add = b => { if (d.out.length < 50000) d.out += b; }; c.stdout.on('data', add); c.stderr.on('data', add);
  c.on('error', e => { d.out += e.message; d.running = false; }); c.on('close', () => { d.running = false; d.t = Date.now(); }); return d;
}
http.createServer((q, s) => { // nur lokal erreichbar
  if (q.url === '/api/diagnose') { const d = diagnose(); s.setHeader('content-type', 'text/plain; charset=utf-8'); return s.end((d.running ? 'läuft …\n' : 'FERTIG\n') + d.out + feedLog.join('\n') + '\n'); }
  if (q.url === '/api') { s.setHeader('content-type', 'application/json'); return s.end(JSON.stringify(status())); }
  if (q.url === '/') { s.setHeader('content-type', 'text/html; charset=utf-8'); return s.end(PAGE); } s.statusCode = 404; s.end();
}).listen(PORT, '127.0.0.1', () => say('Oberfläche: http://localhost:' + PORT));
const stop = () => { try { save('ende.json', { t: nowS(), why: 'sauber beendet' }); rec.flush(period); persist(); save('minuten.json', { p: period, m: [...minutes] }); } catch (e) {} process.exit(0); };
process.on('uncaughtExceptionMonitor', e => { try { save('ende.json', { t: nowS(), why: 'Fehler: ' + String(e && e.stack || e).slice(0, 600) }); } catch (x) {} });
process.on('SIGINT', stop); process.on('SIGTERM', stop);
leftovers().then(() => feed.start());

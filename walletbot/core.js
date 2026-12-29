// Kern des Wallet-Bots: Merkmale, Modell und Papierhandel. Kein Netzwerk, keine Dateien,
// damit Backtest (backtest.js) und Live-Betrieb (bot.js) exakt denselben Code benutzen.
'use strict';

const NF = 100;
// Merkmale, die beim Training auf 0 gesetzt waren
const DROP = [24, 27, 32, 41, 42, 43, 44, 46, 62, 63, 64, 66, 67, 82, 83, 87, 88, 98, 99];

/* ---------- Modell (LightGBM-Bäume als JSON) ---------- */
class Model {
  constructor(json) {
    this.models = json.models.map(trees => trees.map(t => ({
      f: Int16Array.from(t.f), th: Float64Array.from(t.th), l: Int32Array.from(t.l), r: Int32Array.from(t.r), v: Float64Array.from(t.v),
    })));
  }
  predict(x) { // Mittelwert der Einzelmodelle = erwarteter Gewinn pro Trade (0.05 = 5 %)
    let sum = 0;
    for (const trees of this.models) for (const t of trees) {
      if (!t.f.length) { sum += t.v[0]; continue; }
      let n = 0;
      while (n >= 0) n = x[t.f[n]] <= t.th[n] ? t.l[n] : t.r[n];
      sum += t.v[~n];
    }
    return sum / this.models.length;
  }
}

/* ---------- Wallet-Historie (Summen der letzten abgeschlossenen 12-Stunden-Abschnitte) ---------- */
const EMPTY = Object.freeze({ cN: 0, cA: 0, cD: 0, cR: 0, wn: 0, wq: 0, wh: 0 });
class History {
  // periods: älteste zuerst, je {wal: Map(user -> [nt, roi, hold, n, a, d]), cre: Map(creator -> [n, g, l])}
  constructor(periods = []) {
    this.idx = new Map(); this.cre = new Map(); this.periods = periods.length;
    const RECENT = 6; let cap = 1024, rows = new Float64Array(cap * 8), n = 0;
    periods.forEach((p, pi) => {
      const recent = pi >= periods.length - RECENT;
      for (const [u, v] of p.wal) {
        let i = this.idx.get(u);
        if (i === undefined) { i = n++; this.idx.set(u, i); if (n > cap) { cap *= 2; const r = new Float64Array(cap * 8); r.set(rows); rows = r; } }
        const o = i * 8;
        for (let k = 0; k < 6; k++) rows[o + k] += v[k];
        if (recent) { rows[o + 6] += v[3]; rows[o + 7] += v[5]; }
      }
      for (const [c, v] of p.cre) { const e = this.cre.get(c) || [0, 0, 0]; for (let k = 0; k < 3; k++) e[k] += v[k]; this.cre.set(c, e); }
    });
    this.rows = rows;
  }
  wallet(u) {
    const i = this.idx.get(u); if (i === undefined) return EMPTY;
    const r = this.rows, o = i * 8, nt = r[o], n = r[o + 3];
    return { cN: n, cA: r[o + 4] / (n + 20), cD: r[o + 5] / (n + 20), cR: r[o + 7] / (r[o + 6] + 10), wn: nt, wq: nt ? r[o + 1] / (nt + 3) : 0, wh: nt ? r[o + 2] / nt : 0 };
  }
  creator(c) { const e = this.cre.get(c); return e ? [e[0], e[1], e[2] / e[0]] : [0, 0, -1]; }
}

/* ---------- Zustand eines Coins ---------- */
class Token {
  constructor(mint, hist) {
    this.mint = mint; this.hist = hist; this.n = 0; this.tr = []; this.W = new Map(); this.H = [];
    Object.assign(this, { nb: 0, ns: 0, ub: 0, us: 0, bv: 0, sv: 0, top: 0, devb: 0, devs: 0, hi: 0, bundle: 0, bn: 0, early: 0, gwn: 0, gwv: 0, bw: 0,
      sumroi: 0, fresh: 0, hsum: 0, nm: 0, lam: 0, lam2: 0, same: 0, ath: 0, ca: 0, cx: -1, cnn: 0, cgood: 0, cgs: 0, lastdec: -999, lastvs: 0, pending: false, traded: false });
  }
  wal(u) { let w = this.W.get(u); if (!w) { w = { u, h: this.hist.wallet(u), bal: 0, cost: 0, amt: 0, bought: false, sold: false }; this.W.set(u, w); } return w; }

  // e: {slot,t,u,cr,b,s,k,vs,vt,rt,fb}  (SOL bzw. ganze Token)
  add(e) {
    if (!this.n) { this.t0 = e.t; this.s0 = e.slot; this.dev = e.cr; this.ath = e.t; this.cr = this.hist.creator(e.cr); }
    const w = this.wal(e.u), h = w.h, isDev = e.u === this.dev, prev = this.tr.length ? this.tr[this.tr.length - 1] : null;
    e.w = w; e.p = e.vs / e.vt; this.n++;
    if (e.p > this.hi) { this.hi = e.p; this.ath = e.t; }
    if (e.b) {
      this.nb++; this.bv += e.s;
      if (!w.bought) {
        w.bought = true; w.amt = 0; w.bal = 0; w.cost = 0; this.ub++; this.H.push(w);
        if (!isDev) {
          if (h.cN >= 5) { this.cnn++; this.ca += h.cA; if (h.cA > this.cx) this.cx = h.cA; if (h.cA > 0.02) { this.cgood++; this.cgs += e.s; } }
          if (h.wn > 0) { this.nm++; this.sumroi += h.wq; this.hsum += h.wh; if (h.wn >= 5 && h.wq > 0.15) { this.gwn++; this.gwv += e.s; } if (h.wn >= 5 && h.wq < -0.2) this.bw++; }
          else this.fresh++;
        }
      }
      w.amt += e.s; w.bal += e.k; w.cost += e.s;
      const la = Math.log(e.s + 1e-6); this.lam += la; this.lam2 += la * la;
      if (prev && Math.abs(prev.s - e.s) < 1e-3 * e.s) this.same++;
      if (w.amt > this.top) this.top = w.amt;
      if (isDev) this.devb += e.s;
      if (e.slot - this.s0 <= 1) { this.bundle += e.s; this.bn++; }
      if (e.t - this.t0 <= 10) this.early += e.s;
    } else {
      this.ns++; this.sv += e.s;
      if (w.bought && w.bal > 0) { const fr = Math.min(1, e.k / w.bal); w.cost *= 1 - fr; w.bal *= 1 - fr; }
      if (!w.sold) { w.sold = true; this.us++; }
      if (isDev) this.devs += e.s;
    }
    this.tr.push(e);
    if (this.tr.length > 8000) this.tr.splice(0, 4500); // Merkmale schauen höchstens 3000 Trades zurück
    e.trig = e.b && !isDev && h.cN >= 8 && (h.cA > 0.03 || h.cD > 0.06) && e.s >= 0.03;
  }

  // Soll nach dem letzten Trade entschieden werden? (gleiche Regeln wie im Training)
  due() {
    const e = this.tr[this.tr.length - 1], x = e.vs, age = e.t - this.t0;
    if (x < 31 || x > 104 || e.rt <= 0 || age > 14400) return false;
    if (!e.trig) {
      if (age < 2 || x < 33) return false;
      const gap = age < 120 ? 5 : age < 900 ? 15 : 60;
      if (e.t - this.lastdec < gap && Math.abs(x - this.lastvs) < 4) return false;
    }
    this.lastdec = e.t; this.lastvs = x; return true;
  }

  features(f) {
    const T = this.tr, i = T.length - 1, e = T[i], p = e.p, x = e.vs, age = e.t - this.t0, h = e.w.h, dev = this.dev;
    f.fill(0);
    let b5 = 0, s5 = 0, b15 = 0, s15 = 0, b60 = 0, s60 = 0, n15 = 0, n60 = 0, nb60 = 0, p5 = p, p60 = p, p300 = p, mx = p, mn = p, big = 0, gn = 0, gs = 0, nbg = 0;
    for (let j = i; j >= 0 && e.t - T[j].t <= 300 && i - j < 3000; j--) {
      const y = T[j], d = e.t - y.t, A = y.s;
      if (d <= 5) { p5 = y.p; if (y.b) b5 += A; else s5 += A; }
      if (d <= 15) { n15++; if (y.b) { b15 += A; if (A > big) big = A; } else s15 += A; }
      if (d <= 60) {
        n60++; p60 = y.p;
        if (y.w.h.wn >= 5 && y.w.h.wq > 0.15) { if (y.b) { gn += A; nbg++; } else gs += A; }
        if (y.b) { b60 += A; nb60++; } else s60 += A;
        if (y.p > mx) mx = y.p; if (y.p < mn) mn = y.p;
      }
      p300 = y.p;
    }
    const m1 = v => Math.max(v, 1);
    f[0] = x; f[1] = age; f[2] = this.nb; f[3] = this.ns; f[4] = this.ub; f[5] = this.us; f[6] = this.bv; f[7] = this.sv; f[8] = this.top / (this.bv + 1e-9);
    f[9] = this.devb; f[10] = this.devs; f[11] = p / this.hi; f[12] = this.bundle; f[13] = this.bn; f[14] = this.early; f[15] = this.gwn; f[16] = this.gwv; f[17] = this.bw;
    f[18] = this.sumroi / m1(this.nm); f[19] = this.fresh / m1(this.ub); f[20] = this.hsum / m1(this.nm);
    f[21] = b5; f[22] = s5; f[23] = b15; f[25] = b60; f[26] = s60; f[28] = n15; f[29] = n60; f[30] = nb60;
    f[31] = p / p5 - 1; f[33] = p / p60 - 1; f[34] = p / p300 - 1; f[35] = p / mx; f[36] = p / mn; f[37] = big;
    f[38] = this.bv / m1(this.ub); f[39] = (x - 30) / m1(age); f[40] = this.ub / m1(this.nb); f[45] = e.b ? e.s : -e.s; f[47] = (this.ub - this.us) / m1(this.ub);
    let tb = 0, t1 = 0, c_ = 0, nh = 0, inp = 0, sq = 0, gb = 0, dvb = 0, z1 = 0, z2 = -1, z3 = 0, z4 = 0, z5 = 0, z6 = 0, z7 = 0, z8 = 0;
    for (const w of this.H) {
      const g = w.h;
      if (w.bal > 1) {
        nh++; tb += w.bal; c_ += w.cost; sq += w.bal * w.bal; if (w.bal > t1) t1 = w.bal; if (w.bal * p > 1.3 * w.cost) inp++;
        if (g.wn >= 5 && g.wq > 0.15) gb += w.bal; if (w.u === dev) dvb = w.bal;
      }
      if (g.cN >= 5 && w.u !== dev) {
        z1 += g.cD; z4++; z3 += g.cR; z5 += g.cD * w.cost; z6 += w.cost; if (g.cD > z2) z2 = g.cD;
        if (g.cD > 0.05) { z7++; if (w.bal <= 1) z8++; }
      }
    }
    tb += 1e-9; const nb = m1(this.nb), ml = this.lam / nb;
    f[48] = nh; f[49] = t1 / tb; f[50] = Math.sqrt(sq) / tb; f[51] = tb * p / (c_ + 1e-3); f[52] = inp / m1(nh); f[53] = gb / tb; f[54] = dvb / tb;
    f[55] = gn; f[56] = gs; f[57] = nbg; f[58] = ml; f[59] = Math.sqrt(Math.max(this.lam2 / nb - ml * ml, 0)); f[60] = this.same / nb; f[61] = e.t - this.ath;
    f[65] = this.H.length / m1(age); f[68] = e.b ? h.cN : -1; f[69] = e.trig ? 1 : 0;
    f[70] = this.ca / m1(this.cnn); f[71] = this.cx; f[72] = this.cnn / m1(this.ub); f[73] = this.cgood; f[74] = this.cgs;
    let c15 = 0, w15 = 0, c60 = 0, w60 = 0, m15 = -1, g60 = 0, y1 = 0, y4 = 0, y2 = -1;
    for (let j = i; j >= 0 && e.t - T[j].t <= 60 && i - j < 1500; j--) {
      const y = T[j], g = y.w.h, d = e.t - y.t;
      if (y.b && g.cN >= 5 && y.u !== dev) {
        if (d <= 15) { c15 += g.cA; w15++; if (g.cA > m15) m15 = g.cA; }
        c60 += g.cA; w60++;
        if (d <= 30 && i - j < 1000) { y1 += g.cD; y4++; if (g.cD > y2) y2 = g.cD; }
      } else if (!y.b && g.cN >= 5 && g.cA > 0.02) g60++;
    }
    f[75] = c15 / m1(w15); f[76] = c60 / m1(w60); f[77] = m15; f[78] = g60; f[79] = this.cr[0]; f[80] = this.cr[1]; f[81] = this.cr[2];
    f[84] = e.b ? e.w.amt - e.s : -1; f[85] = e.slot - this.s0; f[86] = e.b ? h.cD : -1;
    f[89] = z1 / m1(z4); f[90] = z2; f[91] = z3 / m1(z4); f[92] = z5 / (z6 + 0.01); f[93] = z7; f[94] = z8; f[95] = y1 / m1(y4); f[96] = y2; f[97] = y4;
    return f;
  }
}

/* ---------- Bot: Signale, Papier-Orders, Ausstiege ---------- */
const DEFAULTS = {
  startSol: 2, sizeSol: 0.2, maxPct: 0.10, // je Trade höchstens 10 % des Kontos
  maxPos: 10, threshold: 0.04, latencySlots: 5, maxSlip: 0.20, takeProfit: 2.0, stopLoss: 0.5, maxHoldSec: 3600,
  curveExit: 108, txSol: 0.00075, minFeeBps: 125, maxDayLoss: 0.35,
  growPct: 0, growMax: 0.5, // Einsatz wächst mit dem Konto: mindestens sizeSol, sonst growPct vom Konto, höchstens growMax
  extraSlots: 0, failRate: 0, worseBuy: 0, worseSell: 0, // Zuschläge für Live-Bedingungen, in bot.js eingeschaltet
};
class Bot {
  constructor({ model, history, cfg = {}, onEvent = () => {}, trading = true }) {
    this.cfg = { ...DEFAULTS, ...cfg }; this.model = model; this.history = history; this.onEvent = onEvent; this.trading = trading;
    this.tokens = new Map(); this.slot = 0; this.t = 0; this.touched = new Set(); this.orders = []; this.f = new Float64Array(NF); this.f32 = new Float32Array(NF);
    this.acct = { cash: this.cfg.startSol, pos: [], trades: [], n: 0, wins: 0, fails: 0, realized: 0, fees: 0, peak: this.cfg.startSol, day: null, dayStart: this.cfg.startSol };
    this.stats = { trades: 0, decisions: 0, signals: 0 };
  }
  create(mint) { if (!this.tokens.has(mint)) this.tokens.set(mint, new Token(mint, this.history)); }
  has(mint) { return this.tokens.has(mint); }

  trade(e) { // e.mint muss per create() bekannt sein
    if (e.slot > this.slot) this.advance(e.slot);
    if (e.t > this.t) this.t = e.t;
    const tk = this.tokens.get(e.mint); if (!tk) return;
    tk.add(e); this.stats.trades++;
    if (e.trig) this.decide(tk); else this.touched.add(tk);
    this.checkExit(tk);
  }
  advance(slot) { // ein neuer Slot beginnt: offene Entscheidungen des alten Slots treffen, fällige Orders ausführen
    for (const tk of this.touched) if (!tk.tr[tk.tr.length - 1].trig) this.decide(tk);
    this.touched.clear(); this.slot = slot;
    if (this.orders.length) { const due = this.orders.filter(o => slot > o.slot + this.cfg.latencySlots); if (due.length) { this.orders = this.orders.filter(o => !due.includes(o)); for (const o of due) this.fill(o); } }
  }
  decide(tk) {
    if (!tk.due()) return;
    this.stats.decisions++;
    const e = tk.tr[tk.tr.length - 1]; tk.features(this.f); this.f32.set(this.f);
    if (this.probe) this.probe(tk, e, this.f32);
    if (tk.traded) return;
    const score = this.model.predict(this.f32); tk.score = score;
    if (score <= this.cfg.threshold) return;
    tk.traded = true; this.stats.signals++;
    const a = this.acct, day = Math.floor(e.t / 86400), eq = this.equity();
    if (a.day !== day) { a.day = day; a.dayStart = eq; }
    this.onEvent('signal', { mint: tk.mint, name: tk.name, score, t: e.t, price: e.p });
    if (!this.trading || a.pos.length + this.orders.filter(o => o.side === 'buy').length >= this.cfg.maxPos) return;
    if (eq < a.dayStart * (1 - this.cfg.maxDayLoss)) return; // Notbremse: heute genug verloren
    const c = this.cfg, sol = Math.min(Math.max(c.sizeSol, Math.min(c.growPct * eq, c.growMax)), eq * c.maxPct); if (sol < 0.02 || a.cash < sol + 0.01) return;
    this.orders.push({ side: 'buy', mint: tk.mint, sol, ref: e.p, slot: e.slot + this.extra(), score });
  }
  // letzter bekannter Pool-Zustand (nach einem Neustart aus der gespeicherten Position)
  state(tk, pos) { return (tk && tk.tr[tk.tr.length - 1]) || pos.st; }
  fee(e) { return Math.max(e.fb, this.cfg.minFeeBps) / 1e4; }
  fill(o) {
    const tk = this.tokens.get(o.mint), a = this.acct, c = this.cfg; if (!tk && !o.pos) return; const e = this.state(tk, o.pos), fee = this.fee(e);
    if (o.side === 'buy') {
      if (Math.random() < c.failRate || e.rt <= 0 || e.vs > 112 || e.p / o.ref > 1 + c.maxSlip) { a.cash -= c.txSol; a.realized -= c.txSol; a.fails++; this.onEvent('fail', { mint: o.mint, name: tk.name, t: this.t }); return; }
      const inn = o.sol / (1 + fee), tok = (e.vt - e.vs * e.vt / (e.vs + inn)) * (1 - c.worseBuy);
      a.cash -= o.sol + c.txSol; a.fees += o.sol - inn + c.txSol;
      const pos = { mint: o.mint, name: tk.name || '', sol: o.sol, tok, p0: e.p, t: this.t, score: o.score, last: e.p, st: { vs: e.vs, vt: e.vt, rt: e.rt, fb: e.fb, p: e.p } };
      a.pos.push(pos); this.onEvent('buy', pos);
    } else {
      const pos = o.pos, i = a.pos.indexOf(pos); if (i < 0) return;
      let gross = (e.vs - e.vs * e.vt / (e.vt + pos.tok)) * (1 - c.worseSell); if (e.rt <= 0) gross *= 0.9; // Coin schon graduiert: vorsichtiger Abschlag
      const net = gross * (1 - fee) - c.txSol, pnl = net - pos.sol - c.txSol;
      a.pos.splice(i, 1); a.cash += net; a.realized += pnl; a.fees += gross * fee + c.txSol; a.n++; if (pnl > 0) a.wins++;
      const eq = this.equity(); if (eq > a.peak) a.peak = eq;
      const tr = { mint: pos.mint, name: pos.name, sol: pos.sol, pnl, ret: pnl / pos.sol, t0: pos.t, t1: this.t, why: o.why, score: pos.score };
      a.trades.push(tr); if (a.trades.length > 5000) a.trades.splice(0, 1000); this.onEvent('sell', tr);
    }
  }
  sell(pos, why, slot) { if (pos.selling) return; pos.selling = true; this.orders.push({ side: 'sell', mint: pos.mint, pos, why, slot: slot + this.extra() }); }
  extra() { return Math.floor(Math.random() * this.cfg.extraSlots); }
  checkExit(tk) {
    if (!tk.traded) return; const e = tk.tr[tk.tr.length - 1], c = this.cfg;
    for (const pos of this.acct.pos) if (pos.mint === tk.mint) {
      pos.last = e.p; pos.st = { vs: e.vs, vt: e.vt, rt: e.rt, fb: e.fb, p: e.p }; const r = e.p / pos.p0;
      const why = e.rt <= 0 || e.vs >= c.curveExit ? 'Graduation' : r >= 1 + c.takeProfit ? 'Gewinnziel' : r <= 1 - c.stopLoss ? 'Stop' : null;
      if (why) this.sell(pos, why, e.slot);
    }
  }
  timeouts() { for (const pos of this.acct.pos) if (this.t - pos.t > this.cfg.maxHoldSec) this.sell(pos, 'Zeit', this.slot); }
  equity() { // Kontowert, offene Positionen zum aktuellen Verkaufserlös
    let v = this.acct.cash;
    for (const p of this.acct.pos) { const e = this.state(this.tokens.get(p.mint), p); v += (e.vs - e.vs * e.vt / (e.vt + p.tok)) * (1 - this.fee(e)); }
    return v;
  }
  prune() { // alte Coins vergessen
    const held = new Set(this.acct.pos.map(p => p.mint)); for (const o of this.orders) held.add(o.mint);
    for (const [m, tk] of this.tokens) { const last = tk.tr.length ? tk.tr[tk.tr.length - 1].t : tk.born || this.t; if (!held.has(m) && (this.t - last > 3600 || (tk.t0 && this.t - tk.t0 > 18000))) this.tokens.delete(m); }
  }
}
module.exports = { Model, History, Token, Bot, NF, DROP, DEFAULTS };

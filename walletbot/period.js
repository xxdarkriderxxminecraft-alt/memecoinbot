// Auswertung eines abgeschlossenen Abschnitts (12 Std.): Wie gut war es, jeder Wallet mit 2 s Verzögerung zu folgen?
'use strict';
const LAT = 5;
// rows: Array von {mint,u,cr,slot,ti,t,b,s,k,vs,vt,rt}; Ergebnis {wal: Map(user->[nt,roi,hold,n,a,d]), cre: Map(creator->[n,g,l])}
function analyse(rows, out = { wal: new Map(), cre: new Map() }) {
  const by = new Map(); for (const r of rows) { const a = by.get(r.mint); if (a) a.push(r); else by.set(r.mint, [r]); }
  const W = u => { let v = out.wal.get(u); if (!v) out.wal.set(u, v = [0, 0, 0, 0, 0, 0]); return v; };
  for (const T of by.values()) {
    T.sort((a, b) => a.slot - b.slot || a.ti - b.ti);
    const n = T.length, dev = T[0].cr, last = T[n - 1], lp = last.vs / last.vt;
    // 1) eigener Gewinn jeder Wallet
    const P = new Map(); let mx = 0;
    for (const e of T) {
      if (e.vs > mx) mx = e.vs;
      let w = P.get(e.u); if (!w) P.set(e.u, w = { b: 0, s: 0, k: 0, fb: null, ls: null, dev: false, first: true });
      if (e.b) { w.b += e.s; w.k += e.k; if (w.fb === null || e.t < w.fb) w.fb = e.t; } else { w.s += e.s; w.k -= e.k; if (w.ls === null || e.t > w.ls) w.ls = e.t; }
      if (e.u === e.cr) w.dev = true;
    }
    for (const [u, w] of P) if (w.b > 0.02 && !w.dev) {
      const pnl = w.s * 0.9875 + Math.max(w.k, 0) * lp * 0.9 - w.b * 1.0125, v = W(u);
      v[0]++; v[1] += Math.min(Math.max(pnl / w.b, -1), 3); v[2] += w.ls === null || w.fb === null ? 3600 : w.ls - w.fb;
    }
    // 2) was ein Nachkäufer verdient hätte
    for (let i = 0; i < n; i++) {
      const e = T[i]; if (!e.b) continue; const w = P.get(e.u); if (!w.first) continue; w.first = false;
      if (e.u === dev || e.s < 0.03 || e.vs < 31 || e.vs > 108) continue;
      let k = i; while (k + 1 < n && T[k + 1].slot <= e.slot + LAT) k++;
      if (T[k].rt <= 0) continue;
      const p0 = T[k].vs / T[k].vt * 1.03, te = e.t + 2; let a = NaN, d = NaN, lastp = T[k].vs / T[k].vt, r = k;
      for (;;) {
        r++;
        if (r >= n || T[r].t > te + 1200) { if (isNaN(a)) a = lastp / p0 - 1; if (isNaN(d)) d = lastp / p0 - 1; break; }
        const x = T[r].vs / T[r].vt;
        if (isNaN(a) && T[r].t > te + 300) a = lastp / p0 - 1;
        lastp = x;
        if (isNaN(a) && (x >= 1.4 * p0 || x <= 0.75 * p0)) a = x / p0 - 1;
        if (isNaN(d) && (x >= 2 * p0 || x <= 0.7 * p0 || T[r].vs >= 108)) d = Math.min(x / p0 - 1, 1.2);
        if (!isNaN(a) && !isNaN(d) && T[r].t > te + 60) break;
      }
      const v = W(e.u); v[3]++; v[4] += a; v[5] += d;
    }
    const c = out.cre.get(dev) || [0, 0, 0]; c[0]++; if (mx > 110) c[1]++; c[2] += Math.log(Math.max(mx, 30) / 30); out.cre.set(dev, c);
  }
  return out;
}
module.exports = { analyse };

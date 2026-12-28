// Live-Daten: alle Trades von pump.fun direkt aus den Solana-Logs (kostenlos, nur lesend)
'use strict';
const { connect } = require('./rohws.js');
const PROGRAM = '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P';
const TRADE = Buffer.from('bddb7fd34ee661ee', 'hex'), CREATE = Buffer.from('1b72a94ddeeb6376', 'hex');
const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58(buf) { let x = BigInt('0x' + buf.toString('hex')), s = ''; while (x > 0n) { s = A[Number(x % 58n)] + s; x /= 58n; } for (const c of buf) { if (c) break; s = '1' + s; } return s; }
const id = (b, o) => b.readUIntBE(o, 6); // erste 48 Bit der Adresse als Zahl (spart Speicher)
const u64 = (b, o) => Number(b.readBigUInt64LE(o));

function parse(line) { // "Program data: ..." -> Ereignis oder null
  const b = Buffer.from(line, 'base64'); if (b.length < 16) return null;
  const d = b.subarray(0, 8);
  if (d.equals(TRADE)) {
    if (b.length < 233) return null; let o = 8;
    const e = { kind: 'trade', mintB: b.subarray(o, o + 32), mint: id(b, o) }; o += 32;
    e.s = u64(b, o) / 1e9; o += 8; e.k = u64(b, o) / 1e6; o += 8; e.b = b[o] === 1; o += 1; e.u = id(b, o); o += 32; e.t = Number(b.readBigInt64LE(o)); o += 8;
    e.vs = u64(b, o) / 1e9; o += 8; e.vt = u64(b, o) / 1e6; o += 8; o += 8; e.rt = u64(b, o) / 1e6; o += 8; o += 32; // real_sol, fee_recipient übersprungen
    e.fb = u64(b, o); o += 16; e.cr = id(b, o); o += 32; e.fb += u64(b, o); o += 16;
    // track_volume, 3x u64, i64, dann ix_name
    o += 1 + 24 + 8; if (b.length >= o + 4) { const n = b.readUInt32LE(o); if (n < 64 && b.length >= o + 4 + n) e.ix = b.toString('utf8', o + 4, o + 4 + n); }
    return e;
  }
  if (d.equals(CREATE)) {
    let o = 8; const str = () => { const n = b.readUInt32LE(o); o += 4; const s = b.toString('utf8', o, o + n); o += n; return s; };
    try {
      const e = { kind: 'create', name: str(), symbol: str(), uri: str() }; e.mintB = b.subarray(o, o + 32); e.mint = id(b, o); o += 32 * 4; // mint, curve, user, creator
      e.t = Number(b.readBigInt64LE(o)); o += 8; o += 8; e.vs = u64(b, o) / 1e9; o += 8; o += 16; o += 32; e.mayhem = b.length > o && b[o] === 1; return e;
    } catch (x) { return null; }
  }
  return null;
}

// Eine Adresse führt, die andere läuft als Reserve mit und merkt sich die letzten 15 s.
// Bricht die führende ab, übernimmt die Reserve und liefert zuerst nach, was gefehlt hat. So bleibt die Reihenfolge sauber.
class Feed {
  constructor(sources, { onEvent, onStatus, onGap }) {
    this.lines = sources.map(q => { if (typeof q === 'string') { const u = new URL(q); q = { name: u.host, host: u.host, path: u.pathname + u.search }; } return { q, host: q.name, ip: q.ip, wait: 1000, last: 0, up: false, buf: [], state: 'wartet' }; });
    this.main = null; this.onEvent = onEvent; this.onStatus = onStatus; this.onGap = onGap; this.seen = new Set(); this.old = new Set(); this.bytes = 0; this.lastAny = 0; this.stopped = false; this.drops = 0; this.switches = 0;
  }
  start() { this.lines.forEach((l, i) => setTimeout(() => this.open(l), i * 6000)); } // versetzt, damit nicht alle Leitungen gleichzeitig abreißen
  live() { return this.lines.filter(l => l.up).length; }
  async locate(l) { // Adresse des Knotens in der gewünschten Region, höchstens stündlich neu abfragen
    if (!l.q.netz || Date.now() - (l.asked || 0) < 3600000) return; l.asked = Date.now();
    try { const r = await fetch(`https://dns.google/resolve?name=${l.q.host}&type=A&edns_client_subnet=${l.q.netz}`, { signal: AbortSignal.timeout(4000) }); const a = ((await r.json()).Answer || []).find(x => x.type === 1); if (a) l.ip = a.data; } catch (e) {}
  }
  async open(l) {
    if (this.stopped) return;
    const run = l.run = {}, mine = () => l.run === run; l.open = false; l.state = 'verbindet'; await this.locate(l); if (!mine() || this.stopped) return;
    l.last = Date.now();
    l.ws = connect(l.q.host, 0, { ip: l.ip, path: l.q.path, onEnd: w => { if (mine()) this.again(l, w); },
      onOpen: send => { l.open = true; l.last = Date.now(); send(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'logsSubscribe', params: [{ mentions: [PROGRAM] }, { commitment: 'processed' }] })); },
      onMessage: text => {
        if (!mine()) return; const now = Date.now(); this.bytes += text.length; let j; try { j = JSON.parse(text); } catch (e) { return; }
        if (j.error) return this.again(l, j.error.message);
        if (j.result !== undefined) return;
        const v = j.params && j.params.result; if (!v || !v.value) return; l.last = now;
        if (!l.up) { l.up = true; l.state = 'verbunden'; l.wait = 1000; l.buf = []; l.since = now; this.onStatus('verbunden', l.host); if (!this.main) this.lead(l); }
        if (v.value.err) return;
        const ev = []; for (const x of v.value.logs) if (x.startsWith('Program data: ')) { const e = parse(x.slice(14)); if (e) ev.push(e); }
        if (!ev.length) return; const it = { sig: v.value.signature, slot: v.context.slot, ev, now };
        if (this.main === l) return this.emit(it);
        l.buf.push(it); if (l.buf.length > 200 && now - l.buf[0].now > 15000) l.buf = l.buf.filter(b => now - b.now < 15000);
        if (this.main && now - this.main.last > 1200) this.lead(l); // führende Leitung stockt
      } });
    clearInterval(l.dog); l.dog = setInterval(() => { // es kommen dutzende Meldungen pro Sekunde, 3 s Stille heißt: Leitung hängt
      if (Date.now() - l.last > (l.up ? 3000 : l.open ? 15000 : 10000)) this.again(l, l.up ? 'verstummt' : l.open ? 'angemeldet, aber keine Daten' : 'keine Antwort');
    }, 1000);
  }
  emit(it) {
    const { sig } = it; if (this.seen.has(sig) || this.old.has(sig)) return; this.seen.add(sig); if (this.seen.size > 50000) { this.old = this.seen; this.seen = new Set(); }
    this.lastAny = it.now; for (const e of it.ev) this.onEvent(e, it.slot);
  }
  lead(l) { // l übernimmt; Lücke nur, wenn die Reserve erst nach dem letzten verarbeiteten Trade verbunden war
    this.main = l; this.switches++; if (l.since > this.lastAny - 1500) this.onGap(); const b = l.buf; l.buf = []; for (const it of b) this.emit(it);
  }
  again(l, why) { clearInterval(l.dog); l.run = null; if (l.ws) l.ws.close(); l.ws = null; if (l.up) this.drops++; l.up = false; l.buf = []; if (this.main === l) { this.main = null; const r = this.lines.filter(x => x.up).sort((x, y) => x.since - y.since)[0]; if (r) this.lead(r); } if (this.stopped) return; l.state = why; this.onStatus(why + ', neuer Versuch', l.host); setTimeout(() => this.open(l), l.wait); l.wait = Math.min(l.wait * 2, 30000); }
  stop() { this.stopped = true; for (const l of this.lines) { clearInterval(l.dog); l.run = null; if (l.ws) l.ws.close(); } }
}
module.exports = { Feed, parse, b58, PROGRAM };

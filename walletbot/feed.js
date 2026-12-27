// Live-Daten: alle Trades von pump.fun direkt aus den Solana-Logs (kostenlos, nur lesend)
'use strict';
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

class Feed {
  constructor(urls, { onEvent, onStatus }) { this.urls = urls; this.i = 0; this.onEvent = onEvent; this.onStatus = onStatus; this.seen = new Set(); this.old = new Set(); this.bytes = 0; this.wait = 1000; this.last = 0; this.stopped = false; this.truncated = 0; }
  start() {
    const url = this.urls[this.i % this.urls.length]; let ws;
    try { ws = new WebSocket(url); } catch (e) { return this.again('Adresse ungültig'); }
    this.ws = ws; this.last = Date.now(); const host = new URL(url).host;
    ws.onopen = () => { ws.send(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'logsSubscribe', params: [{ mentions: [PROGRAM] }, { commitment: 'processed' }] })); this.onStatus('verbunden', host); };
    ws.onmessage = m => {
      this.last = Date.now(); this.bytes += m.data.length; let j; try { j = JSON.parse(m.data); } catch (e) { return; }
      if (j.error) { this.onStatus('Fehler: ' + j.error.message, host); return ws.close(); }
      if (j.result !== undefined) return;
      const v = j.params && j.params.result; if (!v || v.value.err) return; this.wait = 1000;
      const sig = v.value.signature; if (this.seen.has(sig) || this.old.has(sig)) return; this.seen.add(sig); if (this.seen.size > 50000) { this.old = this.seen; this.seen = new Set(); }
      for (const l of v.value.logs) { if (l.startsWith('Program data: ')) { const e = parse(l.slice(14)); if (e) this.onEvent(e, v.context.slot); } else if (l === 'Log truncated') this.truncated++; }
    };
    ws.onclose = () => { if (this.ws === ws) this.again('getrennt'); };
    ws.onerror = () => {};
    clearInterval(this.dog); this.dog = setInterval(() => { if (Date.now() - this.last > 20000) { this.onStatus('keine Daten seit 20 s', host); try { ws.close(); } catch (e) {} if (this.ws === ws) this.again('Zeitüberschreitung'); } }, 5000);
  }
  again(why) { clearInterval(this.dog); this.ws = null; if (this.stopped) return; this.i++; this.onStatus(why + ', neuer Versuch', ''); setTimeout(() => this.start(), this.wait); this.wait = Math.min(this.wait * 2, 30000); }
  stop() { this.stopped = true; clearInterval(this.dog); if (this.ws) this.ws.close(); }
}
module.exports = { Feed, parse, b58, PROGRAM };

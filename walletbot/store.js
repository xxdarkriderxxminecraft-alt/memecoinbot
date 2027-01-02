// Speicherung: Trades des laufenden 12-Stunden-Abschnitts und fertige Wallet-Auswertungen
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const PERIOD = 43200, COLS = 13;
const f64 = f => { const b = fs.readFileSync(f), n = Math.floor(b.length / 8); return new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + n * 8)); };

class Recorder {
  constructor(dir) { this.dir = dir; this.buf = []; this.seq = 0; fs.mkdirSync(path.join(dir, 'roh'), { recursive: true }); fs.mkdirSync(path.join(dir, 'historie'), { recursive: true }); }
  raw(p) { return path.join(this.dir, 'roh', p + '.f64'); }
  add(e) { this.buf.push(e.mint, e.u, e.cr, e.slot, this.seq++, e.t, e.b ? 1 : 0, e.s, e.k, e.vs, e.vt, e.rt, e.fb); }
  flush(p) { if (!this.buf.length) return; const a = Float64Array.from(this.buf); this.buf = []; fs.appendFileSync(this.raw(p), Buffer.from(a.buffer)); }
}
const minutesFile = (dir, p) => path.join(dir, 'historie', p + '.json');
function analysePeriod(dir, p, minutes) { // in eigenem Thread, damit der Handel weiterläuft
  return new Promise((ok, bad) => { const w = new Worker(__filename, { workerData: { dir, p, minutes } }); w.on('message', ok); w.on('error', bad); w.on('exit', c => c && bad(new Error('Auswertung abgebrochen (' + c + ')'))); });
}
async function archive(dir, p, raw) { // Rohdaten gepackt aufheben (letzte 20 Tage), um das Modell später neu zu trainieren
  const a = path.join(dir, 'archiv'); fs.mkdirSync(a, { recursive: true });
  await require('stream/promises').pipeline(fs.createReadStream(raw), require('zlib').createGzip({ level: 6 }), fs.createWriteStream(path.join(a, p + '.f64.gz')));
  for (const f of fs.readdirSync(a).sort((x, y) => parseInt(x) - parseInt(y)).slice(0, -40)) fs.unlinkSync(path.join(a, f));
}
// Zeilen [Schlüssel, [Werte]] erst beim Durchlaufen lesen: alle Abschnitte gleichzeitig im Speicher brauchten über 100 MB
const rows = (file, n) => ({ *[Symbol.iterator]() { const a = f64(file); for (let i = 0; i < a.length; i += n) yield [a[i], a.subarray(i + 1, i + n)]; } });
function loadHistory(dir, now) { // letzte 10 Abschnitte, höchstens 7 Tage alt
  const h = path.join(dir, 'historie'), cur = Math.floor(now / PERIOD); if (!fs.existsSync(h)) return { periods: [], hours: 0 };
  const ids = fs.readdirSync(h).filter(f => f.endsWith('.json')).map(f => +f.slice(0, -5)).filter(p => p < cur && p >= cur - 14).sort((a, b) => a - b).slice(-10);
  let minutes = 0; const periods = ids.map(p => {
    minutes += JSON.parse(fs.readFileSync(minutesFile(dir, p))).minutes;
    return { wal: rows(path.join(h, p + '.w'), 7), cre: rows(path.join(h, p + '.c'), 4) };
  });
  return { periods, hours: minutes / 60 };
}
if (!isMainThread && workerData && workerData.p !== undefined) {
  const { analyse } = require('./period.js'), { dir, p, minutes } = workerData, raw = path.join(dir, 'roh', p + '.f64'), h = path.join(dir, 'historie');
  const T = f64(raw), out = { wal: new Map(), cre: new Map() }, B = 16;
  for (let b = 0; b < B; b++) { // in Portionen, damit wenig Arbeitsspeicher reicht
    const rows = []; for (let i = 0; i + COLS <= T.length; i += COLS) if (T[i] % B === b) rows.push({ mint: T[i], u: T[i + 1], cr: T[i + 2], slot: T[i + 3], ti: T[i + 4], t: T[i + 5], b: T[i + 6] === 1, s: T[i + 7], k: T[i + 8], vs: T[i + 9], vt: T[i + 10], rt: T[i + 11] });
    analyse(rows, out);
  }
  const w = []; for (const [u, v] of out.wal) w.push(u, ...v); const c = []; for (const [u, v] of out.cre) c.push(u, ...v);
  fs.writeFileSync(path.join(h, p + '.w'), Buffer.from(Float64Array.from(w).buffer)); fs.writeFileSync(path.join(h, p + '.c'), Buffer.from(Float64Array.from(c).buffer));
  fs.writeFileSync(minutesFile(dir, p), JSON.stringify({ minutes, trades: T.length / COLS, wallets: out.wal.size }));
  archive(dir, p, raw).catch(e => console.log('Archiv: ' + e.message)).then(() => { fs.rmSync(raw, { force: true }); parentPort.postMessage({ trades: T.length / COLS, wallets: out.wal.size }); });
}
module.exports = { Recorder, analysePeriod, loadHistory, PERIOD };

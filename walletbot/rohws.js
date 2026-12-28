// Kleiner WebSocket-Empfänger ohne Bibliothek: kann einen bestimmten Knoten (IP) ansprechen, was der eingebaute WebSocket nicht kann
'use strict';
const tls = require('tls'), net = require('net'), http = require('http'), crypto = require('crypto'), zlib = require('zlib');
const TAIL = Buffer.from([0, 0, 255, 255]);
function frame(op, data) { // Nachrichten vom Client müssen maskiert sein
  const n = data.length, m = crypto.randomBytes(4), h = n < 126 ? Buffer.from([0x80 | op, 0x80 | n]) : Buffer.from([0x80 | op, 0xfe, n >> 8, n & 255]);
  const d = Buffer.from(data); for (let i = 0; i < n; i++) d[i] ^= m[i & 3]; return Buffer.concat([h, m, d]);
}
function connect(host, family, { onOpen, onMessage, onEnd, ip, path = '/', onHead = () => {} }) {
  let s, open = false, zip = false, buf = Buffer.alloc(0), parts = [], ended = false; const end = w => { if (!ended) { ended = true; onEnd(w); } if (s) s.destroy(); };
  const go = socket => {
    if (ended) return; s = tls.connect({ host: ip || host, port: 443, servername: host, family, socket, ALPNProtocols: ['http/1.1'] }, () => s.write(`GET ${path} HTTP/1.1\r\nHost: ${host}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${crypto.randomBytes(16).toString('base64')}\r\nSec-WebSocket-Extensions: permessage-deflate; server_no_context_takeover; client_no_context_takeover\r\n\r\n`));
    s.on('error', e => end(e.code || e.message)); s.on('close', () => end('Verbindung beendet'));
    s.on('data', c => { if (ended) return;
      buf = Buffer.concat([buf, c]);
      if (!open) { const i = buf.indexOf('\r\n\r\n'); if (i < 0) return; onHead(buf.toString('latin1', 0, i)); const st = buf.toString('latin1', 0, 12).split(' ')[1]; if (st !== '101') return end('HTTP ' + st); open = true; buf = buf.subarray(i + 4); onOpen(t => s.write(frame(1, Buffer.from(t)))); }
      for (;;) {
        if (buf.length < 2) return; let n = buf[1] & 127, o = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10; }
        if (buf.length < o + n) return; if (buf[0] & 64) zip = true; const op = buf[0] & 15, fin = buf[0] & 128, d = buf.subarray(o, o + n); buf = buf.subarray(o + n);
        if (op === 8) return end('Ende ' + (n >= 2 ? d.readUInt16BE(0) + ' ' + d.toString('utf8', 2) : '')); if (op === 9) { s.write(frame(10, d)); continue; } if (op > 2) continue;
        parts.push(Buffer.from(d)); if (fin) { let m = parts.length > 1 ? Buffer.concat(parts) : parts[0]; parts = []; if (zip) { zip = false; try { m = zlib.inflateRawSync(Buffer.concat([m, TAIL]), { finishFlush: zlib.constants.Z_SYNC_FLUSH }); } catch (e) { return end('Kompression: ' + e.message); } } onMessage(m.toString()); if (ended) return; }
      }
    });
  };
  if (process.env.HTTPS_PROXY) { const p = new URL(process.env.HTTPS_PROXY); http.request({ host: p.hostname, port: p.port, method: 'CONNECT', path: host + ':443', headers: p.username ? { 'Proxy-Authorization': 'Basic ' + Buffer.from(decodeURIComponent(p.username) + ':' + decodeURIComponent(p.password)).toString('base64') } : {} }).on('connect', (r, k) => r.statusCode === 200 ? go(k) : end('Proxy ' + r.statusCode)).on('error', e => end(e.message)).end(); } else go();
  return { send: t => s && s.write(frame(1, Buffer.from(t))), close: () => { ended = true; if (s) s.destroy(); } };
}
module.exports = { connect };

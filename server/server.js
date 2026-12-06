#!/usr/bin/env node
// Tiefsee Terminal Server: lässt den Demo-Bot rund um die Uhr laufen und liefert die Oberfläche aus.
// Nur Demo-Geld: keine Wallet, keine Keys für Geld, keine echten Orders.
'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),vm=require('vm'),zlib=require('zlib'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..');
const DATA=process.env.TS_DATA||path.join(ROOT,'data');
fs.mkdirSync(DATA,{recursive:true});
const cfgFile=path.join(DATA,'config.json');
let cfg={};try{cfg=JSON.parse(fs.readFileSync(cfgFile,'utf8'))}catch(e){}
const PASSWORD=process.env.TS_PASSWORD||cfg.password||'';
const PORT=+(process.env.TS_PORT||cfg.port||8080);
const HOST=process.env.TS_HOST||cfg.host||'127.0.0.1';
if(!PASSWORD){console.error('Kein Passwort gesetzt (data/config.json oder TS_PASSWORD). Abbruch.');process.exit(1)}

// localStorage-Ersatz: alles landet in data/store.json
const storeFile=path.join(DATA,'store.json');
let mem={};try{mem=JSON.parse(fs.readFileSync(storeFile,'utf8'))}catch(e){}
let dirtyStore=false;
const flush=()=>{if(!dirtyStore)return;dirtyStore=false;const tmp=storeFile+'.tmp';fs.writeFileSync(tmp,JSON.stringify(mem));fs.renameSync(tmp,storeFile)};
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=String(v);dirtyStore=true},removeItem:k=>{delete mem[k];dirtyStore=true}}});
setInterval(()=>{try{flush()}catch(e){console.error('Speichern fehlgeschlagen',e)}},5000);

// Mehrere Bots: jeder Prozess hat eigenen Datenordner (TS_DATA), Port, Namen und eigene tuning-Datei
globalThis.TS_NAME=process.env.TS_NAME||'A';
const TUNING=path.join(ROOT,process.env.TS_TUNING||'tuning.json');
// Gemeinsamer Cache für RugCheck-Berichte (10 Min.), damit mehrere Bots die API nicht mehrfach abfragen
{const CACHE=path.join(ROOT,'data','cache');try{fs.mkdirSync(CACHE,{recursive:true})}catch(e){}
 const realFetch=globalThis.fetch;
 globalThis.fetch=async(url,opt)=>{const u=String(url);
  if(!/rugcheck\.xyz/.test(u))return realFetch(url,opt);
  const f=path.join(CACHE,'rc_'+crypto.createHash('sha1').update(u).digest('hex')+'.json');
  try{const st=fs.statSync(f);if(Date.now()-st.mtimeMs<600000)return new Response(fs.readFileSync(f,'utf8'),{status:200,headers:{'content-type':'application/json'}})}catch(e){}
  const r=await realFetch(url,opt);
  if(r.ok){const t=await r.text();try{fs.writeFileSync(f+'.'+process.pid,t);fs.renameSync(f+'.'+process.pid,f)}catch(e){}return new Response(t,{status:200,headers:{'content-type':'application/json'}})}
  return r}}

// Engine + API im selben Gültigkeitsbereich ausführen
const src=fs.readFileSync(path.join(ROOT,'engine.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'api.js'),'utf8');
vm.runInThisContext(src,{filename:'engine+api.js'});
const API=globalThis.API;
const SIM=process.env.TS_SIM==='1';
vm.runInThisContext('startEngine('+JSON.stringify({server:true,sim:SIM,forceLive:!SIM})+')').then(l=>console.log('Engine läuft, Modus:',l?'live':'simulation'));

// Statusbericht alle 60 s nach data/status.json (wird per Timer ins GitHub-Repo, Zweig "status", geschoben)
setInterval(()=>{try{const f=path.join(DATA,'status.json');fs.writeFileSync(f+'.tmp',JSON.stringify(API.status(),null,1));fs.renameSync(f+'.tmp',f)}catch(e){console.error('Status fehlgeschlagen',e)}},60000);

// Einstellungen aus dem Repo (tuning.json): neue Version wird einmal übernommen, danach gilt wieder die Oberfläche
try{const tf=TUNING;if(fs.existsSync(tf)){const tu=JSON.parse(fs.readFileSync(tf,'utf8'));
  vm.runInThisContext('(tu=>{if((store.get("tuning_v",0))<tu.v){let n=0;for(const k in tu.set||{})if(k in DEF&&typeof tu.set[k]==="number"){S[k]=tu.set[k];n++}store.set("set",S);store.set("tuning_v",tu.v);if(typeof tu.bot==="boolean"){ST.bot=tu.bot;store.set("bot",tu.bot);log("Bot per Update "+(tu.bot?"eingeschaltet":"ausgeschaltet")+".")}if(tu.reset){Object.assign(ST,{cash:S.startSol,pos:[],trades:[],realized:0,feesPaid:0,slipCost:0,wins:0,losses:0});ST.seen.clear();store.set("acct",null);log("Demo-Konto zurückgesetzt auf "+S.startSol+" SOL.")}log("Update: "+n+" Einstellungen angepasst"+(tu.note?" ("+tu.note+")":"")+".")}})')(tu)}}catch(e){console.error('tuning.json',e)}

const stop=()=>{try{API.save();flush()}catch(e){}process.exit(0)};
process.on('SIGTERM',stop);process.on('SIGINT',stop);
process.on('unhandledRejection',e=>console.error('unhandledRejection',e));
process.on('uncaughtException',e=>console.error('uncaughtException',e));

// HTTP mit Passwortschutz
const pwHash=crypto.createHash('sha256').update(PASSWORD).digest();
const fails=new Map(); // Bremse gegen Passwort-Raten: 10 Fehlversuche, dann 10 Minuten Sperre
function authed(req){
  const ra=req.socket.remoteAddress,ip=(ra==='127.0.0.1'||ra==='::1'||ra==='::ffff:127.0.0.1')&&req.headers['x-forwarded-for']?req.headers['x-forwarded-for'].split(',').pop().trim():ra,f=fails.get(ip);
  if(f&&f.n>=10&&Date.now()-f.t<10*60000)return 'locked';
  const h=req.headers.authorization||'';if(!h.startsWith('Basic '))return false;
  const dec=Buffer.from(h.slice(6),'base64').toString();const pw=dec.slice(dec.indexOf(':')+1);
  const ok=crypto.timingSafeEqual(crypto.createHash('sha256').update(pw).digest(),pwHash);
  if(!ok){const g=f&&Date.now()-f.t<10*60000?f:{n:0,t:0};g.n++;g.t=Date.now();fails.set(ip,g)}else fails.delete(ip);
  return ok;
}
const STATIC={'/':'index.html','/index.html':'index.html','/engine.js':'engine.js'};
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8'};
function send(req,res,code,body,type){
  const head={'content-type':type||'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
  let buf=Buffer.isBuffer(body)?body:Buffer.from(typeof body==='string'?body:JSON.stringify(body));
  if(buf.length>1024&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){buf=zlib.gzipSync(buf);head['content-encoding']='gzip'}
  head['content-length']=buf.length;res.writeHead(code,head);res.end(buf);
}
const ACTIONS=new Set(['buy','sell','bot','set','defaults','reset','helius']);
http.createServer((req,res)=>{
  const a=authed(req);
  if(a==='locked')return send(req,res,429,{err:'Zu viele Fehlversuche, warte 10 Minuten'});
  if(!a){res.writeHead(401,{'www-authenticate':'Basic realm="Tiefsee Terminal", charset="UTF-8"','content-type':'text/plain; charset=utf-8'});return res.end('Passwort nötig')}
  const u=new URL(req.url,'http://x');
  if(req.method==='GET'&&STATIC[u.pathname]){const f=STATIC[u.pathname];return send(req,res,200,fs.readFileSync(path.join(ROOT,f)),TYPES[path.extname(f)])}
  if(req.method==='GET'&&u.pathname==='/api/state'){try{return send(req,res,200,API.state(u.searchParams))}catch(e){console.error(e);return send(req,res,500,{err:'Fehler'})}}
  const m=u.pathname.match(/^\/api\/([a-z]+)$/);
  if(req.method==='POST'&&m&&ACTIONS.has(m[1])){
    let body='';req.on('data',d=>{body+=d;if(body.length>10000)req.destroy()});
    req.on('end',()=>{let b={};try{b=JSON.parse(body||'{}')}catch(e){return send(req,res,400,{err:'Ungültige Daten'})}
      try{send(req,res,200,API[m[1]](b))}catch(e){console.error(e);send(req,res,500,{err:'Fehler'})}});
    return;
  }
  send(req,res,404,{err:'Nicht gefunden'});
}).on('error',e=>{console.error('Server-Fehler:',e.message);process.exit(1)}).listen(PORT,HOST,()=>console.log('Tiefsee Terminal läuft auf http://'+HOST+':'+PORT));

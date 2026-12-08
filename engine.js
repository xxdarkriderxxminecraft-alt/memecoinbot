/* Tiefsee Terminal: Bot-Engine. Läuft im Browser (lokal) und auf dem Server (Node). Nur Demo-Geld. */
const $=s=>typeof document!=='undefined'?document.querySelector(s):null;
const dirty={all:true,log:true};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rnd=(a,b)=>a+Math.random()*(b-a);
const gauss=()=>{let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
let SPEED=1;const T0=Date.now();const now=()=>T0+(Date.now()-T0)*SPEED;
const fUsd=v=>v==null||!isFinite(v)?'–':v>=1e6?'$'+(v/1e6).toFixed(2)+'M':v>=1e3?'$'+(v/1e3).toFixed(1)+'K':'$'+v.toFixed(0);
const fSol=(v,d=3)=>v==null||!isFinite(v)?'–':(v<0?'−':'')+Math.abs(v).toFixed(d);
const fPct=(v,d=1)=>v==null||!isFinite(v)?'–':(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(d)+'%';
const fPx=v=>{if(!v||!isFinite(v))return'–';if(v>=1)return v.toFixed(4);const s=v.toExponential(3).split('e');return s[0]+'e'+s[1]};
const fAge=ms=>{const s=ms/1000;return s<60?Math.floor(s)+'s':s<3600?Math.floor(s/60)+'m':s<86400?(s/3600).toFixed(1)+'h':Math.floor(s/86400)+'d'};
const fTime=t=>new Date(t).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
const cls=v=>v>0?'up':v<0?'dn':'mut';
const hue=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))%360;return h};
const SUPPLY=1e9;
// Taktgeber im Web Worker: Browser bremsen Timer in Hintergrund-Tabs auf 1x pro Minute, Worker nicht
const waiters=[];let TW=null;
try{TW=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),200)'],{type:'text/javascript'})));
  TW.onmessage=()=>{const t=Date.now();for(let i=waiters.length-1;i>=0;i--)if(waiters[i].t<=t){const w=waiters.splice(i,1)[0];w.r()}}}catch(e){TW=null}
const wait=ms=>TW?new Promise(r=>waiters.push({t:Date.now()+ms,r})):new Promise(r=>setTimeout(r,ms));
const every=(fn,ms)=>{(async()=>{for(;;){await wait(ms);try{await fn()}catch(e){console.error(e)}}})()};

/* ================= Einstellungen ================= */
const DEF={
  startSol:1, maxMcap:100000, minMcap:2500, sweetMcap:25000, minLiq:3000, entryScore:75, minDemand:45, minAge:3, maxChg5:120, strategy:3, minVol3:4000, minBuys3:30, minDemand3:60, minProg3:35, minLiq3:5000, early3:1, maxAvgTrade:1, minHolders3:100, pullback3:1, pullMin:12, pullMax:40, bounce:4, earlyMcap:10000, earlyBuys:45, earlyDemand:70, earlySize:50, trailMid:25, trailHigh:30, minLiq2:10000, minAge2:20, sl2:15, trailArm2:20, trail2:15, stagMin2:20, realtime:1, rtMax:40, bundleMode:1, bundleMax:45, bundleDemand:55, slBundle:15, bundleSellPts:5, maxDrop1h:30, maxChg1h:200, confirmSec:60, maxSpike:15, maxChop:10, copy:0, copyOnly:0, copyMax:15, copyMinWins:2, copyStrongWins:3, copyMinHold:60, copyBotTxh:60, copyMaxMcap:300000, volStop:1, slMax:35, lockArm:40, lockMin:5, maxPos:3, posPct:25, maxPosSol:0.6, maxImpact:2,
  sl:22, tp1:80, tp1Pct:40, tp2:200, tp2Pct:30, trailArm:30, trail:20, trailTight:18, stagMin:12, maxHoldMin:240, exitScore:45,
  slipBuy:8, slipSell:25, slipPanic:60, latMin:350, latMax:1400, failRate:4,
  prio:0.0003, tip:0.0005, base:0.000005, platFee:0.75, feeCurve:1.25, feeSwap:0.30, feeRay:0.25
};
const SET_META=[
 ['Strategie',[['strategy','1 Sniper, 2 Ruhig (graduiert), 3 Momentum (neu + viel Volumen)'],['minVol3','Momentum: Mindest-Volumen 5 Min. (USD)'],['minBuys3','Momentum: Mindest-Käufe 5 Min.'],['minDemand3','Momentum: Mindest-Nachfrage (0-100)'],['minProg3','Momentum: Curve mindestens (%)'],['minLiq3','Momentum: Mindest-Liquidität (USD)'],['pullback3','Momentum: Kauf erst nach Rücksetzer (1 an, 0 aus)'],['pullMin','Rücksetzer mindestens (% unter 3-Min.-Hoch)'],['pullMax','Rücksetzer höchstens (%)'],['bounce','Drehung: über 30-s-Tief (%)'],['maxAvgTrade','Momentum: max. Ø Tradegröße (SOL)'],['minHolders3','Momentum: Mindest-Holder graduierte Coins'],['early3','Früheinstieg Micro-Caps (1 an, 0 aus)'],['earlyMcap','Früheinstieg: bis Market Cap (USD)'],['earlyBuys','Früheinstieg: Mindest-Käufe 5 Min.'],['earlyDemand','Früheinstieg: Mindest-Nachfrage'],['earlySize','Früheinstieg: Positionsgröße (% der normalen)'],['minLiq2','Ruhig: Mindest-Liquidität (USD)'],['minAge2','Ruhig: Mindestalter (Min.)'],['sl2','Ruhig: Stop-Loss (%)'],['trailArm2','Ruhig: Trailing ab (+%)'],['trail2','Ruhig: Trailing-Abstand (%)'],['stagMin2','Ruhig: Stagnation (Min.)']]],
 ['Konto & Auswahl',[['startSol','Start-Guthaben (SOL)'],['maxMcap','Max. Market Cap (USD)'],['minMcap','Min. Market Cap (USD)'],['sweetMcap','Bevorzugt bis Market Cap (USD)'],['minLiq','Min. Liquidität graduiert (USD)'],['entryScore','Kauf ab Score'],['minDemand','Mindest-Nachfrage für jeden Kauf (0-100)'],['minAge','Frühester Einstieg (Min. nach Launch)'],['maxChg5','Kein Kauf über +% in 5 Min.'],['maxDrop1h','Kein Kauf wenn 1 Std. unter −%'],['maxChg1h','Kein Kauf über +% in 1 Std.'],['confirmSec','Selbst beobachten vor Kauf (s)'],['maxSpike','Kein Kauf wenn +% über 60-s-Tief (0 aus)'],['copy','Copy-Trading: Käufe guter Wallets nachmachen (1 an, 0 aus)'],['copyOnly','Nur Copy-Trading, keine eigenen Signale (1/0)'],['copyMax','Copy: max. beobachtete Wallets'],['copyMinWins','Copy: Wallet braucht mind. so viele frühe Treffer'],['copyStrongWins','Copy: volle Größe erst ab so vielen Treffern (darunter halbe)'],['copyBotTxh','Copy: Wallet gilt ab so vielen Tx pro Stunde als Bot'],['copyMinHold','Copy: Wallet aussortieren, wenn sie 2× schneller als so viele Sekunden wieder verkauft'],['copyMaxMcap','Copy: max. Market Cap beim Kauf (USD)'],['maxChop','Kein Kauf wenn Schwankung 3 Min. über (%) (0 aus)'],['volStop','Stop an Schwankung anpassen, Größe kleiner (1 an, 0 aus)'],['slMax','Angepasster Stop höchstens (%)'],['maxPos','Max. offene Positionen'],['posPct','Positionsgröße (% der Equity)'],['maxPosSol','Max. Positionsgröße (SOL)'],['maxImpact','Max. Preis-Impact beim Kauf (%)']]],
 ['Bundle-Coins',[['bundleMode','Modus: 0 blockieren, 1 mit Schutz, 2 frei'],['bundleMax','Max. Bundle-Anteil (%)'],['bundleDemand','Nötige Nachfrage bei 25% Bundles (0-100)'],['slBundle','Stop-Loss Bundle-Coins (%)'],['bundleSellPts','Raus wenn Bundle-Anteil fällt um (Punkte)']]],
 ['Echtzeit',[['realtime','Echtzeit-Kurse (1 an, 0 aus)'],['rtMax','Max. gleichzeitig beobachtete Coins']]],
 ['Ausstieg',[['sl','Stop-Loss (%)'],['tp1','Teilverkauf 1 bei (+%)'],['tp1Pct','… davon verkaufen (%)'],['tp2','Teilverkauf 2 bei (+%)'],['tp2Pct','… davon verkaufen (%)'],['trailArm','Trailing aktiv ab (+%)'],['trail','Trailing-Abstand (%)'],['trailTight','Trailing eng ab +150% (%)'],['trailMid','Momentum: Trailing ab +50% (%)'],['trailHigh','Momentum: Trailing ab +150% (%)'],['lockArm','Gewinn sichern ab Hoch (+%)'],['lockMin','… dann nie unter (+%) fallen lassen'],['stagMin','Stagnation: kein Hoch seit (Min.)'],['maxHoldMin','Max. Haltedauer (Min.)'],['exitScore','Verkauf wenn Score unter']]],
 ['Ausführung & Kosten',[['slipBuy','Slippage-Toleranz Kauf (%)'],['slipSell','Slippage-Toleranz Verkauf (%)'],['slipPanic','Slippage-Toleranz Notverkauf/Stop-Loss (%)'],['latMin','Latenz min (ms)'],['latMax','Latenz max (ms)'],['failRate','Fehlgeschlagene Tx (%)'],['prio','Priority Fee (SOL/Tx)'],['tip','Jito-Tip (SOL/Tx)'],['platFee','Terminal-Fee (%)'],['feeCurve','Fee Bonding Curve (%)'],['feeSwap','Fee PumpSwap (%)'],['feeRay','Fee Raydium/Meteora (%)']]]
];
const store={get(k,d){try{const v=localStorage.getItem('tiefsee_'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('tiefsee_'+k,JSON.stringify(v))}catch(e){}}};
const S=Object.assign({},DEF,store.get('set',{}));
// Strategie-Update v2: strengere Standardwerte auch für gespeicherte Einstellungen übernehmen
if(store.get('setv',0)<3){S.strategy=2;store.set('set',S);store.set('setv',3)}
if(store.get('setv',0)<4){S.minLiq2=10000;store.set('set',S);store.set('setv',4)}
if(store.get('setv',0)<5){S.strategy=3;S.minAge=3;store.set('set',S);store.set('setv',5)}
if(store.get('setv',0)<2){Object.assign(S,{entryScore:75,maxPos:3,posPct:25,slipBuy:8,minDemand:45,trail:20,trailArm:30});store.set('set',S);store.set('setv',2)}

/* ================= Zustand ================= */
const ST={
  mode:'sim', solUsd:140, coins:new Map(), sel:null, filter:'all', bot:store.get('bot',false),
  cash:S.startSol, pos:[], trades:[], log:[], realized:0, feesPaid:0, slipCost:0, wins:0, losses:0, seen:new Set(), pending:new Set(), gone:new Map()
};
function restoreAcct(){const sv=store.get('acct',null);if(sv&&sv.v===2){for(const p of sv.pos||[])sv.cash+=p.cost;sv.pos=[];sv.v=3;setTimeout(()=>log('Update: offene Positionen aus der alten Version wurden zum Einstiegspreis zurückgebucht.'),500)}if(sv&&sv.v===3){Object.assign(ST,{pos:sv.pos||[],cash:sv.cash,trades:sv.trades||[],realized:sv.realized||0,feesPaid:sv.feesPaid||0,slipCost:sv.slipCost||0,wins:sv.wins||0,losses:sv.losses||0});if(Array.isArray(sv.log)&&!ST.log.length)ST.log=sv.log;for(const t of ST.trades)if(t.addr&&t.side==='KAUF')ST.seen.add(t.addr);for(const p of ST.pos){ST.seen.add(p.addr);if(!ST.coins.has(p.addr))ST.coins.set(p.addr,newCoin({addr:p.addr,sym:p.sym}))}}}
const saveAcct=()=>ST.mode==='live'&&store.set('acct',{v:3,pos:ST.pos,cash:ST.cash,trades:ST.trades.slice(0,300),realized:ST.realized,feesPaid:ST.feesPaid,slipCost:ST.slipCost,wins:ST.wins,losses:ST.losses,log:ST.log.slice(0,100)});

globalThis.TS={ST,S}; // zum Auswerten in der Konsole
function log(msg,kind='',coin){ST.log.unshift({t:now(),msg,kind,coin});if(ST.log.length>200)ST.log.pop();dirty.log=true}

/* ================= Coin-Modell ================= */
function newCoin(o){
  return Object.assign({addr:'',sym:'?',name:'',stage:'curve',dex:'pumpfun',createdAt:now(),price:0,priceSol:0,mcap:0,liqUsd:0,rSol:0,rTok:0,
    progress:null,hist:[],tx:{m5:{b:0,s:0},h1:{b:0,s:0}},vol:{m5:0,h1:0},chg:{m5:0,h1:0},soc:{tw:false,tg:false,web:false},boost:0,profile:false,
    safe:{loaded:false,mint:null,freeze:null,lp:null,top10:null,topOne:null,insiders:null,dev:null,holders:null,hHist:[],risks:[],rugged:false},
    score:null,parts:[],hard:[],soft:[],verdict:'pend',lowScoreN:0,url:'',addedAt:now()},o);
}
function pushHist(c,p){const t=now();const h=c.hist;if(h.length&&t-h[h.length-1].t<900){h[h.length-1].p=p}else h.push({t,p});if(h.length>2400)h.splice(0,h.length-2400)}

/* ================= Scoring ================= */
function scoreCoin(c){
  const s=c.safe, hard=[], soft=[], parts=[];c.bundled=false;
  const P=(key,label,max)=>{const p={key,label,max,pts:0,notes:[]};parts.push(p);return p};
  const isCurve=c.stage==='curve';
  // 1 Sicherheit (35)
  const a=P('safe','Sicherheit',35);
  if(s.mint===false)a.pts+=7;else if(s.mint===true)hard.push('Mint-Authority aktiv: Dev kann unbegrenzt nachdrucken');else a.notes.push('Mint-Authority unbekannt');
  if(s.freeze===false)a.pts+=5;else if(s.freeze===true)hard.push('Freeze-Authority aktiv: Dev kann deine Tokens einfrieren (Honeypot)');else a.notes.push('Freeze-Authority unbekannt');
  if(isCurve){a.pts+=6;a.notes.push('Bonding Curve: Liquidität ist im Programm, kein LP-Abzug möglich')}
  else if(s.lp!=null){if(s.lp>=95)a.pts+=6;else if(s.lp>=80){a.pts+=3;soft.push('LP nur '+s.lp.toFixed(0)+'% gesperrt/verbrannt')}else hard.push('LP nur '+s.lp.toFixed(0)+'% gesperrt: Liquidität kann abgezogen werden')}
  else a.notes.push('LP-Status unbekannt');
  if(s.top10!=null){if(s.top10<=15)a.pts+=8;else if(s.top10<=25)a.pts+=5;else if(s.top10<=30){a.pts+=2;soft.push('Top 10 halten '+s.top10.toFixed(0)+'%')}else hard.push('Top-10-Wallets halten '+s.top10.toFixed(0)+'% (Dump-Risiko)')}
  if(s.topOne!=null&&s.topOne>12)hard.push('Eine Wallet hält '+s.topOne.toFixed(1)+'%');
  if(s.insiders!=null){if(s.insiders<5)a.pts+=5;else if(s.insiders<15){a.pts+=2;soft.push('Insider/Bundles '+s.insiders.toFixed(0)+'%')}else if(s.insiders>=25){
    // Bundle-Modus: 0 = blockieren, 1 = mit Schutzregeln erlauben, 2 = nur Minuspunkte
    if(S.bundleMode==0||(S.bundleMode==1&&s.insiders>=S.bundleMax))hard.push('Gebündelte Insider-Wallets halten '+s.insiders.toFixed(0)+'%');
    else{c.bundled=true;a.notes.push('Bundle-Coin: '+(S.bundleMode==1?'halbe Größe, enger Stop, raus wenn Bundler verkaufen':'nur Minuspunkte'))}
  }else soft.push('Viele Insider/Bundles: '+s.insiders.toFixed(0)+'%')}
  if(s.dev!=null){if(s.dev<=3)a.pts+=4;else if(s.dev<=8){a.pts+=1;soft.push('Dev hält '+s.dev.toFixed(1)+'%')}else hard.push('Dev hält '+s.dev.toFixed(1)+'% der Supply')}
  if(s.rugged)hard.push('RugCheck meldet: bereits gerugged');
  for(const r of s.risks)if(r.level==='danger')soft.push('RugCheck: '+r.name);
  // 2 Liquidität (15)
  const l=P('liq','Liquidität',15);
  const ratio=c.mcap?c.liqUsd/c.mcap:0;
  if(isCurve){const realSol=c.rSol>0?Math.max(0,c.rSol-30):c.liqUsd/2/ST.solUsd;if(realSol>=5)l.pts+=10;else if(realSol>=2)l.pts+=6;else{l.pts+=2;l.notes.push('Erst '+realSol.toFixed(1)+' SOL in der Curve')}l.pts+=c.liqUsd>=4000?5:2}
  else{if(ratio>=.2)l.pts+=10;else if(ratio>=.12)l.pts+=7;else if(ratio>=.08)l.pts+=4;else hard.push('Liquidität nur '+(ratio*100).toFixed(1)+'% der Market Cap: Ausstieg kaum möglich');
    if(c.liqUsd>=10000)l.pts+=5;else if(c.liqUsd>=5000)l.pts+=3;else if(c.liqUsd>=S.minLiq)l.pts+=1;else hard.push('Liquidität unter '+fUsd(S.minLiq))}
  l.notes.push('Liq/MC '+(ratio*100).toFixed(0)+'%');
  // 3 Momentum (20)
  const m=P('mom','Momentum',20);
  const b5=c.tx.m5.b,s5=c.tx.m5.s,br=s5?b5/s5:(b5?9:0);
  if(b5+s5<4)m.notes.push('Kaum Trades in 5 Min.');
  else if(br>=1.2&&br<=3)m.pts+=7;else if(br>=1&&br<1.2)m.pts+=4;else if(br>3){m.pts+=3;soft.push('Kauf/Verkauf '+br.toFixed(1)+': wirkt nach Bots')}else m.notes.push('Mehr Verkäufe als Käufe');
  if(b5>0&&s5===0&&b5>15)soft.push('Keine Verkäufe trotz vieler Käufe: Honeypot-Verdacht');
  const c5=c.chg.m5;
  if(c5>=0&&c5<=60)m.pts+=6;else if(c5>60&&c5<=150){m.pts+=3;m.notes.push('Schon stark gestiegen')}else if(c5>150){soft.push('Parabolisch +'+c5.toFixed(0)+'% in 5 Min.: FOMO-Top-Gefahr')}else if(c5>-12)m.pts+=3;else m.notes.push('Fällt '+c5.toFixed(0)+'% in 5 Min.');
  if(c.chg.h1>0)m.pts+=4;else if(c.chg.h1>-15)m.pts+=2;
  const vl=c.liqUsd?c.vol.m5/c.liqUsd:0;
  if(vl>=.3&&vl<=3)m.pts+=3;else if(vl>3){m.pts+=1;m.notes.push('Volumen extrem vs. Liquidität (Wash?)')}
  m.notes.push('K/V '+b5+'/'+s5+', Vol5m '+fUsd(c.vol.m5));
  // 4 Organisch (15)
  const g=P('org','Organisch',15);
  if(s.holders!=null){if(s.holders>=150)g.pts+=4;else if(s.holders>=50)g.pts+=2;else g.notes.push('Nur '+s.holders+' Holder')}
  const hg=holderGrowth(c);
  if(hg!=null){if(hg>=3)g.pts+=5;else if(hg>=1)g.pts+=3;else if(hg<0){soft.push('Holder nehmen ab');}g.notes.push('Holder '+(hg>=0?'+':'')+hg.toFixed(1)+'/Min.')}
  if(b5>=25)g.pts+=3;else if(b5>=10)g.pts+=1;
  const avg=(b5+s5)?c.vol.m5/(b5+s5)/ST.solUsd:0;
  if(avg>=.05&&avg<=2.5)g.pts+=3;else if(avg>2.5){soft.push('Ø Trade '+avg.toFixed(1)+' SOL: wenige große Wallets');}
  // 5 Community (8)
  const k=P('soc','Community',8);
  if(c.soc.tw)k.pts+=3;if(c.soc.tg)k.pts+=2;if(c.soc.web)k.pts+=2;if(c.profile||c.boost)k.pts+=1;
  if(!c.soc.tw&&!c.soc.tg&&!c.soc.web)k.notes.push('Keine Socials verlinkt');
  // 6 Timing (7)
  const t=P('time','Timing',7);
  const age=(now()-c.createdAt)/60000;
  if(age>=5&&age<=180)t.pts+=3;else if(age<5)t.notes.push('Jünger als 5 Min.: Sniper-Phase');else t.pts+=1;
  if(c.mcap<=S.sweetMcap)t.pts+=4;else if(c.mcap<=S.sweetMcap*2)t.pts+=2;else if(c.mcap<=S.maxMcap)t.pts+=0;
  if(c.mcap<=S.sweetMcap)t.notes.push('Micro-Cap: großes Potenzial, höheres Risiko');
  if(isCurve&&c.progress!=null)t.notes.push('Curve '+c.progress.toFixed(0)+'%');
  const total=Math.round(parts.reduce((x,p)=>x+Math.min(p.pts,p.max),0));
  // Nachfrage-Score 0-100: wie viele wollen gerade rein?
  {const dm=Math.min(30,b5/40*30)+clamp((br-1)/1.5*25,0,25)+(hg!=null?clamp(hg/6*20,0,20):0)+clamp(vl/1.5*15,0,15)+(c5>0?Math.min(10,c5/3):0);c.demand=Math.round(dm)}
  // Einstiegs-Bremsen: kein Ausschluss, aber der Bot wartet
  const wait=[];
  if(c.bundled&&S.bundleMode==1){
    const ins=s.insiders||25;c.reqDemand=Math.round(clamp(S.bundleDemand+(ins-25)*1.5,0,95));
    if(c.demand<c.reqDemand)wait.push('Bundle-Coin ('+ins.toFixed(0)+'%): Nachfrage '+c.demand+'/100 zu schwach, braucht '+c.reqDemand);
  }
  if(c.mcap>S.maxMcap)wait.push('Market Cap über '+fUsd(S.maxMcap)+': kein Neukauf (bestehende Position läuft weiter)');
  if(age<S.minAge)wait.push('Jünger als '+S.minAge+' Min.: Sniper-/Bundle-Phase abwarten');
  if(c5>S.maxChg5)wait.push('+'+c5.toFixed(0)+'% in 5 Min.: nicht in die Kerze kaufen, Rücksetzer abwarten');
  if(c.chg.h1<-S.maxDrop1h)wait.push('Fällt '+c.chg.h1.toFixed(0)+'% in 1 Std.: nicht ins fallende Messer greifen');
  if(c.chg.h1>S.maxChg1h)wait.push('+'+c.chg.h1.toFixed(0)+'% in 1 Std.: Pump schon gelaufen, Rücksetzer-Gefahr');
  if(isCurve&&age>120&&(c.progress??0)<70)wait.push('Bonding Curve stagniert ('+(c.progress??0).toFixed(0)+'% nach '+fAge(now()-c.createdAt)+')');
  // Eigene Bestätigung: Bot beobachtet den Coin selbst, bevor er kauft (DexScreener-5m-Werte hinken hinterher)
  {const h=c.hist,t=now();const obs=h.length?(t-h[0].t)/1000:0;
   // Schwankung der letzten 3 Min.: größter Rückgang vom Hoch zum Tief (für den angepassten Stop)
   {let pk=0,mx=0;for(const x of h){if(t-x.t>180000)continue;pk=Math.max(pk,x.p);if(pk>0)mx=Math.max(mx,(1-x.p/pk)*100)}c.chop=mx;if(S.maxChop>0&&h.length>2&&mx>S.maxChop)wait.push('Schwankt zu stark: '+mx.toFixed(0)+'% Rückgang in 3 Min. (Daten: solche Coins enden im Schnitt bei −26 %)')}
   if(ST.mode==='live'&&obs<S.confirmSec)wait.push('Bot beobachtet erst seit '+Math.round(obs)+' s (braucht '+S.confirmSec+' s)');
   else if(h.length>2&&S.strategy==3&&S.pullback3){ // Rücksetzer-Einstieg: nicht in die Spitze kaufen, sondern nach dem Dip, wenn der Kurs wieder dreht
     let hi=0,lo=Infinity;for(let i=h.length-1;i>=0&&t-h[i].t<180000;i--){hi=Math.max(hi,h[i].p);if(t-h[i].t<30000)lo=Math.min(lo,h[i].p)}
     const px=h[h.length-1].p,dd=hi>0?(1-px/hi)*100:0;
     if(dd<S.pullMin)wait.push('Rücksetzer abwarten: erst '+dd.toFixed(0)+'% unter dem 3-Min.-Hoch (braucht '+S.pullMin+'%)');
     else if(dd>S.pullMax)wait.push('Zu tief gefallen: '+dd.toFixed(0)+'% unter dem 3-Min.-Hoch');
     else if(!(px>=lo*(1+S.bounce/100)))wait.push('Rücksetzer läuft noch: warte auf Drehung (+'+S.bounce+'% über 30-s-Tief)');}
   else if(h.length>2){const win=h.filter(x=>x.t>=t-S.confirmSec*1000);const hi=Math.max(...win.map(x=>x.p)),first=win[0].p,last=h[h.length-1].p;
     if(last<first*.97)wait.push('Fällt in den letzten '+S.confirmSec+' s ('+((last/first-1)*100).toFixed(1)+'%)');
     else if(last<hi*.92)wait.push((last/hi*100-100).toFixed(0)+'% unter dem Hoch der letzten '+S.confirmSec+' s');
     else if(S.maxSpike>0){const lo=Math.min(...h.filter(x=>x.t>=t-60000).map(x=>x.p));if(lo>0&&last>lo*(1+S.maxSpike/100))wait.push('+'+((last/lo-1)*100).toFixed(0)+'% über dem 60-s-Tief: nicht in die Spitze kaufen');}}}
  if(S.strategy==2){ // Ruhige Strategie: nur graduierte Coins mit echter Liquidität, kein Launch-Chaos
    if(c.dex!=='pumpswap')wait.push('Ruhige Strategie: nur graduierte PumpSwap-Coins');
    if(c.liqUsd<S.minLiq2)wait.push('Ruhige Strategie: Liquidität unter '+fUsd(S.minLiq2));
    if(age<S.minAge2)wait.push('Ruhige Strategie: jünger als '+S.minAge2+' Min.');
    if(c.chg.h1<-10)wait.push('Ruhige Strategie: 1-Std.-Trend negativ');
    if(c.mcap<15000)wait.push('Ruhige Strategie: Market Cap unter $15K');
  }
  if(S.strategy==3){ // Momentum: neue Coins erlaubt, aber nur mit echtem Ansturm
    {const av=(b5+s5)?c.vol.m5/(b5+s5)/ST.solUsd:0;if(av>S.maxAvgTrade)wait.push('Momentum: Ø Trade '+av.toFixed(2)+' SOL – wenige große Wallets treiben den Kurs (Studie: höheres Rug-Risiko)')}
    if(!isCurve&&c.safe.holders!=null&&c.safe.holders<S.minHolders3)wait.push('Momentum: nur '+c.safe.holders+' Holder nach Graduation (braucht '+S.minHolders3+')');
    if(c.vol.m5<S.minVol3)wait.push('Momentum: Volumen 5 Min. '+fUsd(c.vol.m5)+' unter '+fUsd(S.minVol3));
    if(b5<S.minBuys3)wait.push('Momentum: nur '+b5+' Käufe in 5 Min. (braucht '+S.minBuys3+')');
    if((c.demand??0)<S.minDemand3)wait.push('Momentum: Nachfrage '+(c.demand??0)+'/100 unter '+S.minDemand3);
    // Früheinstieg: sehr kleine Curve-Coins, wenn gerade viele reinwollen (halbe Größe)
    c.early=!!(S.early3&&isCurve&&c.mcap<=S.earlyMcap&&b5>=S.earlyBuys&&(c.demand??0)>=S.earlyDemand&&!(c.safe.insiders>=15)&&!(c.safe.top10>25));
    if(!c.early){
      if(isCurve&&(c.progress??0)<S.minProg3)wait.push('Momentum: Curve erst '+(c.progress??0).toFixed(0)+'% (braucht '+S.minProg3+'%, Früheinstieg erst ab '+S.earlyBuys+' Käufen und Nachfrage '+S.earlyDemand+')');
      if(c.liqUsd<S.minLiq3)wait.push('Momentum: Liquidität unter '+fUsd(S.minLiq3));
    }
  }
  if(ST.mode==='live'&&c.quoteSol===false)wait.push('Gehandelt gegen '+(c.quoteSym||'?')+' statt SOL: Preis und Impact nicht verlässlich');
  if(c.buyFailT&&now()-c.buyFailT<10*60000)wait.push('Kauf zuletzt gescheitert, Pause bis '+fTime(c.buyFailT+10*60000));
  if(ST.mode==='live'&&S.realtime&&!(c.dex==='pumpfun'||c.dex==='pumpswap'))wait.push('Kein Echtzeit-Kurs für '+c.dex+': Stop-Loss würde zu spät greifen');
  if((c.demand??0)<S.minDemand)wait.push('Nachfrage '+(c.demand??0)+'/100 unter '+S.minDemand+': zu wenige wollen gerade rein');
  if(c5<(S.strategy==3&&S.pullback3?-35:-15))wait.push('Fällt '+c5.toFixed(0)+'% in 5 Min.: erst Bodenbildung abwarten');
  if(br>4&&b5+s5>=10)wait.push('Kauf/Verkauf-Verhältnis '+br.toFixed(1)+': wirkt künstlich');
  if(soft.length>=3)wait.push('Zu viele Warnsignale ('+c.soft.length+')');
  c.score=total;c.parts=parts;c.hard=hard;c.soft=soft;c.wait=wait;
  c.verdict=!s.loaded&&ST.mode==='live'?'pend':hard.length?'block':total>=S.entryScore?(wait.length?'watch':'buy'):total>=50?'watch':'weak';
  return c;
}
function holderGrowth(c){const h=c.safe.hHist;if(h.length<2)return null;const a=h[Math.max(0,h.length-6)],b=h[h.length-1];const dt=(b.t-a.t)/60000;return dt>0.2?(b.n-a.n)/dt:null}
const VLAB={buy:'SIGNAL',watch:'BEOB.',weak:'SCHWACH',block:'BLOCK',pend:'PRÜFT'};

/* ================= Ausführungs-Simulation ================= */
function feePct(c){return (c.stage==='curve'?S.feeCurve:c.dex==='pumpswap'?S.feeSwap:S.feeRay)/100}
function reserves(c){
  if(c.rSol>0&&c.rTok>0)return{x:c.rSol,y:c.rTok};
  const x=Math.max(.5,c.liqUsd/2/ST.solUsd);return{x,y:x/Math.max(c.priceSol,1e-15)};
}
// Konstantes-Produkt-Quote (x*y=k), Fee auf der SOL-Seite
function quoteBuy(c,sol){const{x,y}=reserves(c);const inS=sol*(1-feePct(c));const out=y*inS/(x+inS);const spot=x/y;return{tok:out,avg:sol/out,spot,impact:(x+inS)**2/(x*x)-1}}
function quoteSell(c,tok){const{x,y}=reserves(c);const outG=x*tok/(y+tok);const out=outG*(1-feePct(c));const spot=x/y;return{sol:out,avg:out/tok,spot,impact:1-(y*y)/((y+tok)**2)}}
const txCost=()=>S.base+S.prio+S.tip;
function recentVol(c){const h=c.hist;if(h.length<6)return .01;let s=0,n=0;for(let i=Math.max(1,h.length-30);i<h.length;i++){const r=Math.log(h[i].p/h[i-1].p);if(isFinite(r)){s+=r*r;n++}}const dt=Math.max(1,(h[h.length-1].t-h[Math.max(0,h.length-30)].t)/1000/Math.max(1,n));return Math.sqrt(s/Math.max(1,n))/Math.sqrt(dt)}

async function execute(side,c,amt,reason,urgent){
  // amt: SOL (Kauf) oder Token (Verkauf)
  // Vor jeder Order den echten Pool-Preis direkt von der Blockchain holen (DexScreener hinkt oft 10-40% hinterher)
  if(ST.mode==='live'&&S.realtime&&c.quoteSol!==false&&(c.dex==='pumpfun'||c.dex==='pumpswap')){
    const before=c.priceSol;ST.pending.add(c.addr);const ok=await rtFetch(c);ST.pending.delete(c.addr); // pending schon hier, sonst doppelte Verkäufe
    if(side==='buy'){
      const ab=why=>{c.buyFailT=now();log('Kauf '+c.sym+' abgebrochen: '+why+' (kein Gas, Order nicht gesendet).','bad',c.addr);return null};
      if(!ok)return ab('kein aktueller Pool-Preis abrufbar');
      if(before>0&&c.priceSol>before*(1+S.slipBuy/100))return ab('echter Preis '+fPct((c.priceSol/before-1)*100)+' über dem Signal');
      if(before>0&&c.priceSol<before*.88)return ab('echter Preis '+fPct((c.priceSol/before-1)*100)+' unter dem Signal, Coin fällt schon');
    }
  }
  const q0=side==='buy'?quoteBuy(c,amt):quoteSell(c,amt);
  const lat=Math.round(rnd(S.latMin,S.latMax));
  ST.pending.add(c.addr);
  await wait(lat/SPEED);
  ST.pending.delete(c.addr);
  // Live: Preis bewegt sich während der Latenz (andere Trader sind schneller), adverse Drift
  let drift=1;
  if(ST.mode==='live'){const sig=recentVol(c)*Math.sqrt(lat/1000);const mv=Math.abs(gauss())*sig*.6+gauss()*sig*.4;drift=side==='buy'?1+mv:1-mv}
  const q=side==='buy'?quoteBuy(c,amt):quoteSell(c,amt);
  const execAvg=q.avg*drift;
  const slip=side==='buy'?execAvg/q0.avg-1:1-execAvg/q0.avg;
  const tol=(side==='buy'?S.slipBuy:urgent?S.slipPanic:S.slipSell)/100; // Notverkauf: höhere Toleranz, lieber raus als festhängen
  const cost=txCost();
  const fail=Math.random()*100<S.failRate;
  if(fail||slip>tol){
    ST.cash-=cost;ST.feesPaid+=cost;
    if(side==='buy'&&!fail)c.buyFailT=now(); // nach Slippage-Abbruch nicht sofort erneut versuchen
    const why=fail?'Transaktion fehlgeschlagen (Netz überlastet)':'Slippage '+(slip*100).toFixed(1)+'% > Toleranz '+(tol*100).toFixed(0)+'%';
    ST.trades.unshift({t:now(),sym:c.sym,addr:c.addr,side:side==='buy'?'KAUF ✕':'VERK. ✕',reason:why,sol:0,exp:q0.avg,ex:0,imp:0,slip:slip*100,fees:cost,lat,pnl:-cost});
    log((side==='buy'?'Kauf':'Verkauf')+' '+c.sym+' abgebrochen: '+why+'. Gas trotzdem bezahlt ('+cost.toFixed(4)+' SOL).','bad',c.addr);
    dirty.all=true;saveAcct();return null;
  }
  let res;
  if(side==='buy'){
    const plat=amt*S.platFee/100, dexFee=amt*feePct(c);
    const tokens=(amt-plat)/execAvg;
    ST.cash-=amt+cost;
    const fees=plat+dexFee+cost;ST.feesPaid+=fees;
    const slipSol=amt*(1-q.spot/execAvg)-dexFee; ST.slipCost+=Math.max(0,slipSol);
    if(ST.mode==='sim')applyTrade(c,amt-plat,true);
    res={tokens,avg:(amt+cost)/tokens,fees,slip:slip*100,lat,imp:q.impact*100};
    ST.trades.unshift({t:now(),sym:c.sym,addr:c.addr,side:'KAUF',reason,sol:amt,exp:q0.avg,ex:execAvg,imp:q.impact*100,slip:slip*100,fees,lat,pnl:null,src:c.rt?Math.round((now()-c.rt)/1000):-1,gap:c.dsPx&&c.rtPx?+(c.rtPx/c.dsPx).toFixed(3):null,px:+(q.avg/(c.priceSol||1)).toFixed(3)});
  }else{
    const gross=amt*execAvg;
    const plat=gross*S.platFee/100;
    const solOut=gross-plat;
    const dexFee=gross/(1-feePct(c))*feePct(c);
    ST.cash+=solOut-cost;
    const fees=plat+dexFee+cost;ST.feesPaid+=fees;
    ST.slipCost+=Math.max(0,amt*q.spot-gross-dexFee);
    if(ST.mode==='sim')applyTrade(c,amt,false);
    res={sol:solOut-cost,fees,slip:slip*100,lat,imp:q.impact*100,exec:execAvg};
    ST.trades.unshift({t:now(),sym:c.sym,addr:c.addr,side:'VERKAUF',reason,sol:solOut-cost,exp:q0.avg,ex:execAvg,imp:q.impact*100,slip:slip*100,fees,lat,pnl:null,src:c.rt?Math.round((now()-c.rt)/1000):-1,gap:c.dsPx&&c.rtPx?+(c.rtPx/c.dsPx).toFixed(3):null,px:+(q.avg/(c.priceSol||1)).toFixed(3)});
  }
  if(ST.trades.length>400)ST.trades.pop();
  dirty.all=true;saveAcct();return res;
}

/* ================= Positionen ================= */
// Live: erst handeln, wenn SOL-Kurs bekannt, Kurse frisch und mind. 2 Abfragen nach dem Start da sind
const fresh=c=>c&&(ST.mode==='sim'||(LIVE.solOk&&c.price>0&&((c.rt&&now()-c.rt<30000)||(c.upd&&now()-c.upd<60000&&(c.nUpd||0)>=2))));
function markValue(p,c){if(p.tok<=0)return 0;if(!fresh(c))return p.lastVal??p.cost;const q=quoteSell(c,p.tok);p.lastVal=Math.max(0,q.sol*(1-S.platFee/100)-txCost());return p.lastVal}
async function buy(c,sol,reason){
  if(ST.pending.has(c.addr))return;
  if(sol>ST.cash-(ST.reserved||0)-0.01){log('Zu wenig Demo-Guthaben für '+c.sym,'bad');return}
  ST.reserved=(ST.reserved||0)+sol+txCost();ST.buying=(ST.buying||0)+1;
  try{await buyInner(c,sol,reason)}finally{ST.reserved-=sol+txCost();ST.buying--}
}
async function buyInner(c,sol,reason){
  log('Kaufe '+c.sym+' für '+sol.toFixed(3)+' SOL. '+reason,'',c.addr);
  const r=await execute('buy',c,sol,reason);if(!r)return;
  let p=ST.pos.find(x=>x.addr===c.addr);
  if(!p){p={addr:c.addr,sym:c.sym,tok:0,cost:0,t0:now(),peak:0,peakT:now(),tp1:false,tp2:false,entryLiq:c.liqUsd,entryScore:c.score,realized:0,trailOn:false,bundled:c.bundled&&S.bundleMode==1,entryIns:c.safe.insiders,sl:c.entrySl||0,copyW:c.copyW||null};ST.pos.push(p)}
  p.tok+=r.tokens;p.cost+=sol+txCost();
  p.peak=Math.max(p.peak,markRatio(p,c));
  if(!p.r0)p.r0=markRatio(p,c)||1; // Wert direkt nach Kauf (inkl. Kosten fürs Wieder-Verkaufen): Basis für den Stop-Loss
  ST.seen.add(c.addr);
  saveAcct(); // Position sofort speichern (vorher ging sie bei einem Neuladen direkt nach dem Kauf verloren)
  log(c.sym+' gekauft: '+fmtTok(r.tokens)+' Token, Impact '+r.imp.toFixed(2)+'%, Slippage '+r.slip.toFixed(2)+'%, Latenz '+r.lat+' ms, Kosten '+r.fees.toFixed(4)+' SOL.','buy',c.addr);
}
const fmtTok=v=>v>=1e6?(v/1e6).toFixed(2)+'M':v>=1e3?(v/1e3).toFixed(1)+'K':v.toFixed(0);
function markRatio(p,c){return p.cost>0?markValue(p,c)/p.cost:0}
async function sell(p,frac,reason,urgent){
  const c=ST.coins.get(p.addr);if(!c||ST.pending.has(p.addr))return;
  if(!fresh(c)){log('Verkauf '+p.sym+' verschoben: noch keine aktuellen Kursdaten','bad');return false}
  const tok=frac>=.999?p.tok:p.tok*frac;
  const costShare=p.cost*(tok/p.tok);
  const r=await execute('sell',c,tok,reason,urgent);if(!r){p.failN=(p.failN||0)+1;return false}
  const pnl=r.sol-costShare;
  p.tok-=tok;p.cost-=costShare;p.realized+=pnl;ST.realized+=pnl;
  ST.trades[0].pnl=pnl;
  log('Verkauf '+c.sym+' ('+(frac*100).toFixed(0)+'%): '+reason+'. Erlös '+r.sol.toFixed(3)+' SOL, PnL '+(pnl>=0?'+':'')+pnl.toFixed(3)+' SOL, Slippage '+r.slip.toFixed(2)+'%.',pnl>=0?'buy':'bad',c.addr);
  if(p.tok<=1e-6||frac>=.999){ST.pos=ST.pos.filter(x=>x!==p);if(p.realized>=0)ST.wins++;else ST.losses++;if(p.copyW)copyResult(p.copyW,p.realized)}
  saveAcct();dirty.all=true;return true;
}

/* ================= Bot ================= */
function equity(){let v=ST.cash;for(const p of ST.pos)v+=markValue(p,ST.coins.get(p.addr));return v}
// Schatten-Auswertung: jedes Kaufsignal (auch knapp verpasste) wird 15 Min. lang verfolgt, ohne zu handeln.
// So lassen sich Einstiegsregeln mit vielen Fällen prüfen statt mit wenigen echten Trades.
ST.shadow=store.get('shadow',[]);ST.shadowAt=new Map(ST.shadow.map(x=>[x.a,x.t]));
function shadowTick(){
  if(ST.mode!=='live')return;const t=now();
  for(const c of ST.coins.values()){
    if(!(c.verdict==='buy'||(c.verdict==='watch'&&c.score>=S.entryScore)))continue;
    if(!c.priceSol||!fresh(c)||t-(ST.shadowAt.get(c.addr)||0)<30*60000)continue;
    if((c.wait||[]).some(w=>w.startsWith('Bot beobachtet')))continue;
    const h=c.hist;const lo60=h.length?Math.min(...h.filter(x=>x.t>=t-60000).map(x=>x.p)):c.price;
    ST.shadowAt.set(c.addr,t);
    ST.shadow.unshift({a:c.addr,s:c.sym,t,v:c.verdict==='buy'?1:0,w:(c.wait&&c.wait[0]||'').slice(0,60),px:c.priceSol,mc:Math.round(c.mcap),pr:c.stage==='curve'?Math.round(c.progress??0):101,
      d:c.demand,b5:c.tx.m5.b,s5:c.tx.m5.s,v5:Math.round(c.vol.m5),c5:c.chg.m5,h1:c.chg.h1,age:Math.round((t-c.createdAt)/60000),sc:c.score,ch:+(c.chop||0).toFixed(1),
      sp:+((c.price/lo60-1)*100).toFixed(1),hd:c.safe.holders??null,cv:c.stage==='curve'?1:0,spd:c.stage==='curve'?+((c.progress??0)/Math.max(.5,(t-c.createdAt)/60000)).toFixed(1):null,av:(c.tx.m5.b+c.tx.m5.s)?+(c.vol.m5/(c.tx.m5.b+c.tx.m5.s)/ST.solUsd).toFixed(3):null,ins:c.safe.insiders??null,mx:1,mxT:0,mn:1,mnT:0,r1:null,r5:null,r15:null,done:0});
    if(S.copy)copySnap(ST.shadow[0]);
  }
  if(ST.shadow.length>400)ST.shadow.length=400;
  for(const x of ST.shadow){
    if(x.done)continue;const dt=t-x.t;const c=ST.coins.get(x.a);
    if(dt>15*60000+5000||!c){x.done=1;continue}
    if(!c.priceSol||!fresh(c))continue;const r=c.priceSol/x.px;
    if(x.cv&&x.g==null&&c.stage!=='curve')x.g=Math.round(dt/1000); // Zeitpunkt der Graduation
    if(!x.p)x.p=[];const k=Math.floor(dt/10000);while(x.p.length<k)x.p.push(x.p.length?x.p[x.p.length-1]:1);if(x.p.length===k)x.p.push(+r.toFixed(3)); // Verlauf alle 10 s für Backtests
    if(r>x.mx){x.mx=+r.toFixed(3);x.mxT=Math.round(dt/1000)}if(r<x.mn){x.mn=+r.toFixed(3);x.mnT=Math.round(dt/1000)}
    if(x.r1==null&&dt>=60000)x.r1=+r.toFixed(3);if(x.r5==null&&dt>=300000)x.r5=+r.toFixed(3);if(x.r15==null&&dt>=900000){x.r15=+r.toFixed(3);x.done=1}
  }
  if(t-(ST.shadowSave||0)>60000){ST.shadowSave=t;store.set('shadow',ST.shadow.slice(0,300))}
}
function botTick(){
  try{shadowTick()}catch(e){}
  // Ausstiege zuerst: bei jedem Tick wird die These neu geprüft
  for(const p of ST.pos.slice()){
    const c=ST.coins.get(p.addr);if(!c||ST.pending.has(p.addr)||!fresh(c))continue; // ohne frische Kursdaten nie verkaufen
    const r=markRatio(p,c), g=(r-1)*100;
    if(r>p.peak){p.peak=r;p.peakT=now()}
    if(ST.mode==='live'&&!p.d10&&now()-p.t0>10000){p.d10=1;log('Diag '+p.sym+': Wert nach 10 s '+fPct(g)+', Echtzeit-Alter '+(c.rt?Math.round((now()-c.rt)/1000)+' s':'–')+', RT/DexScreener '+(c.dsPx&&c.rtPx?(c.rtPx/c.dsPx).toFixed(3):'–'),'',c.addr)}
    const dd=p.peak>0?(1-r/p.peak)*100:0;
    if(!ST.bot)continue;
    const liqDrop=p.entryLiq?(1-c.liqUsd/p.entryLiq)*100:0;
    if(c.hard.length&&c.safe.loaded){sell(p,1,'Rug-Warnsignal: '+c.hard[0],true);continue}
    if(liqDrop>35&&c.stage!=='curve'){sell(p,1,'Notausstieg: Liquidität −'+liqDrop.toFixed(0)+'% seit Einstieg',true);continue}
    if(p.bundled&&p.entryIns!=null&&c.safe.insiders!=null&&p.entryIns-c.safe.insiders>=S.bundleSellPts){sell(p,1,'Bundler verkaufen: Anteil '+p.entryIns.toFixed(0)+'% → '+c.safe.insiders.toFixed(0)+'%');continue}
    if(p.bundled&&c.demand<25&&g<30){p.lowD=p.lowD||now();if(now()-p.lowD>=45000){sell(p,1,'Bundle-Coin: Nachfrage eingebrochen ('+c.demand+'/100)');continue}}else p.lowD=0;
    const calm=S.strategy==2||S.strategy==3;
    const sl=p.sl||(calm?S.sl2:p.bundled?S.slBundle:S.sl);
    const gs=p.r0?(r/p.r0-1)*100:g; // Stop misst die Kursbewegung, nicht die Handelskosten
    if(gs<=-sl){sell(p,1,'Stop-Loss '+gs.toFixed(1)+'% (netto '+g.toFixed(1)+'%)'+(p.bundled?' (Bundle-Coin)':''),true);continue}
    const pk=(p.peak-1)*100;const tr=S.strategy==3?(pk<50?S.trail2:pk<150?S.trailMid:pk<400?S.trailHigh:S.trailTight):calm?S.trail2:p.bundled?Math.min(S.trailTight,S.trail):(p.peak-1)*100>=150?S.trailTight:S.trail;
    if((p.peak-1)*100>=(calm?S.trailArm2:S.trailArm)){p.trailOn=true;if(dd>=tr){sell(p,1,'Trailing-Stop: '+dd.toFixed(0)+'% unter Hoch (+'+((p.peak-1)*100).toFixed(0)+'%)');continue}}
    if((p.peak-1)*100>=S.lockArm&&g<=S.lockMin){sell(p,1,'Gewinn sichern: war +'+((p.peak-1)*100).toFixed(0)+'%, jetzt '+fPct(g,0));continue}
    if(!p.tp1&&g>=S.tp1){sell(p,S.tp1Pct/100,'Teilgewinn 1 bei '+fPct(g,0)+': Einsatz absichern').then(ok=>{if(ok)p.tp1=true});continue}
    if(p.tp1&&!p.tp2&&g>=S.tp2){sell(p,S.tp2Pct/100,'Teilgewinn 2 bei '+fPct(g,0)+', Rest läuft als Runner').then(ok=>{if(ok)p.tp2=true});continue}
    if(c.safe.loaded&&c.score<S.exitScore){p.lowT=p.lowT||now();if(now()-p.lowT>=45000){sell(p,1,'These gebrochen: Score '+c.score+' < '+S.exitScore+' seit 45 s');continue}}else p.lowT=0;
    const stag=(now()-p.peakT)/60000;
    if(stag>=(calm?S.stagMin2:S.stagMin)&&g<15){sell(p,1,'Kein neues Hoch seit '+stag.toFixed(0)+' Min., Momentum weg');continue}
    if((now()-p.t0)/60000>=S.maxHoldMin&&dd>10){sell(p,1,'Max. Haltedauer erreicht und unter Hoch');continue}
    if(p.failN>=3&&g<0){p.failN=0;S.slipSell=Math.min(50,S.slipSell+10);log('Verkauf scheitert wiederholt: Slippage-Toleranz auf '+S.slipSell+'% erhöht','bad')}
  }
  if(!ST.bot)return;
  if(S.copyOnly)return; // nur Copy-Trading: Käufe kommen aus copyBuy()
  if(ST.pos.length+(ST.buying||0)>=S.maxPos)return;
  const eq=equity();
  const cands=[...ST.coins.values()].filter(c=>c.verdict==='buy'&&fresh(c)&&!ST.seen.has(c.addr)&&!ST.pending.has(c.addr)&&c.mcap<=S.maxMcap).sort((a,b)=>b.score-a.score);
  for(const c of cands.slice(0,Math.max(0,S.maxPos-ST.pos.length-(ST.buying||0)))){
    let why='Score '+c.score+'/100';
    let size=Math.min(S.maxPosSol,eq*S.posPct/100);
    if(c.early&&S.strategy==3){size*=S.earlySize/100;why+=', Früheinstieg Micro-Cap ('+fUsd(c.mcap)+') mit '+S.earlySize+'% Größe'}
    c.entrySl=0;
    if(S.volStop&&S.strategy==3&&!(c.bundled&&S.bundleMode==1)){const st=clamp(Math.max(S.sl2,(c.chop||0)*1.3),S.sl2,Math.max(S.sl2,S.slMax));if(st>S.sl2){size*=S.sl2/st;why+=', Schwankung '+(c.chop||0).toFixed(0)+'% → Stop '+st.toFixed(0)+'%, Größe '+Math.round(S.sl2/st*100)+'%'}c.entrySl=st}
    if(c.bundled&&S.bundleMode==1){const k=clamp(.3+(c.demand-c.reqDemand)/100,.3,.8);size*=k;why+=', Bundle-Coin mit Nachfrage '+c.demand+'/100 → '+Math.round(k*100)+'% Größe'}
    const{x}=reserves(c);const imp=S.maxImpact/100;const capImp=x*(Math.sqrt(1+imp)-1)/(1-feePct(c));
    if(capImp<size){size=capImp;why+=', Größe durch Impact-Limit begrenzt'}
    if(size<0.02){ST.seen.add(c.addr);log(c.sym+' übersprungen: Pool zu dünn für sinnvolle Größe','');continue}
    buy(c,+size.toFixed(4),why);
  }
}

/* ================= Simulationsmarkt ================= */
const NAMES=['Gurke','Moon Otter','Pixel Pug','Bonk Jr','Kebab','Schnitzel','Lurch','Frosch','Quokka','Wurm','Nebel','Kuchen','Rakete','Bier','Tukan','Sumo','Zebra','Kiwi','Lama','Pinguin','Brezel','Hamster','Biber','Wal','Krake','Glitch','Turbo','Opa','Dackel','Mops','Ente','Igel'];
function spawnSim(){
  const n=NAMES[Math.floor(Math.random()*NAMES.length)];
  const sym=(n.replace(/\s/g,'').slice(0,5)+(Math.random()<.4?Math.floor(rnd(1,99)):'')).toUpperCase();
  const u=Math.random();
  const type=u<.25?'rug':u<.55?'dump':u<.8?'dead':u<.95?'runner':'mega';
  const addr='SIM'+Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,8);
  const c=newCoin({addr,sym,name:n,stage:'curve',dex:'pumpfun',createdAt:now()-rnd(0,90)*1000,rSol:30,rTok:1.073e9,sim:{type,phase:rnd(.6,1.4),rugAt:now()+rnd(60,420)*1000,devTok:0,holders:1}});
  const clean=type==='runner'||type==='mega'?Math.random()<.9:type==='rug'?Math.random()<.35:Math.random()<.7;
  const s=c.safe;s.loaded=true;s.mint=false;s.freeze=false;
  s.dev=clean?rnd(0,3):rnd(4,18);
  s.insiders=clean?rnd(0,6):rnd(8,40);
  s.top10=clean?rnd(8,22):rnd(22,55);
  s.topOne=clean?rnd(1.5,6):rnd(6,20);
  c.sim.devTok=s.dev/100*SUPPLY;
  c.soc={tw:Math.random()<(clean?.8:.5),tg:Math.random()<(clean?.6:.35),web:Math.random()<(clean?.5:.2)};
  c.profile=Math.random()<.2;
  c.trades=[];
  applyTrade(c,rnd(.3,2.5),true,true);
  ST.coins.set(addr,c);
}
function applyTrade(c,sol,isBuy,quiet){
  const fee=feePct(c);
  if(isBuy){const inS=sol*(1-fee);const out=c.rTok*inS/(c.rSol+inS);c.rSol+=inS;c.rTok-=out}
  else{const tok=sol;const out=c.rSol*tok/(c.rTok+tok);c.rSol-=out;c.rTok+=tok;sol=out}
  c.priceSol=c.rSol/c.rTok;
  if(c.trades)c.trades.push({t:now(),b:isBuy,sol});
  if(c.stage==='curve'&&c.rSol>=115){ // Graduation -> PumpSwap
    c.stage='amm';c.dex='pumpswap';c.safe.lp=100;c.rSol=c.rSol-30;c.rTok=c.rSol/c.priceSol;
    log(c.sym+' hat die Bonding Curve abgeschlossen und ist zu PumpSwap migriert (LP verbrannt).','',c.addr);
  }
}
function simTick(){
  const t=now();
  if(Math.random()<.22&&ST.coins.size<70)spawnSim();
  for(const c of ST.coins.values()){
    if(!c.sim)continue;
    const age=(t-c.createdAt)/1000, d=c.sim;
    let pb=.5,lam=2;
    switch(d.type){
      case'rug':pb=age<200?.62:.5;lam=3;break;
      case'dump':pb=age<90*d.phase?.68:.4;lam=age<300?3:1;break;
      case'dead':pb=.44;lam=age<120?1.6:.4;break;
      case'runner':pb=.57+.04*Math.sin(age/40);lam=2.5+Math.min(4,age/120);break;
      case'mega':pb=.6+.05*Math.sin(age/30);lam=3+Math.min(6,age/90);break;
    }
    const n=Math.floor(-Math.log(Math.random())*lam);
    for(let i=0;i<n;i++){
      const buyT=Math.random()<pb;
      const size=Math.exp(gauss()*.9-1.4)*(d.type==='mega'?1.6:1);
      if(buyT){applyTrade(c,size,true,true);if(Math.random()<.45){d.holders++}}
      else{const tok=Math.min(c.rTok*.05,size/c.priceSol);applyTrade(c,tok,false,true);if(Math.random()<.15)d.holders=Math.max(1,d.holders-1)}
    }
    if(d.type==='rug'&&t>d.rugAt&&!d.rugged){d.rugged=true;applyTrade(c,Math.max(d.devTok,.12*SUPPLY),false,true);if(c.stage==='amm'){c.rSol*=.04;c.rTok*=.04;c.safe.lp=0}c.safe.rugged=true}
    // Kennzahlen aus Trades
    const cut5=t-300000,cut60=t-3600000;c.trades=c.trades.filter(x=>x.t>cut60);
    let b5=0,s5=0,v5=0,b1=0,s1=0,v1=0;for(const x of c.trades){const usd=x.sol*ST.solUsd;if(x.t>cut5){x.b?b5++:s5++;v5+=usd}x.b?b1++:s1++;v1+=usd}
    c.tx={m5:{b:b5,s:s5},h1:{b:b1,s:s1}};c.vol={m5:v5,h1:v1};
    c.price=c.priceSol*ST.solUsd;c.mcap=c.price*SUPPLY;
    c.liqUsd=c.stage==='curve'?Math.max(0,c.rSol-30)*ST.solUsd*2:c.rSol*ST.solUsd*2;
    c.progress=c.stage==='curve'?clamp((c.rSol-30)/85*100,0,100):null;
    pushHist(c,c.price);
    const ago=(ms)=>{const h=c.hist;for(let i=h.length-1;i>=0;i--)if(h[i].t<=t-ms)return h[i].p;return h[0].p};
    c.chg={m5:(c.price/ago(300000)-1)*100,h1:(c.price/ago(3600000)-1)*100};
    const sh=c.safe.hHist;if(!sh.length||t-sh[sh.length-1].t>10000){sh.push({t,n:d.holders});if(sh.length>40)sh.shift()}
    c.safe.holders=d.holders;
    if(c.sim.rugged)c.safe.risks=[{name:'Dev hat verkauft',level:'danger'}];
    scoreCoin(c);
    // tote Coins entfernen
    if(age>1500&&!ST.pos.find(p=>p.addr===c.addr)&&(c.mcap<3500||age>3600)&&c.addr!==ST.sel)ST.coins.delete(c.addr);
  }
}

/* ================= Live-Daten ================= */
const LIVE={base:'',ok:false,rugQ:[],lastDisc:0};
const IS_NODE=typeof window==='undefined';
async function getJSON(url){
  const u=LIVE.base==='proxy'?'/proxy?url='+encodeURIComponent(url):url;
  let r=await fetch(u,{cache:'no-store',headers:IS_NODE?{'user-agent':'Mozilla/5.0 (X11; Linux x86_64) TiefseeTerminal/1.0','accept':'application/json'}:undefined});
  if(r.status===400&&LIVE.base==='proxy')r=await fetch(url,{cache:'no-store'}); // alter Server kennt den Host noch nicht
  if(!r.ok)throw new Error(r.status);return r.json();
}
async function detectLive(){
  if(typeof location!=='undefined'&&location.protocol.startsWith('http')){try{const r=await fetch('/health');if(r.ok&&(await r.json()).proxy){LIVE.base='proxy';return true}}catch(e){}}
  try{LIVE.base='direct';await getJSON('https://api.dexscreener.com/token-profiles/latest/v1');return true}catch(e){LIVE.base='';return false}
}
async function discover(){
  const addrs=new Map();
  const add=(a,o)=>{if(a&&!addrs.has(a))addrs.set(a,o||{})};
  // Neue Solana-Pools (inkl. pump.fun Bonding Curve) von GeckoTerminal, Low-Caps zuerst
  const gt=async q=>{try{const j=await getJSON('https://api.geckoterminal.com/api/v2/'+q);for(const p of j.data||[]){const at=p.attributes||{};const fdv=+at.fdv_usd||0;const name=at.name||'';
    if(!/\/ SOL$/.test(name))continue;if(fdv<S.minMcap||fdv>S.maxMcap)continue;const a=(p.relationships?.base_token?.data?.id||'').replace('solana_','');
    add(a,{gt:{liq:+at.reserve_in_usd||0,fdv,created:Date.parse(at.pool_created_at)||0,dex:p.relationships?.dex?.data?.id||'',sym:name.split(' / ')[0]}})}}catch(e){}};
  LIVE.gtN=(LIVE.gtN||0)+1;
  await gt('networks/solana/new_pools?page=1');
  const rot=['networks/solana/new_pools?page=2','networks/solana/dexes/pump-fun/pools?page=1&sort=h24_volume_usd_desc','networks/solana/new_pools?page=3','networks/solana/dexes/pump-fun/pools?page=2&sort=h24_volume_usd_desc','networks/solana/dexes/pumpswap/pools?page=1&sort=pool_created_at_desc','networks/solana/dexes/pumpswap/pools?page=1&sort=h24_volume_usd_desc','networks/solana/dexes/pumpswap/pools?page=2&sort=h24_volume_usd_desc'];
  await gt(rot[LIVE.gtN%rot.length]);
  try{const pr=await getJSON('https://api.dexscreener.com/token-profiles/latest/v1');for(const x of pr||[])if(x.chainId==='solana')add(x.tokenAddress,{profile:true,links:x.links})}catch(e){}
  try{const bo=await getJSON('https://api.dexscreener.com/token-boosts/latest/v1');for(const x of bo||[])if(x.chainId==='solana')add(x.tokenAddress,{boost:x.totalAmount||x.amount||1,links:x.links})}catch(e){}
  for(const[a,o]of addrs){
    let c=ST.coins.get(a);
    if(!c){if((ST.gone.get(a)||0)>now()-1800000)continue;c=newCoin({addr:a});ST.coins.set(a,c)}
    if(o.profile)c.profile=true;if(o.boost)c.boost=o.boost;
    if(o.links)for(const l of o.links){const t=(l.type||l.label||'').toLowerCase(),u=(l.url||'');if(t.includes('twitter')||u.includes('x.com')||u.includes('twitter.com'))c.soc.tw=true;else if(t.includes('telegram')||u.includes('t.me'))c.soc.tg=true;else if(t.includes('web')||l.label==='Website')c.soc.web=true}
    if(o.gt){const x=o.gt;if(c.sym==='?')c.sym=x.sym;c.gtLiq=x.liq;if(!c.mcap)c.mcap=x.fdv;if(x.created)c.createdAt=Math.min(c.createdAt,x.created);
      if(x.dex==='pump-fun'){c.stage='curve';c.safe.mint=false;c.safe.freeze=false}}
  }
  // Begrenzen: alte, schwache Coins raus
  if(ST.coins.size>160){ // tote/alte Coins zuerst raus, neue (<10 Min. beobachtet) bleiben geschützt
    const t=now(),held=new Set(ST.pos.map(p=>p.addr));
    const val=c=>(t-(c.addedAt||0)<600000?1e6:0)+((c.tx?.m5?.b||0)+(c.tx?.m5?.s||0))*5+(c.vol?.m5||0)/100+(c.score||0)-Math.min(600,(t-c.createdAt)/60000);
    const arr=[...ST.coins.values()].filter(c=>!held.has(c.addr)&&c.addr!==ST.sel).sort((a,b)=>val(a)-val(b));
    for(const c of arr.slice(0,ST.coins.size-160)){ST.coins.delete(c.addr);ST.gone.set(c.addr,t)}
    if(ST.gone.size>3000)for(const[k,v]of ST.gone)if(v<t-1800000)ST.gone.delete(k)}
}
async function refreshPairs(only){
  const list=only||[...ST.coins.keys()];
  for(let i=0;i<list.length;i+=30){
    const chunk=list.slice(i,i+30);
    let pairs=[];try{pairs=await getJSON('https://api.dexscreener.com/tokens/v1/solana/'+chunk.join(','))}catch(e){continue}
    const best=new Map();
    for(const p of pairs||[]){const a=p.baseToken?.address;if(!a||!ST.coins.has(a))continue;const o=best.get(a);if(!o||(p.liquidity?.usd||0)>(o.liquidity?.usd||0))best.set(a,p)}
    for(const[a,p]of best){
      const c=ST.coins.get(a);
      c.sym=p.baseToken.symbol||c.sym;c.name=p.baseToken.name||c.name;c.url=p.url||'';c.pair=p.pairAddress||c.pair;
      const keep=c.rt&&!c.rtBad&&now()-c.rt<15000?{price:c.price,priceSol:c.priceSol,rSol:c.rSol,rTok:c.rTok,mcap:c.mcap,liqUsd:c.liqUsd,progress:c.progress,stage:c.stage,dex:c.dex}:null;
      const isSol=p.quoteToken?.address==='So11111111111111111111111111111111111111112'||/^W?SOL$/i.test(p.quoteToken?.symbol||'');
      c.price=+p.priceUsd||c.price;
      if(isSol&&+p.priceNative){c.dsPx=+p.priceNative;c.priceSol=+p.priceNative;if(c.price){const px=c.price/c.priceSol;ST.solUsd=LIVE.solOk?ST.solUsd*.8+px*.2:px;LIVE.solOk=true;store.set('solUsd',ST.solUsd)}}else if(c.price)c.priceSol=c.price/ST.solUsd;
      c.quoteSol=isSol;c.quoteSym=p.quoteToken?.symbol||'?';
      if(c.rt&&isSol&&+p.priceNative&&c.priceSol>0){const q=c.priceSol/+p.priceNative;if(q>2.5||q<.4){c.rtBad=true;c.rt=0;rtUnsub('c:'+c.addr);rtUnsub('t:'+c.addr);rtUnsub('s:'+c.addr)}}
      c.mcap=p.marketCap||p.fdv||c.mcap;c.liqUsd=p.liquidity?.usd||c.gtLiq||0;c.upd=now();c.nUpd=(c.nUpd||0)+1;
      c.dex=p.dexId||c.dex;c.stage=c.dex==='pumpfun'?'curve':'amm';
      if(c.stage==='amm'&&p.liquidity?.usd){
        // Reserven immer in SOL-Äquivalent rechnen, auch wenn der Pool gegen USDC o. Ä. gelistet ist
        if(isSol&&p.liquidity.quote&&p.liquidity.base){c.rSol=p.liquidity.quote;c.rTok=p.liquidity.base}
        else{c.rSol=p.liquidity.usd/2/ST.solUsd;c.rTok=c.priceSol>0?c.rSol/c.priceSol:0}
      }else if(c.stage==='amm'){c.rSol=0;c.rTok=0}
      if(c.stage==='curve'&&c.priceSol>0){ // pump.fun Curve: x*y=k mit 30 virtuellen SOL und 1,073 Mrd. virtuellen Token
        const K=30*1.073e9;c.rSol=Math.sqrt(c.priceSol*K);c.rTok=K/c.rSol;c.progress=clamp((c.rSol-30)/85*100,0,100);
        if(!c.liqUsd)c.liqUsd=Math.max(0,c.rSol-30)*ST.solUsd*2}
      if(c.stage==='curve'){c.safe.mint=c.safe.mint??false;c.safe.freeze=c.safe.freeze??false}
      const tx=p.txns||{};c.tx={m5:{b:tx.m5?.buys||0,s:tx.m5?.sells||0},h1:{b:tx.h1?.buys||0,s:tx.h1?.sells||0}};
      c.vol={m5:p.volume?.m5||0,h1:p.volume?.h1||0};c.chg={m5:p.priceChange?.m5||0,h1:p.priceChange?.h1||0};
      if(p.pairCreatedAt)c.createdAt=Math.min(c.createdAt,p.pairCreatedAt);
      const inf=p.info||{};for(const s of inf.socials||[]){if(s.type==='twitter')c.soc.tw=true;if(s.type==='telegram')c.soc.tg=true}if((inf.websites||[]).length)c.soc.web=true;
      if(p.boosts?.active)c.boost=p.boosts.active;
      if(keep)Object.assign(c,keep);else pushHist(c,c.price); // Echtzeit-Werte haben Vorrang
      if(!c.safe.loaded&&!LIVE.rugQ.includes(a)&&c.mcap<=S.maxMcap)LIVE.rugQ.push(a);
    }
  }
  for(const c of ST.coins.values()){scoreCoin(c)}
}
async function rugTick(){
  // Halte- und Top-Kandidaten regelmäßig neu prüfen
  if(!LIVE.rugQ.length){const re=[...ST.coins.values()].filter(c=>c.safe.loaded&&(ST.pos.find(p=>p.addr===c.addr)||c.verdict==='buy')&&now()-(c.safe.t||0)>(ST.pos.find(p=>p.addr===c.addr&&p.bundled)?50000:150000)).map(c=>c.addr);LIVE.rugQ.push(...re.slice(0,4))}
  const a=LIVE.rugQ.shift();if(!a)return;const c=ST.coins.get(a);if(!c)return;
  try{const r=await getJSON('https://api.rugcheck.xyz/v1/tokens/'+a+'/report');parseRug(c,r)}catch(e){c.safe.err=(c.safe.err||0)+1;if(c.safe.err<3)LIVE.rugQ.push(a)}
  scoreCoin(c);dirty.all=true;
}
function parseRug(c,r){
  const s=c.safe;s.loaded=true;s.t=now();
  const tk=r.token||{};
  s.mint=!!(r.mintAuthority??tk.mintAuthority);s.freeze=!!(r.freezeAuthority??tk.freezeAuthority);
  const lpAcc=new Set();let lp=null;
  for(const m of r.markets||[]){[m.pubkey,m.liquidityA,m.liquidityB,m.liquidityAAccount,m.liquidityBAccount].forEach(x=>x&&lpAcc.add(x));const v=m.lp?.lpLockedPct;if(v!=null)lp=Math.max(lp??0,v)}
  if(lp!=null)s.lp=lp;
  const ka=r.knownAccounts||{};for(const k in ka)if(/AMM|LOCKER|CURVE|POOL/i.test((ka[k].type||'')+' '+(ka[k].name||'')))lpAcc.add(k);
  const hs=(r.topHolders||[]).filter(h=>!lpAcc.has(h.address)&&!lpAcc.has(h.owner)&&!(h.pct>40&&c.stage==='curve'));
  if(r.creator){const ch=(r.topHolders||[]).find(h=>h.owner===r.creator);if(ch)s.devHold=+ch.pct}
  if(hs.length){s.top10=hs.slice(0,10).reduce((x,h)=>x+(+h.pct||0),0);s.topOne=+hs[0].pct||0;s.insiders=hs.filter(h=>h.insider).reduce((x,h)=>x+(+h.pct||0),0)}
  if(r.graphInsidersDetected>0&&s.insiders!=null)s.insiders=Math.max(s.insiders,Math.min(40,r.graphInsidersDetected*1.5));
  const sup=tk.supply&&tk.decimals!=null?tk.supply/10**tk.decimals:null;
  if(r.creatorBalance!=null&&sup)s.dev=r.creatorBalance/10**(tk.decimals||6)/sup*100;if(s.devHold!=null)s.dev=Math.max(s.dev||0,s.devHold);
  if(r.totalHolders!=null){s.holders=r.totalHolders;s.hHist.push({t:now(),n:r.totalHolders});if(s.hHist.length>40)s.hHist.shift()}
  s.risks=(r.risks||[]).map(x=>({name:x.name,level:x.level}));
  s.rugged=!!r.rugged;
}
function livePriceTick(){ // leichte Live-Aktualisierung zwischen Abfragen nicht erfinden: nur Kennzahlen neu bewerten
  for(const c of ST.coins.values())scoreCoin(c);
}

/* ================= Echtzeit über Solana-RPC (WebSocket) ================= */
// Bonding Curve: Konto der Curve direkt abonnieren. PumpSwap: die beiden Pool-Tresore abonnieren.
// Jeder Trade ändert diese Konten, der Bot sieht den neuen Preis also sofort statt alle 4 s.
const RT={ws:null,open:false,id:1,subs:new Map(),pend:new Map(),wanted:new Set(),n:0,lastMsg:0,lastBot:0};
const WSOL='So11111111111111111111111111111111111111112';
const B58='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const b58=u=>{let n=0n;for(const x of u)n=n*256n+BigInt(x);let s='';while(n>0n){s=B58[Number(n%58n)]+s;n/=58n}for(const x of u){if(x)break;s='1'+s}return s};
const b64u8=b=>Uint8Array.from(atob(b),x=>x.charCodeAt(0));
const rtKey=()=>{try{return localStorage.getItem('tiefsee_helius')||''}catch(e){return''}};
const rtHttp=()=>rtKey()?'https://mainnet.helius-rpc.com/?api-key='+encodeURIComponent(rtKey()):'https://solana-rpc.publicnode.com';
const rtWs=()=>rtKey()?'wss://mainnet.helius-rpc.com/?api-key='+encodeURIComponent(rtKey()):'wss://solana-rpc.publicnode.com';
async function rpc(m,p){const r=await fetch(rtHttp(),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p})});const j=await r.json();if(j.error)throw new Error(j.error.message);return j.result}
function rtConnect(){
  try{RT.ws=new WebSocket(rtWs())}catch(e){return}
  RT.ws.onopen=()=>{RT.open=true;RT.subs.clear();RT.pend.clear();log('Echtzeit-Verbindung zur Blockchain steht ('+(rtKey()?'Helius':'öffentlicher Knoten')+').')};
  RT.ws.onclose=()=>{RT.open=false;RT.subs.clear();RT.pend.clear();COPY.subs.clear();COPY.bySid.clear();wait(3000).then(rtConnect)};
  RT.ws.onerror=()=>{};
  RT.ws.onmessage=e=>{let d;try{d=JSON.parse(e.data)}catch(x){return}
    if(d.id&&COPY.pend.has(d.id)){const w=COPY.pend.get(d.id);COPY.pend.delete(d.id);if(d.result!=null){COPY.subs.set(w,d.result);COPY.bySid.set(d.result,w)}return}
    if(d.id&&RT.pend.has(d.id)){const k=RT.pend.get(d.id);RT.pend.delete(d.id);if(d.result!=null){RT.subs.set(k.key,{sid:d.result,...k});RT.bySid.set(d.result,k)}return}
    if(d.method==='logsNotification'){try{copyOnLog(d.params)}catch(x){}return}
    if(d.method==='accountNotification'){const k=RT.bySid.get(d.params.subscription);if(k)rtUpdate(k,d.params.result.value)}};
}
RT.bySid=new Map();
function rtSub(key,acct,enc,meta){if(!RT.open||RT.subs.has(key)||[...RT.pend.values()].some(x=>x.key===key))return;const id=++RT.id;RT.pend.set(id,{key,acct,...meta});RT.ws.send(JSON.stringify({jsonrpc:'2.0',id,method:'accountSubscribe',params:[acct,{encoding:enc,commitment:'processed'}]}))}
function rtUnsub(key){const s=RT.subs.get(key);if(!s)return;RT.subs.delete(key);RT.bySid.delete(s.sid);if(RT.open)RT.ws.send(JSON.stringify({jsonrpc:'2.0',id:++RT.id,method:'accountUnsubscribe',params:[s.sid]}))}
function rtApply(c){
  c.priceSol=c.rSol/c.rTok;c.rtPx=c.priceSol;c.price=c.priceSol*ST.solUsd;c.mcap=c.price*SUPPLY;c.rt=now();c.upd=now();
  if(c.stage==='curve'){c.progress=clamp((c.rSol-30)/85*100,0,100);c.liqUsd=Math.max(0,c.rSol-30)*ST.solUsd*2}else c.liqUsd=c.rSol*ST.solUsd*2;
  pushHist(c,c.price);RT.n++;RT.lastMsg=now();
  // Halte-Positionen sofort prüfen statt erst beim nächsten Takt
  if(ST.pos.some(p=>p.addr===c.addr)&&now()-RT.lastBot>250){RT.lastBot=now();try{scoreCoin(c);botTick()}catch(e){}}
}
function rtUpdate(k,v){
  const c=ST.coins.get(k.addr);if(!c||!v)return;
  if(k.kind==='curve'){const raw=b64u8(v.data[0]);if(raw.length<49)return;const dv=new DataView(raw.buffer);
    const vTok=Number(dv.getBigUint64(8,true))/1e6,vSol=Number(dv.getBigUint64(16,true))/1e9,done=raw[48];
    if(vTok>0&&vSol>0){c.stage='curve';c.rSol=vSol;c.rTok=vTok;rtApply(c)}
    if(done){c.stage='amm';c.dex='pumpswap';rtUnsub(k.key);if(!c.gradLog){c.gradLog=1;log(c.sym+': Bonding Curve abgeschlossen (Echtzeit).','',c.addr)}}}
  else if(k.kind==='vault'){const amt=v.data?.parsed?.info?.tokenAmount?.uiAmount;if(amt==null)return;
    if(k.side==='sol')c._vSol=amt;else c._vTok=amt;
    if(c._vSol>0&&c._vTok>0){c.rSol=c._vSol;c.rTok=c._vTok;rtApply(c)}}
}
async function rtFetch(c){ // Pool-Reserven einmal direkt per RPC lesen
  try{
    if(c.stage==='curve'&&c.dex==='pumpfun'&&c.pair){const a=await rpc('getAccountInfo',[c.pair,{encoding:'base64',commitment:'processed'}]);rtUpdate({kind:'curve',addr:c.addr,key:'c:'+c.addr},a?.value)}
    else if(c.dex==='pumpswap'&&c.pair){const v=await rtPool(c);if(!v)return false;const a=await rpc('getMultipleAccounts',[[v.tok,v.sol],{encoding:'jsonParsed',commitment:'processed'}]);const[t,so]=a?.value||[];rtUpdate({kind:'vault',side:'tok',addr:c.addr},t);rtUpdate({kind:'vault',side:'sol',addr:c.addr},so)}
    else return false;
  }catch(e){return false}
  return !!(c.rt&&now()-c.rt<3000);
}
async function rtPool(c){ // PumpSwap-Pool: Tresor-Adressen aus dem Pool-Konto lesen (einmal pro Coin)
  if(c._vaults!==undefined)return c._vaults;c._vaults=null;
  try{const a=await rpc('getAccountInfo',[c.pair,{encoding:'base64'}]);if(!a?.value||a.value.owner!=='pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA')return null;
    const raw=b64u8(a.value.data[0]);const k=o=>b58(raw.slice(o,o+32));const baseMint=k(43),quoteMint=k(75);
    if(baseMint===c.addr&&quoteMint===WSOL)c._vaults={tok:k(139),sol:k(171)};}catch(e){c._vaults=undefined}
  return c._vaults}

/* ================= Copy-Trading (nur Demo) =================
   1. Lernen: Bei Coins aus der Schatten-Auswertung, die danach stark gestiegen (Gewinner) oder abgestürzt sind (Verlierer),
      werden die Wallets gesammelt, die VOR dem Signal gekauft haben. Wallets, die früh in mehreren Gewinnern und selten in
      Verlierern waren, kommen auf die Beobachtungsliste.
   2. Beobachten: logsSubscribe je Wallet (Helius). Kauft eine Wallet einen Coin, kauft der Bot mit realistischer Verzögerung nach;
      verkauft sie, verkauft der Bot auch. Ergebnis je Wallet wird mitgeschrieben, schlechte Wallets fliegen raus.
   Keine Wallet, keine Keys, keine echten Orders: nur Beobachtung öffentlicher Transaktionen. */
const COPY={w:store.get('copyW',{}),done:new Set(store.get('copyDone',[])),subs:new Map(),bySid:new Map(),pend:new Map(),seenSig:new Set(),chk:new Map(),snap:new Map(),hr:{t:0,n:0},busy:false,q:[],last:new Map(),bt:new Map(),n:{log:0,tx:0,buy:0,sell:0}};
const SYS=new Set(['11111111111111111111111111111111','TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA','ComputeBudget111111111111111111111111111111']);
function copySave(){store.set('copyW',COPY.w);store.set('copyDone',[...COPY.done].slice(-600))}
async function txWalletDeltas(sig){ // Token-Änderungen je Unterzeichner-Wallet aus einer Transaktion
  let tx=null;for(let i=0;i<3&&!tx;i++){try{tx=await rpc('getTransaction',[sig,{encoding:'jsonParsed',maxSupportedTransactionVersion:0,commitment:'confirmed'}])}catch(e){}if(!tx)await wait(500)}
  COPY.n.tx++;if(!tx||tx.meta?.err)return null;
  const keys=(tx.transaction?.message?.accountKeys||[]).map(k=>typeof k==='string'?{pubkey:k,signer:false}:k);
  const signers=new Set(keys.filter(k=>k.signer).map(k=>k.pubkey));
  const m=new Map();const add=(b,sgn)=>{if(!b||!signers.has(b.owner)||b.mint===WSOL)return;const k=b.owner+'|'+b.mint;m.set(k,(m.get(k)||0)+sgn*(+b.uiTokenAmount?.uiAmount||0))};
  for(const b of tx.meta?.preTokenBalances||[])add(b,-1);for(const b of tx.meta?.postTokenBalances||[])add(b,1);
  const out=[];for(const[k,v]of m){if(Math.abs(v)<1e-9)continue;const[owner,mint]=k.split('|');out.push({owner,mint,d:v,post:0})}
  for(const o of out){const pb=(tx.meta?.postTokenBalances||[]).find(b=>b.owner===o.owner&&b.mint===o.mint);o.post=+pb?.uiTokenAmount?.uiAmount||0}
  return{t:(tx.blockTime||0)*1000,out};
}
async function copySnap(x){ // beim Signal sofort die Käufe der letzten 10 Min. merken (später sind sie unter Tausenden neuen Transaktionen begraben)
  if(!rtKey())return;try{const r=await rpc('getSignaturesForAddress',[x.a,{limit:1000}]);
    const sg=r.filter(s=>!s.err&&s.blockTime&&s.blockTime*1000>=x.t-600000).map(s=>s.signature);
    COPY.snap.set(x.a+'|'+x.t,sg.slice(-40));if(COPY.snap.size>500)COPY.snap.delete(COPY.snap.keys().next().value)}catch(e){}}
async function copyLearn(){ // Wallets aus der Schatten-Auswertung lernen
  if(!S.copy||ST.mode!=='live'||!rtKey()||COPY.busy)return;COPY.busy=true;
  try{
    const cand=(ST.shadow||[]).filter(x=>x.done&&now()-x.t<3*3600000&&!COPY.done.has(x.a+'|'+x.t)&&(x.mx>=2||(x.mn<=0.6&&x.mx<1.15))).sort((a,b)=>b.t-a.t).slice(0,2); // neueste zuerst: ältere Coins haben zu viele spätere Transaktionen
    for(const x of cand){
      COPY.done.add(x.a+'|'+x.t);const win=x.mx>=2;
      // Signaturen rund um das Signal: frühe Käufer = in den 10 Min. vor dem Signal
      const snap=COPY.snap.get(x.a+'|'+x.t);let sigs=[],before;
      if(!snap)for(let pg=0;pg<8;pg++){const r=await rpc('getSignaturesForAddress',[x.a,{limit:1000,before}]).catch(()=>[]);if(!r.length)break;sigs.push(...r);before=r[r.length-1].signature;if((r[r.length-1].blockTime||0)*1000<x.t-600000)break}
      const early=snap?snap.map(signature=>({signature})):sigs.filter(s=>!s.err&&s.blockTime&&s.blockTime*1000<=x.t&&s.blockTime*1000>=x.t-600000)
        .slice(-40);
      const buyers=new Set();
      for(const s of early){const r=await txWalletDeltas(s.signature);await wait(120);if(!r)continue;for(const o of r.out)if(o.mint===x.a&&o.d>0&&!SYS.has(o.owner))buyers.add(o.owner)}
      for(const w of buyers){const e=COPY.w[w]||(COPY.w[w]={win:0,lose:0,n:0,pnl:0,t:now()});if(win)e.win++;else e.lose++;e.t=now()}
      log('Copy-Lernen: '+x.s+' ('+(win?'Gewinner, Hoch ×'+x.mx:'Verlierer')+'): '+buyers.size+' frühe Käufer erfasst.');
    }
    // Liste klein halten: alte Wallets ohne Treffer entfernen
    const ks=Object.keys(COPY.w);if(ks.length>3000){ks.sort((a,b)=>(COPY.w[a].win*2-COPY.w[a].lose)-(COPY.w[b].win*2-COPY.w[b].lose));for(const k of ks.slice(0,ks.length-3000))delete COPY.w[k]}
    // Kandidaten prüfen: wie oft handelt die Wallet? Dauerfeuer-Bots (Sniper, MEV) und Wallets mit nur zufälligen Treffern aussortieren
    for(const[w,e]of Object.entries(COPY.w).filter(([w,e])=>e.win>=S.copyMinWins&&e.win>=e.lose*1.5&&!e.chk&&!e.off).slice(0,5)){
      try{const r=await rpc('getSignaturesForAddress',[w,{limit:1000}]);e.chk=now();
        const ts=r.filter(x=>x.blockTime).map(x=>x.blockTime*1000);const span=ts.length>1?(ts[0]-ts[ts.length-1])/3600000:0;
        e.txh=span>0?+(ts.length/span).toFixed(1):ts.length;e.age=ts.length?Math.round((now()-ts[ts.length-1])/3600000):0;
        e.bot=e.txh>S.copyBotTxh; // zu viele Transaktionen pro Stunde: Bot, nicht kopierbar
        log('Copy-Prüfung '+w.slice(0,4)+'…: '+e.win+' frühe Gewinner, '+e.lose+' Verlierer, '+e.txh+' Tx/Std.'+(e.bot?' → aussortiert (Dauerfeuer-Bot)':' → beobachtet'));
        await wait(200)}catch(x){}}
    copySave();
  }catch(e){}finally{COPY.busy=false}
}
function copyRank(){ // beste Wallets: früh in mehreren Gewinnern, selten in Verlierern, geprüft (kein Dauerfeuer-Bot), eigene Copy-Bilanz nicht negativ
  return Object.entries(COPY.w).filter(([w,e])=>e.win>=S.copyMinWins&&e.win>=e.lose*1.5&&!(e.n>=3&&e.pnl<0)&&!e.off&&e.chk&&!((e.txh||0)>S.copyBotTxh))
    .sort((a,b)=>(b[1].win*2-b[1].lose+b[1].pnl*5)-(a[1].win*2-a[1].lose+a[1].pnl*5)).slice(0,S.copyMax).map(([w])=>w);
}
function copyTick(){ // Abos für die beobachteten Wallets pflegen
  if(!S.copy||ST.mode!=='live'||!RT.open)return;
  const want=new Set(copyRank());
  for(const w of want)if(!COPY.subs.has(w)&&![...COPY.pend.values()].includes(w)){const id=++RT.id;COPY.pend.set(id,w);RT.ws.send(JSON.stringify({jsonrpc:'2.0',id,method:'logsSubscribe',params:[{mentions:[w]},{commitment:'confirmed'}]}))}
  for(const[w,sid]of COPY.subs)if(!want.has(w)){COPY.subs.delete(w);COPY.bySid.delete(sid);RT.ws.send(JSON.stringify({jsonrpc:'2.0',id:++RT.id,method:'logsUnsubscribe',params:[sid]}))}
}
function copyOnLog(pr){
  const w=COPY.bySid.get(pr.subscription);const v=pr.result?.value;if(!w||!v||v.err)return;
  if(COPY.seenSig.has(v.signature))return;COPY.seenSig.add(v.signature);if(COPY.seenSig.size>5000)COPY.seenSig.clear();
  COPY.n.log++;
  // RPC-Guthaben schonen: ohne eigene Position höchstens 1 Abfrage je Wallet in 20 s, insgesamt max. 600 je Stunde
  const t=now(),held=ST.pos.some(p=>p.copyW===w);if(!held&&t-(COPY.chk.get(w)||0)<20000)return;
  if(t-COPY.hr.t>3600000){COPY.hr={t,n:0}}if(COPY.hr.n>=600&&!held)return;COPY.hr.n++;COPY.chk.set(w,t);
  copyHandle(w,v.signature);
}
async function copyHandle(w,sig){
  const r=await txWalletDeltas(sig);if(!r)return;
  for(const o of r.out){if(o.owner!==w)continue;
    if(o.d>0){if(!COPY.bt.has(w+o.mint))COPY.bt.set(w+o.mint,now());if(COPY.bt.size>3000)for(const[k,t]of COPY.bt)if(now()-t>3600000)COPY.bt.delete(k);await copyBuy(w,o.mint)}
    else{const bt=COPY.bt.get(w+o.mint);if(bt){COPY.bt.delete(w+o.mint);const held=(now()-bt)/1000,e=COPY.w[w];
        if(e){e.hold=(e.hold||[]).concat(Math.round(held)).slice(-10);if(held<S.copyMinHold){e.flip=(e.flip||0)+1;
          if(e.flip>=2&&!e.off){e.off=true;e.offWhy='Schnell-Flipper';log('Copy: Wallet '+w.slice(0,4)+'… aussortiert: verkauft '+e.flip+'× innerhalb von '+S.copyMinHold+' s nach dem Kauf (zuletzt nach '+held.toFixed(1)+' s). Da kommen wir immer zu spät.','bad')}}copySave()}}const p=ST.pos.find(x=>x.addr===o.mint);if(p&&ST.bot&&(o.post<=0||(-o.d)/(o.post-o.d)>=.5)){COPY.n.sell++;sell(p,1,'Copy: Wallet '+w.slice(0,4)+'… verkauft ('+Math.round((-o.d)/(o.post-o.d)*100)+'% ihrer Menge)')}}}
}
async function copyBuy(w,mint){
  if(!ST.bot||ST.seen.has(mint)||ST.pending.has(mint)||ST.pos.some(p=>p.addr===mint))return;
  if(ST.pos.length+(ST.buying||0)>=S.maxPos)return;
  if(now()-(COPY.last.get(w)||0)<300000)return; // höchstens 1 Kopie je Wallet in 5 Min.
  let c=ST.coins.get(mint);if(!c){c=newCoin({addr:mint});ST.coins.set(mint,c)}
  if(!c.pair||now()-(c.upd||0)>20000)await refreshPairs([mint]);
  const why=x=>{log('Copy '+(c.sym||mint.slice(0,4))+' übersprungen: '+x,'',mint)};
  if(!c.pair)return why('kein Pool bei DexScreener');
  if(!(c.dex==='pumpfun'||c.dex==='pumpswap'))return why('Börse '+c.dex+' ohne Echtzeit-Kurs');
  if(c.quoteSol===false)return why('nicht gegen SOL gehandelt');
  if(c.mcap>S.copyMaxMcap)return why('Market Cap '+fUsd(c.mcap)+' zu hoch');
  if(c.safe.loaded&&c.hard.length)return why(c.hard[0]);
  if(c.liqUsd<3000)return why('Liquidität unter $3K');
  const e0=COPY.w[w]||{},strong=(e0.win||0)>=S.copyStrongWins;
  const eq=equity();let size=Math.min(S.maxPosSol,eq*S.posPct/100)*(strong?1:.5);
  const{x}=reserves(c);const capImp=x*(Math.sqrt(1+S.maxImpact/100)-1)/(1-feePct(c));if(capImp<size)size=capImp;
  if(size<0.02)return why('Pool zu dünn');
  COPY.last.set(w,now());COPY.n.buy++;c.copyW=w;
  const e=COPY.w[w]||{};await buy(c,+size.toFixed(4),'Copy: Wallet '+w.slice(0,4)+'… ('+(e.win||0)+' frühe Gewinner, '+(strong?'starke Wallet, volle Größe':'Test-Wallet, halbe Größe')+', Copy-Bilanz '+((e.pnl||0)>=0?'+':'')+(e.pnl||0).toFixed(3)+' SOL)');
  c.copyW=null;
}
function copyResult(w,pnl){const e=COPY.w[w]||(COPY.w[w]={win:0,lose:0,n:0,pnl:0,t:now()});e.n++;e.pnl+=pnl;
  if(e.n>=3&&e.pnl<0&&!e.off){e.off=true;log('Copy: Wallet '+w.slice(0,4)+'… aussortiert (Bilanz '+e.pnl.toFixed(3)+' SOL nach '+e.n+' Kopien).','bad')}copySave()}
async function rtSync(){
  if(ST.mode!=='live'||!S.realtime)return;
  if(!RT.ws||RT.ws.readyState>1){rtConnect();return}
  if(!RT.open)return;
  const held=new Set(ST.pos.map(p=>p.addr));
  const list=[...ST.coins.values()].filter(c=>c.pair&&c.quoteSol&&!c.rtBad&&(held.has(c.addr)||((c.verdict==='buy'||c.verdict==='watch')&&c.score>=S.entryScore-10)))
    .sort((a,b)=>held.has(b.addr)-held.has(a.addr)||b.score-a.score).slice(0,S.rtMax);
  const want=new Set();
  for(const c of list){
    if(c.stage==='curve'&&c.dex==='pumpfun'){want.add('c:'+c.addr);rtSub('c:'+c.addr,c.pair,'base64',{kind:'curve',addr:c.addr})}
    else if(c.dex==='pumpswap'){const v=await rtPool(c);if(v){want.add('t:'+c.addr);want.add('s:'+c.addr);rtSub('t:'+c.addr,v.tok,'jsonParsed',{kind:'vault',side:'tok',addr:c.addr});rtSub('s:'+c.addr,v.sol,'jsonParsed',{kind:'vault',side:'sol',addr:c.addr})}}
  }
  for(const k of [...RT.subs.keys()])if(!want.has(k))rtUnsub(k);
  // Absicherung: gehaltene Coins ohne frische Echtzeit-Meldung direkt per RPC abfragen
  for(const c of list){if(!held.has(c.addr)&&c.rt&&((c.score||0)<S.entryScore||now()-c.rt<20000))continue;if(c.rt&&now()-c.rt<4000)continue;
    try{if(c.stage==='curve'&&c.dex==='pumpfun'){const a=await rpc('getAccountInfo',[c.pair,{encoding:'base64',commitment:'processed'}]);rtUpdate({kind:'curve',addr:c.addr,key:'c:'+c.addr},a?.value)}
      else if(c._vaults){const a=await rpc('getMultipleAccounts',[[c._vaults.tok,c._vaults.sol],{encoding:'jsonParsed',commitment:'processed'}]);
        const[t,so]=a?.value||[];rtUpdate({kind:'vault',side:'tok',addr:c.addr},t);rtUpdate({kind:'vault',side:'sol',addr:c.addr},so)}}catch(e){}}
  const pill=$('#rtTxt');if(pill)pill.textContent=RT.open?'Echtzeit: '+[...new Set([...RT.subs.values()].map(x=>x.addr))].length+' Coins':'Echtzeit: verbinde…';
}

/* ================= Engine-Start (Browser lokal und Server) ================= */
async function startEngine(opt={}){
  // Einmaliger Neustart auf Wunsch: frisches Demo-Konto mit 1 SOL
  if(!store.get('reset_1sol_v2',false)){store.set('reset_1sol_v2',true);S.startSol=1;S.posPct=25;store.set('set',S);store.set('acct',null);store.set('reset_1sol',true);
    Object.assign(ST,{cash:1,pos:[],trades:[],realized:0,feesPaid:0,slipCost:0,wins:0,losses:0});ST.seen.clear();setTimeout(()=>log('Demo-Konto gestartet mit 1 SOL. Positionsgröße 25% der Equity.'),300)}
  let live=opt.sim?false:await detectLive();
  while(!live&&opt.forceLive){console.log('Daten-APIs nicht erreichbar, neuer Versuch in 15 s');await wait(15000);live=await detectLive()}
  if(live){
    ST.mode='live';ST.solUsd=store.get('solUsd',ST.solUsd);
    restoreAcct();
    log('Live-Modus: Verbindung zu den Daten-APIs steht ('+(LIVE.base==='proxy'?'über lokalen Server':opt.server?'Server':'direkt')+').');
    discover();every(discover,15000);every(refreshPairs,4000);every(rugTick,2200);every(rtSync,3000);every(copyTick,10000);every(copyLearn,120000);
  }else{
    ST.mode='sim';SPEED=4;
    log('Simulationsmodus: synthetischer Markt mit realistischer AMM-Mechanik. SOL-Preis fest auf $'+ST.solUsd+'.');
    for(let i=0;i<14;i++)spawnSim();
    for(let k=0;k<60;k++){for(const c of ST.coins.values())c.createdAt-=1000;simTick()}
    every(simTick,1000/SPEED);
  }
  every(botTick,1000/SPEED);every(()=>saveAcct(),5000);
  return live;
}

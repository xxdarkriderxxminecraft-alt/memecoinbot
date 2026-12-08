/* Server-Schnittstelle: wird zusammen mit engine.js im selben Gültigkeitsbereich ausgeführt. Nur Demo-Geld. */
globalThis.API={
  state(q){
    const sel=q.get('sel')||'',hf=+q.get('hf')||0;
    const held=new Set(ST.pos.map(p=>p.addr));
    const slim=c=>({addr:c.addr,sym:c.sym,name:c.name,mcap:c.mcap,liqUsd:c.liqUsd,chg:c.chg,createdAt:c.createdAt,stage:c.stage,progress:c.progress,
      safe:{mint:c.safe.mint,freeze:c.safe.freeze,lp:c.safe.lp,top10:c.safe.top10,insiders:c.safe.insiders,dev:c.safe.dev},verdict:c.verdict,score:c.score});
    const full=c=>{const o={};for(const k in c){if(k==='hist'||k[0]==='_')continue;o[k]=c[k]}return o};
    const coins=[],fl=[];
    for(const c of ST.coins.values()){
      if(held.has(c.addr)||c.addr===sel)fl.push(full(c));
      else if(c.mcap>0&&c.mcap<=S.maxMcap)coins.push(slim(c));
    }
    const sc=ST.coins.get(sel);
    const rtN=[...new Set([...RT.subs.values()].map(x=>x.addr))].length;
    return{server:true,now:Date.now(),mode:ST.mode,S,bot:ST.bot,solUsd:ST.solUsd,cash:ST.cash,realized:ST.realized,feesPaid:ST.feesPaid,slipCost:ST.slipCost,wins:ST.wins,losses:ST.losses,
      equity:equity(),pos:ST.pos.map(p=>Object.assign({},p,{val:markValue(p,ST.coins.get(p.addr))})),
      trades:ST.trades.slice(0,150),log:ST.log.slice(0,120),coins,full:fl,
      hist:sc?{addr:sel,pts:sc.hist.filter(x=>x.t>hf).slice(-2400)}:null,
      hasKey:!!rtKey(),rtTxt:ST.mode!=='live'?'Echtzeit: aus (Simulation)':RT.open?'Echtzeit: '+rtN+' Coins':'Echtzeit: verbinde…'};
  },
  buy(b){const c=ST.coins.get(String(b.addr));const sol=+b.sol;
    if(!c)return{err:'Coin nicht gefunden'};if(!(sol>0&&sol<=1000))return{err:'Ungültiger Betrag'};
    buy(c,sol,'Manueller Demo-Kauf');return{ok:true}},
  sell(b){const p=ST.pos.find(x=>x.addr===String(b.addr));const f=+b.frac;
    if(!p)return{err:'Keine offene Position'};if(!(f>0&&f<=1))return{err:'Ungültiger Anteil'};
    sell(p,f,'Manueller Verkauf');return{ok:true}},
  bot(b){ST.bot=!!b.on;store.set('bot',ST.bot);
    log(ST.bot?'Bot gestartet: kauft ab Score '+S.entryScore+', max. '+S.maxPos+' Positionen.':'Bot gestoppt. Offene Positionen werden nicht mehr automatisch verwaltet.');return{ok:true}},
  set(b){let n=0;for(const k of Object.keys(b)){if(k in DEF&&typeof b[k]==='number'&&isFinite(b[k])){S[k]=b[k];n++}}store.set('set',S);return{ok:true,n}},
  defaults(){Object.assign(S,DEF);store.set('set',S);log('Einstellungen auf Standardwerte gesetzt.');return{ok:true}},
  reset(){Object.assign(ST,{cash:S.startSol,pos:[],trades:[],realized:0,feesPaid:0,slipCost:0,wins:0,losses:0});ST.seen.clear();saveAcct();
    log('Demo-Konto auf '+S.startSol+' SOL zurückgesetzt');dirty.all=true;return{ok:true}},
  helius(b){const v=String(b.key||'').trim();if(v&&!/^[A-Za-z0-9-]{8,80}$/.test(v))return{err:'Key hat ein ungültiges Format'};
    v?localStorage.setItem('tiefsee_helius',v):localStorage.removeItem('tiefsee_helius');if(RT.ws)RT.ws.close();
    log(v?'Helius-Key gespeichert, Echtzeit verbindet neu.':'Helius-Key entfernt.');return{ok:true}},
  save(){saveAcct()},
  // Statusbericht für die Überwachung (ohne Passwörter und Keys)
  status(){
    const r2=v=>v==null||!isFinite(v)?v:Math.round(v*1e4)/1e4;
    const coins=[...ST.coins.values()].filter(c=>c.mcap>0);
    const cnt={};for(const c of coins)cnt[c.verdict]=(cnt[c.verdict]||0)+1;
    const top=coins.filter(c=>c.mcap<=S.maxMcap).sort((a,b)=>(b.score||0)-(a.score||0)).slice(0,25).map(c=>({sym:c.sym,addr:c.addr,score:c.score,verdict:c.verdict,mcap:Math.round(c.mcap),liq:Math.round(c.liqUsd),stage:c.stage,demand:c.demand,ageMin:Math.round((now()-c.createdAt)/60000),m5:c.chg.m5,buys5:c.tx.m5.b,sells5:c.tx.m5.s,wait:c.wait||[],hard:c.hard,dex:c.dex,rtAge:c.rt?Math.round((now()-c.rt)/1000):null,gap:c.dsPx&&c.rtPx?+(c.rtPx/c.dsPx).toFixed(3):null}));
    return{t:new Date().toISOString(),name:globalThis.TS_NAME||'A',mode:ST.mode,bot:ST.bot,solUsd:ST.solUsd,equity:r2(equity()),cash:r2(ST.cash),realized:r2(ST.realized),wins:ST.wins,losses:ST.losses,
      feesPaid:r2(ST.feesPaid),slipCost:r2(ST.slipCost),rtOpen:RT.open,rtCoins:[...new Set([...RT.subs.values()].map(x=>x.addr))].length,hasHelius:!!rtKey(),
      pos:ST.pos.map(p=>({sym:p.sym,addr:p.addr,cost:r2(p.cost),val:r2(markValue(p,ST.coins.get(p.addr))),peak:r2(p.peak),since:new Date(p.t0).toISOString(),tp1:!!p.tp1,tp2:!!p.tp2})),
      trades:ST.trades.slice(0,120).map(t=>({t:new Date(t.t).toISOString(),sym:t.sym,side:t.side,reason:t.reason,sol:r2(t.sol),pnl:r2(t.pnl),slip:r2(t.slip),imp:r2(t.imp),fees:r2(t.fees),lat:t.lat,rtAge:t.src,gap:t.gap,px:t.px})),
      log:ST.log.slice(0,80).map(l=>new Date(l.t).toISOString().slice(11,19)+' '+l.msg),
      coins:{total:coins.length,byVerdict:cnt},top,S,shadow:(ST.shadow||[]).slice(0,300),copy:S.copy?{n:COPY.n,watch:copyRank().map(w=>({w,...COPY.w[w],strong:(COPY.w[w].win||0)>=S.copyStrongWins})),known:Object.keys(COPY.w).length,top:Object.entries(COPY.w).sort((x,y)=>(y[1].win-y[1].lose*.5)-(x[1].win-x[1].lose*.5)).slice(0,8).map(([w,e])=>({w:w.slice(0,6),win:e.win,lose:e.lose,txh:e.txh,bot:e.bot})),dist:Object.values(COPY.w).reduce((m,e)=>{m[e.win]=(m[e.win]||0)+1;return m},{}),subs:COPY.subs.size}:null};
  }
};

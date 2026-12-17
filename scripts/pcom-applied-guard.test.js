#!/usr/bin/env node
/* Test Update #881: o comandă deja APLICATĂ (stoc scăzut, Jurnal) nu se mai șterge din bază prin „Neinclus” / ✕, iar copiile nelegate din
   previzualizare ale unei comenzi deja aplicate se scot singure. Funcțiile REALE din index.html, bază simulată în memorie.
   Rulează: node scripts/pcom-applied-guard.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);if(src.slice(i-6,i)==='async ')i-=6;let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const mk=(rows,lines,pcom)=>new Function('__rows','__lines','__pcom',`
  let DB=__rows,pcImpParsed=__lines,PCOM=__pcom,pcImpPlatforma='emag',sbReady=true,pcomApplyInFlight=false,pcomExcluding=false,USE_PCOM_REDESIGN=false,pcomDeadCopiesAt=0,pcomDeadCopiesBusy=false;
  const log=[],toasts=[];let saved=0,confirmAns=true;
  const filt=q=>{const p=new URLSearchParams(q.split('?')[1]||'');return r=>[...p].every(([k,v])=>{if(k==='select')return true;
    if(v.startsWith('eq.'))return String(r[k])===v.slice(3);if(v==='not.is.true')return r[k]!==true;
    if(v.startsWith('in.(')){const xs=v.slice(4,-1).split(',').map(s=>decodeURIComponent(s.replace(/^"|"$/g,'')));return xs.includes(String(r[k]));}return true;});};
  async function dbDelete(q){log.push('DELETE '+q);const f=filt(q),del=DB.filter(f);DB=DB.filter(r=>!f(r));return del;}
  async function dbGet(q){log.push('GET '+q.split('&select')[0]);return DB.filter(filt(q)).map(r=>({...r}));}
  function pcomRowById(id){return PCOM.find(o=>Number(o.id)===Number(id))||null;}
  function toast(m,t){toasts.push(m);} function confirm(){return confirmAns;} function renderPcomImportPreview(){} function pcxRenderOrders(){}
  function savePcomImportState(){saved++;} function pcomFinDismissLines(){} const localStorage={removeItem(){}},PCIK='x';function clearPcomCloudDraft(){}
  ${['pcomDeleteUnappliedRow','uncommitPcomLine','removePcomLine','pcomPruneDeadCopies'].map(grab).join('\n')}
  return{pcomDeleteUnappliedRow,uncommitPcomLine,removePcomLine,pcomPruneDeadCopies,get DB(){return DB},get lines(){return pcImpParsed},get PCOM(){return PCOM},log,toasts,get saved(){return saved}};`)(rows,lines,pcom);

(async()=>{
  // 1) „Neinclus” pe o linie legată (prin „există deja”) de un rând deja aplicat — cazul real Vinted 15.12
  {const row={id:3220,platforma:'vinted',comanda_id:'VNT-A',produs_id:1340,pnk:null,efecte_aplicate:true};
   const it={platforma:'vinted',comandaId:'VNT-A',produsId:1340,include:false,_committedId:3220,titluExtern:'Mașină'};
   const T=mk([row],[it],[{id:3220,efecteAplicate:false}]);   // memorie veche (tab rămas deschis): crede că nu e aplicată
   await T.uncommitPcomLine(0);
   eq('Neinclus pe comandă aplicată: rândul RĂMÂNE în bază',T.DB.map(r=>r.id),[3220]);
   eq('… linia rămâne legată și re-bifată, memoria corectată la „aplicată”',[it._committedId,it.include,T.PCOM[0].efecteAplicate],[3220,true,true]);
   eq('… mesaj clar',/deja aplicată/.test(T.toasts.join('|')),true);}
  // 2) „Neinclus” pe o comandă normală, neaplicată → se șterge ca înainte
  {const T=mk([{id:5,platforma:'emag',comanda_id:'1',produs_id:7,efecte_aplicate:false}],[{platforma:'emag',comandaId:'1',produsId:7,include:false,_committedId:5}],[{id:5,efecteAplicate:false}]);
   await T.uncommitPcomLine(0);
   eq('Neinclus pe comandă neaplicată: rândul se șterge, linia se dezleagă',[T.DB.length,T.lines[0]._committedId,T.PCOM.length],[0,null,0]);}
  // 3) rând deja șters de altcineva → linia se dezleagă fără eroare
  {const T=mk([],[{platforma:'emag',comandaId:'1',produsId:7,_committedId:9}],[]);
   eq('rând inexistent → „gone”',await T.pcomDeleteUnappliedRow(9),'gone');}
  // 4) ✕ pe linie legată de rând aplicat: linia iese din previzualizare, rândul rămâne
  {const T=mk([{id:8,platforma:'emag',comanda_id:'2',produs_id:7,efecte_aplicate:true}],[{platforma:'emag',comandaId:'2',produsId:7,_committedId:8,titluExtern:'X'}],[{id:8,efecteAplicate:true}]);
   await T.removePcomLine(0);
   eq('✕ pe comandă aplicată: linia iese, rândul și memoria rămân',[T.lines.length,T.DB.length,T.PCOM.length],[0,1,1]);}
  // 5) curățare: copii NELEGATE ale comenzilor deja aplicate (exact cele 4 Vinted, după restaurarea rândurilor)
  {const rows=[{id:3297,platforma:'vinted',comanda_id:'VNT-MXOOZ4GWTBR',produs_id:1340,pnk:null,efecte_aplicate:true},
     {id:3298,platforma:'vinted',comanda_id:'VNT-MXOP0U3QFT1',produs_id:1322,pnk:null,efecte_aplicate:true},
     {id:40,platforma:'emag',comanda_id:'700',produs_id:5,pnk:'P1',efecte_aplicate:false}];
   const L=(pl,c,pid,extra)=>Object.assign({platforma:pl,comandaId:c,produsId:pid,include:false},extra||{});
   const lines=[L('vinted','VNT-MXOOZ4GWTBR',1340),L('vinted','VNT-MXOP0U3QFT1',1322),
     L('vinted','VNT-MXOP0U3QFT1',999),          // alt produs pe aceeași comandă → rămâne
     L('trendyol','VNT-MXOOZ4GWTBR',1340),       // altă platformă → rămâne
     L('emag','700',5,{pnk:'P1'}),               // rând NEaplicat → rămâne
     L('emag','701',6),                          // comandă nouă → rămâne
     L('emag','702',null),                       // fără produs/PNK → nu se verifică
     L('vinted','VNT-MXOP0U3QFT1',1322,{_committedId:3298})];   // legată de rând aplicat → rămâne (decizia veche: „Stoc deja scăzut”, curățată seara)
   const T=mk(rows,lines,[{id:3298,efecteAplicate:true}]);
   const n=await T.pcomPruneDeadCopies(true);
   eq('curățare: doar cele 2 copii nelegate ale comenzilor aplicate',[n,T.lines.map(x=>x.platforma+'|'+x.comandaId+'|'+x.produsId+(x._committedId?'|L':''))],
     [2,['vinted|VNT-MXOP0U3QFT1|999','trendyol|VNT-MXOOZ4GWTBR|1340','emag|700|5','emag|701|6','emag|702|null','vinted|VNT-MXOP0U3QFT1|1322|L']]);
   eq('… previzualizarea se salvează (local + cloud), baza neatinsă (doar citiri)',[T.saved,T.log.every(l=>l.startsWith('GET')),T.DB.length],[1,true,3]);}
  // 6) nu rulează în timpul „Aplică import” / „Debifează tot” (bucle pe indici)
  {const T=mk([{id:1,platforma:'vinted',comanda_id:'V',produs_id:1,efecte_aplicate:true}],[{platforma:'vinted',comandaId:'V',produsId:1}],[]);
   const src2=grab('pcomPruneDeadCopies');
   eq('gardă: aplicare sau debifare în bloc în curs → nu atinge lista',/pcomApplyInFlight\|\|\(typeof pcomExcluding!=='undefined'&&pcomExcluding\)/.test(src2)&&/if\(!drop\.size\|\|busyNow\(\)\)return 0/.test(src2),true);}
  // 7) aceeași ștergere condiționată și în ✕ (nu doar la Neinclus)
  eq('removePcomLine și uncommitPcomLine folosesc ștergerea condiționată',[grab('removePcomLine'),grab('uncommitPcomLine')].map(s=>/pcomDeleteUnappliedRow\(/.test(s)&&!/dbDelete\(`platforma_comenzi\?id=eq\.\$\{[^}]+\}`\)/.test(s)),[true,true]);
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
  process.exit(failed?1:0);
})();

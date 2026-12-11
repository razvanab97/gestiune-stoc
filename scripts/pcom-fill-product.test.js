#!/usr/bin/env node
/* Test #857 „produsul recunoscut în Admin ajunge și în Staff”: pcomFillProdCandidates + pcomFillMissingProducts REALE din index.html,
   cu baza simulată. Rulează: node scripts/pcom-fill-product.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const world=({lines,pcom,db,P})=>{
  const log={gets:[],patches:[],toasts:[],renders:0};
  const env={sbReady:true,pcomApplyInFlight:false,P,PCOM:pcom,pcImpParsed:lines,pcImpPlatforma:'trendyol',
    pcomRowById:id=>pcom.find(r=>r.id===id)||null,
    dbGet:async p=>{log.gets.push(p);
      const one=p.match(/id=eq\.(\d+)&select=\*/);if(one)return db.filter(r=>r.id===Number(one[1]));
      const ids=(p.match(/id=in\.\(([^)]*)\)/)||[,''])[1].split(',').map(Number);
      if(/produs_id=is\.null/.test(p))return db.filter(r=>ids.includes(r.id)&&r.produs_id==null&&!r.anulata).map(r=>({id:r.id,cantitate:r.cantitate,platforma:r.platforma}));
      return db.filter(r=>ids.includes(r.id)&&!r.impachetat&&!r.efecte_aplicate&&!r.anulata).map(r=>({id:r.id,cantitate:r.cantitate}));},
    dbToPcom:r=>({id:r.id,cantitate:r.cantitate,produsId:r.produs_id,efecteAplicate:!!r.efecte_aplicate,platforma:r.platforma}),
    pcomToRon:v=>v,pcomPackPlan:(q,t,pid,l)=>/Set 40/.test(t||'')?{suggested:q*2,auto:true,titlePack:40,productPack:20,sursa:'memorie'}:/Set 30/.test(t||'')?{suggested:q*1.5,auto:false}:null,pcomRescalePriceForQty:(l,q)=>{},fmtQty:q=>String(q),renderTable:()=>{},renderToday:()=>{},renderDashboard:()=>{},renderJurnal:()=>{},confirm:()=>true,pcomAdjustAppliedStock:async()=>{},
    dbPatch:async(p,b)=>{log.patches.push([p,b]);const id=Number((p.match(/id=eq\.(\d+)/)||[])[1]);const r=db.find(x=>x.id===id);if(!r||(/produs_id=is\.null/.test(p)&&r.produs_id!=null))return[];Object.assign(r,b);return[r];},
    pcomSaleFinancials:(p,it)=>({profit:10,marja:25}),renderPcomImportPreview:()=>{log.renders++;},toast:t=>log.toasts.push(t)};
  const names=Object.keys(env);
  const api=new Function(...names,`let pcomFillProdBusy=false,pcomFillProdAt=0;${grab('pcomFillProdCandidates')}\n${grab('pcomFillMissingProducts')}\n${grab('pcomPersistQtyIfCommitted')}\n${grab('pcomAutoPackLine')};return{run:pcomFillMissingProducts,cand:pcomFillProdCandidates,persist:pcomPersistQtyIfCommitted}`)(...names.map(n=>env[n]));
  return{api,log};
};
(async()=>{
  const P=[{id:18093,name:'Bile pendul Newton birou mediu XXL'},{id:5,name:'Altul'},{id:9,name:'Arhivat',archived:true}];
  console.log('\n— Cazul real: comandă în Staff fără produs, produs recunoscut după aceea —');
  {
    const db=[{id:3075,produs_id:null,cantitate:1,platforma:'trendyol'}];
    const lines=[{_committedId:3075,produsId:18093,comandaId:'11929668326',cantitate:1,platforma:'trendyol'}];
    const {api,log}=world({lines,pcom:[],db,P});
    const n=await api.run(true);
    eq('rândul primește produsul + numele + profitul',[n,db[0].produs_id,db[0].produs_nume,db[0].profit_estimat],[1,18093,'Bile pendul Newton birou mediu XXL',10]);
    eq('PATCH condiționat pe produs_id gol (nu suprascrie)',/id=eq\.3075&produs_id=is\.null/.test(log.patches[0][0]),true);
    eq('mesaj cu numărul comenzii + redesenare',[log.toasts[0].includes('#11929668326'),log.renders],[true,1]);
    eq('a doua rulare: nimic de făcut',await api.run(true),0);
  }
  console.log('\n— Ce NU se atinge —');
  {
    const db=[{id:1,produs_id:5,cantitate:1},{id:2,produs_id:null,cantitate:1},{id:3,produs_id:null,cantitate:1,anulata:true}];
    const lines=[{_committedId:1,produsId:18093},{_committedId:2,produsId:9},{_committedId:3,produsId:18093},{produsId:18093},{_committedId:4}];
    const {api,log}=world({lines,pcom:[],db,P});
    const n=await api.run(true);
    eq('produs deja scris (alt produs) → neschimbat; produs arhivat → nu; anulată → nu; necomisă/fără produs → nu',[n,db[0].produs_id,db[1].produs_id,db[2].produs_id,log.patches.length],[0,5,null,null,0]);
    eq('linia în memorie deja cu produs → nici nu se citește din bază',world({lines:[{_committedId:7,produsId:18093}],pcom:[{id:7,produsId:18093}],db:[],P}).api.cand([{_committedId:7,produsId:18093}]).size,0);
  }

  console.log('\n— #858: cantitatea din Admin ajunge în Staff —');
  {
    const db=[{id:3076,produs_id:11,cantitate:1,platforma:'trendyol'},{id:50,produs_id:11,cantitate:1,impachetat:true},{id:51,produs_id:11,cantitate:1,efecte_aplicate:true},{id:52,produs_id:11,cantitate:2}];
    const lines=[{_committedId:3076,produsId:11,cantitate:1.5,comandaId:'11929138123',pretFaraTva:10,pretTotalCuTva:12,_qtyDirty:true},{_committedId:50,produsId:11,cantitate:3,_qtyDirty:true},{_committedId:51,produsId:11,cantitate:3,_qtyDirty:true},{_committedId:52,produsId:11,cantitate:2,_qtyDirty:true},{_committedId:53,produsId:11,cantitate:7}];db.push({id:53,produs_id:11,cantitate:4});
    const P2=[{id:11,name:'Set 20 umerașe'}];
    const {api,log}=world({lines,pcom:[],db,P:P2});
    await api.run(true);
    eq('cazul real: 1 → 1,5 în bază (cu prețul), rândul citit din bază deși lipsea din memorie',[db[0].cantitate,db[0].pret_fara_tva,log.gets.some(g=>/id=eq\.3076&select=\*/.test(g))],[1.5,10,true]);
    eq('împachetată / cu stocul aplicat / deja egală → neatinse',[db[1].cantitate,db[2].cantitate,log.patches.filter(p=>/id=eq\.(50|51|52)\b/.test(p[0])).length],[1,1,0]);
    eq('mesaj cu comanda și schimbarea',log.toasts.some(t=>t.includes('#11929138123 (1 → 1.5)')),true);
    eq('salvată → marcajul dispare; deja egală → marcajul dispare',[lines[0]._qtyDirty,lines[3]._qtyDirty],[undefined,undefined]);
    eq('cantitate diferită dar NEMARCATĂ (tab vechi) → nu suprascrie baza',db.find(r=>r.id===53).cantitate,4);
  }
  {
    const db=[{id:9,produs_id:11,cantitate:1}];const lines=[{_committedId:9,produsId:11,cantitate:2}];
    const {api,log}=world({lines,pcom:[],db:[],P:[{id:11,name:'X'}]});
    await api.persist(0);
    eq('rând inexistent nici în bază → mesaj de eroare, nu tăcere',log.toasts.some(t=>/NU s-a schimbat în Staff/.test(t)),true);
  }

  console.log('\n— #859: conversia sigură set/pachet ajunge și în Staff —');
  {
    const db=[{id:1,produs_id:11,cantitate:1},{id:2,produs_id:11,cantitate:1},{id:3,produs_id:11,cantitate:1,impachetat:true},{id:4,produs_id:11,cantitate:1}];
    const L=(id,t,o={})=>({_committedId:id,produsId:11,cantitate:1,cantitateComanda:1,titluExtern:t,comandaId:'C'+id,...o});
    const lines=[L(1,'Set 40 umerase'),L(2,'Set 30 umerase'),L(3,'Set 40 umerase'),L(4,'Set 40 umerase',{_packReverted:true})];
    const {api,log}=world({lines,pcom:[],db,P:[{id:11,name:'Set 20 umerașe'}]});
    await api.run(true);
    eq('sigură (memorie) → 2 în Admin și în bază, cu „⇄ conversie automată”',[lines[0].cantitate,db[0].cantitate,!!lines[0]._autoPack],[2,2,true]);
    eq('nesigură → doar sugestie, neatinsă',[lines[1].cantitate,db[1].cantitate],[1,1]);
    eq('comandă împachetată → nici Admin, nici baza nu se schimbă',[lines[2].cantitate,db[2].cantitate],[1,1]);
    eq('conversie anulată de om → nu se reface',[lines[3].cantitate,db[3].cantitate],[1,1]);
    eq('mesajul spune ce s-a schimbat',log.toasts.some(t=>t.includes('#C1 (1 → 2)')),true);
    eq('a doua rulare: nimic nou',(await api.run(true),log.patches.length),1);
  }
  console.log('\n— Ritm —');
  {
    const db=[{id:3075,produs_id:null,cantitate:1}];
    const {api}=world({lines:[{_committedId:3075,produsId:18093}],pcom:[],db,P});
    await api.run(false);db[0].produs_id=null;
    eq('cel mult o dată pe minut (fără „force”)',await api.run(false),0);
  }
  eq('pornit din banda Comenzi Platforme',/setTimeout\(\(\)=>pcomFillMissingProducts\(\),1500\)/.test(grab('renderPcxIncomplete')),true);
  eq('produs_id e câmp care semnalează Staff (reîmprospătare live)',/STAFF_SIGNAL_FIELDS=\[[^\]]*'produs_id'/.test(src),true);
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
})();

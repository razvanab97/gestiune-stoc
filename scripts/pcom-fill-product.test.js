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
    dbGet:async p=>{log.gets.push(p);const ids=(p.match(/id=in\.\(([^)]*)\)/)||[,''])[1].split(',').map(Number);return db.filter(r=>ids.includes(r.id)&&r.produs_id==null&&!r.anulata).map(r=>({id:r.id,cantitate:r.cantitate,platforma:r.platforma}));},
    dbPatch:async(p,b)=>{log.patches.push([p,b]);const id=Number((p.match(/id=eq\.(\d+)/)||[])[1]);const r=db.find(x=>x.id===id);if(!r||(/produs_id=is\.null/.test(p)&&r.produs_id!=null))return[];Object.assign(r,b);return[r];},
    pcomSaleFinancials:(p,it)=>({profit:10,marja:25}),renderPcomImportPreview:()=>{log.renders++;},toast:t=>log.toasts.push(t)};
  const names=Object.keys(env);
  const api=new Function(...names,`let pcomFillProdBusy=false,pcomFillProdAt=0;${grab('pcomFillProdCandidates')}\n${grab('pcomFillMissingProducts')};return{run:pcomFillMissingProducts,cand:pcomFillProdCandidates}`)(...names.map(n=>env[n]));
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

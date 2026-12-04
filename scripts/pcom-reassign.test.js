#!/usr/bin/env node
/* Test schimbarea produsului pe o comandă deja trimisă în Staff (Update #810) — funcția REALĂ din index.html.
   Bug real: rândul nu era în memorie (PCOM) → funcția ieșea tăcut; ecranul arăta produsul nou, Staff pe cel vechi.
   Rulează: node scripts/pcom-reassign.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const run=async({PCOM,dbRow,lineProd})=>{
  const log={patch:[],toast:[],get:0};
  const env={
    pcImpParsed:[{_committedId:7,produsId:lineProd,cantitate:1,platforma:'emag'}],PCOM,
    P:[{id:1,name:'Vechi'},{id:2,name:'Nou'}],sbReady:true,pcImpPlatforma:'emag',
    pcomRowById:id=>PCOM.find(o=>o.id===id),
    dbGet:async()=>{log.get++;return dbRow?[dbRow]:[];},
    dbToPcom:r=>({id:r.id,produsId:r.produs_id,efecteAplicate:r.efecte_aplicate,cantitate:r.cantitate,platforma:r.platforma}),
    dbPatch:async(u,b)=>{log.patch.push([u,b]);return[b];},
    pcomSaleFinancials:()=>({profit:5,marja:10}),pcomAdjustAppliedStock:async()=>{},
    renderTable(){},renderToday(){},renderDashboard(){},renderJurnal(){},renderPcomImportPreview(){},
    toast:(m,t)=>log.toast.push(t||'ok'),fmtQty:x=>x,confirm:()=>true,console
  };
  const k=Object.keys(env);
  const fn=new Function(...k,grabFn('pcomReassignCommittedProduct')+';return pcomReassignCommittedProduct;')(...k.map(x=>env[x]));
  const ret=await fn(0,1);return{ret,log,PCOM};
};
(async()=>{
  {const {ret,log,PCOM}=await run({PCOM:[],dbRow:{id:7,produs_id:1,efecte_aplicate:false,cantitate:1,platforma:'emag'},lineProd:2});
   eq('rând lipsă din memorie → citit din bază',log.get,1);
   eq('… și produsul nou se scrie în bază (Staff)',log.patch.map(p=>[p[0],p[1].produs_id,p[1].produs_nume]),[['platforma_comenzi?id=eq.7',2,'Nou']]);
   eq('… rândul intră în memorie',PCOM.length,1);eq('întoarce true',ret,true);}
  {const {log}=await run({PCOM:[],dbRow:null,lineProd:2});
   eq('rând negăsit nici în bază → mesaj de eroare, nu tăcere',log.toast,['err']);}
  {const {ret,log}=await run({PCOM:[{id:7,produsId:2,cantitate:1}],lineProd:2});
   eq('același produs ca în bază → nimic de scris, false',[ret,log.patch.length],[false,0]);}
  {const {log}=await run({PCOM:[{id:7,produsId:1,cantitate:1,platforma:'emag'}],lineProd:2});
   eq('rând în memorie, produs diferit → se scrie',log.patch.length,1);}
  eq('alegerea din nou a aceluiași produs verifică baza (nu doar ecranul)',/_committedId&&await pcomReassignCommittedProduct\(idx,oldProdId\)\)\{\}/.test(src),true);
  console.log(failed?`\n${failed} EȘUATE`:'\nToate OK');process.exit(failed?1:0);
})();

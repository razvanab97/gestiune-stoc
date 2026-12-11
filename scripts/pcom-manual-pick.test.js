#!/usr/bin/env node
/* Test #861 „produsul ales manual pe o comandă rămâne ales”: pcomPickKey, pcomApplyManualPicks, pcomPickRemember, pcomRematchAfterTranslate
   REALE din index.html. Rulează: node scripts/pcom-manual-pick.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
(async()=>{
  let cloud={};const posts=[];
  const fetch=async(u,o)=>{if(o&&o.method==='POST'){const b=JSON.parse(o.body);posts.push(b);cloud=JSON.parse(b.value);return{ok:true,json:async()=>({})};}return{ok:true,json:async()=>({value:JSON.stringify(cloud)})};};
  const P=[{id:176,name:'Bile Newton'},{id:9,name:'Alt produs'},{id:8,name:'Arhivat',archived:true}];
  const toasts=[];
  const env={fetch,P,toast:t=>toasts.push(t),findExistingProduct:()=>({product:{id:9},score:.9}),console};
  const names=Object.keys(env);
  const A=new Function(...names,`const PCOM_PICKS_KEY='pcom_manual_picks',PCOM_PICKS_TTL=45*86400000;let PCOM_PICKS=null,pcomPicksLoadedAt=0,pcomPicksLoading=null;
    ${['pcomPickKey','pcomPicksLoad','pcomPickRemember','pcomApplyManualPicks','pcomRematchAfterTranslate'].map(grab).join('\n')}
    return{pcomPickKey,pcomPicksLoad,pcomPickRemember,pcomApplyManualPicks,rematch:(l)=>{pcImpParsed=[l];pcomRematchAfterTranslate(0);},reset:()=>{PCOM_PICKS=null;pcomPicksLoadedAt=0;}};var pcImpParsed=[];`)(...names.map(n=>env[n]));
  const L=o=>({platforma:'trendyol',comandaId:'11929668326',titluExtern:"Newton's Cradle 5 balls",produsId:null,...o});
  console.log('\n— Alegerea se salvează și revine pe linia reconstruită —');
  await A.pcomPickRemember(L(),176);
  eq('salvată în cloud pe comandă + listare',Object.keys(cloud),["trendyol|11929668326|newton's cradle 5 balls"]);
  A.reset();await A.pcomPicksLoad(true);
  const rebuilt=L({produsId:9,score:.7});   // linie reconstruită cu altă potrivire automată
  eq('linia reconstruită primește înapoi produsul ales (și altă sesiune/tab)',[A.pcomApplyManualPicks([rebuilt]),rebuilt.produsId,rebuilt._manualPick,rebuilt.score],[1,176,true,1]);
  eq('linie fără potrivire (AWB pe comandă căzută din previzualizare) → produsul ales',(l=>(A.pcomApplyManualPicks([l]),l.produsId))(L()),176);
  console.log('\n— Ce nu se atinge —');
  eq('altă comandă, aceeași listare → neatinsă',(l=>(A.pcomApplyManualPicks([l]),l.produsId))(L({comandaId:'999',produsId:9})),9);
  eq('linie deja în Staff (comisă) → produsul din bază rămâne',(l=>(A.pcomApplyManualPicks([l]),l.produsId))(L({_committedId:5,produsId:9})),9);
  await A.pcomPickRemember(L({comandaId:'77'}),8);
  eq('produs arhivat între timp → nu se forțează',(l=>(A.pcomApplyManualPicks([l]),l.produsId))(L({comandaId:'77',produsId:9})),9);
  console.log('\n— Potrivirea după traducere nu mai rescrie alegerea —');
  {const l=L({produsId:176,_manualPick:true,titluRo:'Pendul Newton'});A.rematch(l);eq('alegere manuală → rămâne',l.produsId,176);}
  {const l=L({produsId:null,titluRo:'Pendul Newton'});A.rematch(l);eq('fără alegere manuală → potrivirea automată merge ca înainte',l.produsId,9);}
  console.log('\n— Ștergerea alegerii —');
  await A.pcomPickRemember(L(),null);
  eq('„fără produs” → în cloud rămâne marcată ștearsă (p:null), nu se mai reaplică',[cloud["trendyol|11929668326|newton's cradle 5 balls"].p,(l=>(A.pcomApplyManualPicks([l]),l.produsId))(L({produsId:9}))],[null,9]);
  console.log('\n— Legături în flux —');
  eq('alegerea din listă salvează',/_manualPick=!!id;pcomPickRemember\(/.test(grab('pickPcomProduct')),true);
  eq('înainte de scrierea în Staff se reaplică',/pcomApplyManualPicks\(\[it\]\)/.test(grab('commitPcomLine')),true);
  eq('la fiecare afișare se reaplică',/pcomApplyManualPicks\(pcImpParsed\)/.test(grab('renderPcomImportPreview')),true);
  eq('corectarea asocierii pe cod nu mută o alegere manuală de pe altă comandă',/x\._committedId\|\|x\._manualPick/.test(src),true);
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
})();

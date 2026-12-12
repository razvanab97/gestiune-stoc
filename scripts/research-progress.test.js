#!/usr/bin/env node
/* Test #874 — cerculețul de progres al produsului din antetul dosarului: rsxProgress REAL din index.html, cu pașii / verificările simulate.
   Rulează: node scripts/research-progress.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const S={done:[1,1,1,1,1,0],ready:1,imgs:0,inv:false};
const A=new Function('S',`const galleryState={};function rsxStepsState(){return{done:S.done.map(Boolean),inInv:S.inv}}function emgReadyChecks(){const n=10,k=Math.round(S.ready*n);return Array.from({length:n},(_,i)=>({ok:i<k}))}function factoryImages(){return Array(S.imgs).fill('x')}
  ${grab('rsxProgress')};return{rsxProgress}`)(S);
const P=(listing,gs,extra)=>A.rsxProgress({id:1,links:[],listing:{title:'x',...listing},gallery_settings:gs||{},...(extra||{})});
eq('pașii 1–5 + „Gata de eMAG” complet = 60%',P({}).pct,60);
S.ready=.8;eq('„Gata de eMAG” 8/10 → parțial (56%)',P({}).pct,56);S.ready=1;
eq('+ planul galeriei + prompturile copiate = 70%',P({},{frameMeta:{a:1},promptsCopiedAt:'x'}).pct,70);
S.imgs=4;eq('+ 4 poze pentru eMAG = 75% (8 = maxim)',P({},{frameMeta:{a:1},promptsCopiedAt:'x'}).pct,75);
S.imgs=12;eq('+ 8+ poze = 80%',P({},{frameMeta:{a:1},promptsCopiedAt:'x'}).pct,80);
eq('+ descrierea amplă cu poze ≈ 90%',P({rich_desc_at:'x'},{frameMeta:{a:1},promptsCopiedAt:'x'}).pct,90);
eq('+ linkul public copiat ≈ 95%',P({rich_desc_at:'x',public_link_at:'x'},{frameMeta:{a:1},promptsCopiedAt:'x'}).pct,95);
S.inv=true;const r=P({rich_desc_at:'x',public_link_at:'x'},{frameMeta:{a:1},promptsCopiedAt:'x'});
eq('+ produsul în Inventar = 97% — fără finalizare nu ajunge niciodată la 100',[r.pct,r.fin],[97,false]);
eq('„✅ Finalizează produsul” (fără PNK) = 100%',[P({finished_at:'x'}).pct,P({finished_at:'x'}).fin],[100,true]);
eq('PNK pus sau dosar închis = 100%',[P({emag_pnk:'D1'}).pct,P({},{}, {finalizat:true}).pct],[100,100]);
S.done=[1,0,0,0,0,0];S.ready=0;S.imgs=0;S.inv=false;
eq('dosar nou, doar linkul furnizorului = 8%',A.rsxProgress({id:1,links:[],listing:{},gallery_settings:{}}).pct,8);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);

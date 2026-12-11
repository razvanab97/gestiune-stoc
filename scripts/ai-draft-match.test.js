#!/usr/bin/env node
/* Test #860 „Asistentul recunoaște produsul din poză fără titlu”: aiDraftCandidates + aiFindSimilarProductCandidates + aiSim* REALE
   din index.html, pe un stoc mic. Rulează: node scripts/ai-draft-match.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const P=[{id:299,name:'Taburet (Otoman) din Imitatie de Blana Alba Teddy Ø36x43cm'},{id:313,name:'Taburet (Otoman) - Puf cu Blana Artificiala Rabbit Alba Ø36x43cm'},{id:1260,name:'Covoras Decorativ din Imitatie de Blana Gri 120 x 80 cm'},{id:5,name:'Masinuta teleghidata rosie'},{id:6,name:'Lampa birou LED'}];
const stripDiacritics=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'');
const fns=['aiSimTokens','aiSimIdf','aiSimScore','aiFindSimilarProductCandidates','aiDraftCandidates'].map(n=>{try{return grab(n)}catch(e){return''}}).join('\n');
const grabConst=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf(';\n',i)+2);};
const consts=['AI_SIM_STOP','AI_SIM_SYN'].map(grabConst).join('\n');
const A=new Function('P','stripDiacritics',consts+'\nlet AI_SIM_IDF=null;\n'+fns+';return{aiDraftCandidates,aiFindSimilarProductCandidates}')(P,stripDiacritics);
eq('fără nume (poză fără text): căutarea veche nu găsea nimic',A.aiFindSimilarProductCandidates('',null,8).length,0);
const c=A.aiDraftCandidates(['','taburet rotund puf alb','taburet','puf','otoman','blana','alb'],null,8);
eq('cu tipul obiectului + cuvinte de căutare: ambele taburete găsite, primele',c.slice(0,2).map(x=>x.id).sort(),[299,313]);
eq('produsele fără legătură nu apar',c.some(x=>x.id===5||x.id===6),false);
const cov=c.find(x=>x.id===1260);
eq('covorașul (doar „blană”) are scor mic pe interogările principale',!cov||cov.pscore<.8,true);
eq('fluxul: titlul gol se completează din tipul obiectului',/if\(!nume&&tipObiect\)nume=tipObiect/.test(src),true);
eq('fluxul: comparația vizuală folosește poza trimisă dacă nu e decupată',/const pozaCmp=pozaProdus\|\|imageDataUrl/.test(src),true);
eq('comparația vizuală: produs cu poză „lazy” → adresa reală din bază, nu placeholder-ul',/ensureProductImageSource\(p\)/.test(grab('aiCompareProductImages')),true);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);

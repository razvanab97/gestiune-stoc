#!/usr/bin/env node
/* Test „Dosar Research pe pași” (Update #824): rsxStepsState + rsxStepsHtml REALE din index.html. Rulează: node scripts/research-steps.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const P=[{name:'Lampa Birou LED'}];
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const A=new Function('P','esc',`const rsxStepOpen=new Map();const genInProgress=new Set();function verdictColor(){return'#000'}function researchPlatAggHtml(){return'<div class="agg"></div>'}
${grab('rpxNorm')}${grab('rsxInvMatch')}${grab('rsxStepsState')}${grab('rsxStepsHtml')};return{rsxStepsState,rsxStepsHtml,rsxStepOpen}`)(P,esc);
const L=(platform,o={})=>({platform,price:50,...o});
const cur=p=>A.rsxStepsState(p,p.links||[]).cur+1;
eq('dosar gol → pasul 1',cur({title:'X',links:[]}),1);
eq('doar link de furnizor → tot pasul 1',cur({title:'X',links:[L('furnizor')]}),1);
eq('concurență găsită, un posibil duplicat → pasul 2',cur({title:'X',links:[L('emag'),L('emag',{duplicate_type:'probabil'})]}),2);
eq('potrivire nesigură nebifată → pasul 2',cur({title:'X',links:[L('trendyol',{score_zone:'mid'})]}),2);
eq('potrivire nesigură bifată → pasul 3',cur({title:'X',links:[L('trendyol',{score_zone:'mid',include_in_listing:true})]}),3);
eq('verdict „Date insuficiente” → tot pasul 3',cur({title:'X',verdict:'Date insuficiente',links:[L('emag')]}),3);
eq('verdict real → pasul 4',cur({title:'X',verdict:'Testează 3-5 bucăți',links:[L('emag')]}),4);
eq('anunț generat → pasul 5',cur({title:'X',verdict:'Testează',listing:{title:'T'},links:[L('emag')]}),5);
eq('postat pe eMAG → gata (6)',cur({title:'X',verdict:'Testează',listing:{title:'T',emag_pnk:'D1'},links:[L('emag')]}),6);
eq('dosar finalizat → gata, chiar cu rânduri nebifate',cur({title:'X',finalizat:true,links:[L('emag',{score_zone:'mid'})]}),6);
eq('produsul există în Inventar (același nume) → recunoscut',A.rsxStepsState({title:'lampa birou led',links:[]},[]).inInv,true);
const h=A.rsxStepsHtml({id:39,title:'X',links:[]},{links:[],table:'',competitorMin:0,hasListing:false});
eq('id-urile vechi rămân (alte funcții le folosesc)',['rp-autosearch-btn-39','rp-autosearch-results-39','rp-links-39','rppdf-emag-39','rppdf-trendyol-39','rp-analyze-39','rp-build-39'].map(i=>h.includes(`id="${i}"`)),[true,true,true,true,true,true,true]);
eq('pasul curent deschis + „ACUM”, ceilalți închiși',[(h.match(/<details class="rsx-step( [^"]*)?" open/g)||[]).length,(h.match(/ACUM/g)||[]).length,/rsx-step cur" open/.test(h)],[1,1,true]);
eq('fără linkuri, „Adaugă manual” e deschis',/rsx-step-alt" open/.test(h),true);
A.rsxStepOpen.set('39:3',true);A.rsxStepOpen.set('39:1',false);
const h2=A.rsxStepsHtml({id:39,title:'X',links:[]},{links:[],table:'',competitorMin:0,hasListing:false});
eq('alegerea omului (deschis/închis) se păstrează la redesenare',[(h2.match(/<details class="rsx-step( [^"]*)?" open/g)||[]).length,/rsx-step cur" open/.test(h2)],[1,false]);
eq('legătura de pe anunț spre un produs inexistent → nu găsește nimic',A.rsxStepsState({title:'altceva',listing:{produs_id:5},links:[]},[]).invP,null);
const h3=A.rsxStepsHtml({id:2,title:'Lampa Birou LED',links:[]},{links:[],table:'',competitorMin:0,hasListing:false});
eq('produs existent → „✓ În Inventar” + butonul mic „produs nou oricum”',[h3.includes('rsx-inv-chip'),h3.includes('+ produs nou oricum')],[true,true]);
eq('escaping în titlul anunțului',A.rsxStepsHtml({id:1,title:'X',verdict:'Ok',listing:{title:'<b>x</b>'},links:[L('emag')]},{links:[L('emag')],table:'t',competitorMin:50,hasListing:true}).includes('<b>x</b>'),false);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

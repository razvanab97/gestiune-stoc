#!/usr/bin/env node
/* Test „Dosar Research pe pași” (Update #824): rsxStepsState + rsxStepsHtml REALE din index.html. Rulează: node scripts/research-steps.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const P=[{name:'Lampa Birou LED'}];
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const A=new Function('P','esc',`const rsxStepOpen=new Map();let RSX_SUP_ONLY=new Set(),rsxSupOnlyLoading=Promise.resolve();const genInProgress=new Set();function verdictColor(){return'#000'}function researchPlatAggHtml(){return'<div class="agg"></div>'}
${grab('rpxNorm')}${grab('rsxSupOnly')}${grab('rsxSupOnlyLoad')}${grab('rsxInvMatch')}${grab('rsxStepsState')}${grab('rsxStepsHtml')};return{rsxStepsState,rsxStepsHtml,rsxStepOpen,SO:RSX_SUP_ONLY}`)(P,esc);
const L=(platform,o={})=>({platform,price:50,...o});
const cur=p=>A.rsxStepsState(p,p.links||[]).cur+1;
eq('dosar gol → pasul 1 (furnizor)',cur({title:'X',links:[]}),1);
const F=L('furnizor');
eq('doar link de furnizor → pasul 2 (concurența)',cur({title:'X',links:[F]}),2);
eq('concurență fără furnizor → tot pasul 1',cur({title:'X',links:[L('emag')]}),1);
eq('concurență găsită, un posibil duplicat → pasul 2',cur({title:'X',links:[F,L('emag'),L('emag',{duplicate_type:'probabil'})]}),3);
eq('potrivire nesigură nebifată → pasul 2',cur({title:'X',links:[F,L('trendyol',{score_zone:'mid'})]}),3);
eq('potrivire nesigură bifată → pasul 3',cur({title:'X',links:[F,L('trendyol',{score_zone:'mid',include_in_listing:true})]}),4);
eq('verdict „Date insuficiente” → tot pasul 3',cur({title:'X',verdict:'Date insuficiente',links:[F,L('emag')]}),4);
eq('verdict real → pasul 4',cur({title:'X',verdict:'Testează 3-5 bucăți',links:[F,L('emag')]}),5);
eq('anunț generat → pasul 5',cur({title:'X',verdict:'Testează',listing:{title:'T'},links:[F,L('emag')]}),6);
eq('postat pe eMAG → gata (7)',cur({title:'X',verdict:'Testează',listing:{title:'T',emag_pnk:'D1'},links:[F,L('emag')]}),7);
eq('dosar finalizat → gata, chiar cu rânduri nebifate',cur({title:'X',finalizat:true,links:[L('emag',{score_zone:'mid'})]}),7);
eq('produsul există în Inventar (același nume) → recunoscut',A.rsxStepsState({title:'lampa birou led',links:[]},[]).inInv,true);
const h=A.rsxStepsHtml({id:39,title:'X',links:[]},{links:[],table:'',competitorMin:0,hasListing:false});
eq('id-urile vechi rămân (alte funcții le folosesc)',['rp-sup-39','rp-autosearch-btn-39','rp-autosearch-results-39','rp-links-39','rppdf-emag-39','rppdf-trendyol-39','rp-analyze-39','rp-build-39'].map(i=>h.includes(`id="${i}"`)),[true,true,true,true,true,true,true,true]);
eq('pasul curent deschis + „ACUM”, ceilalți închiși',[(h.match(/<details class="rsx-step( [^"]*)?" open/g)||[]).length,(h.match(/ACUM/g)||[]).length,/rsx-step cur" open/.test(h)],[1,1,true]);
eq('fără linkuri, „Adaugă manual” e deschis',/rsx-step-alt" open/.test(h),true);
A.rsxStepOpen.set('39:4',true);A.rsxStepOpen.set('39:1',false);
const h2=A.rsxStepsHtml({id:39,title:'X',links:[]},{links:[],table:'',competitorMin:0,hasListing:false});
eq('alegerea omului (deschis/închis) se păstrează la redesenare',[(h2.match(/<details class="rsx-step( [^"]*)?" open/g)||[]).length,/rsx-step cur" open/.test(h2)],[1,false]);
eq('legătura de pe anunț spre un produs inexistent → nu găsește nimic',A.rsxStepsState({title:'altceva',listing:{produs_id:5},links:[]},[]).invP,null);
const h3=A.rsxStepsHtml({id:2,title:'Lampa Birou LED',links:[]},{links:[],table:'',competitorMin:0,hasListing:false});
eq('produs existent → „✓ În Inventar” + butonul mic „produs nou oricum”',[h3.includes('rsx-inv-chip'),h3.includes('+ produs nou oricum')],[true,true]);
const FL=[{platform:'furnizor',url:'https://jumbo.ro/p/1',title:'Buldozer <metal>',price:11.21,currency:'RON',product_code:'J123',images:['https://i/1.jpg','https://i/2.jpg']}];const h4=A.rsxStepsHtml({id:7,title:'X',links:FL},{links:FL,table:'',competitorMin:0,hasListing:false});
eq('cardul furnizorului: titlu escapat, preț, cod, poze; pasul 1 gata',[h4.includes('Buldozer &lt;metal&gt;'),h4.includes('11.21 RON'),h4.includes('cod J123'),h4.includes('2 poze'),/rsx-step done[^>]*>\s*<summary><span class="rsx-step-n">✓/.test(h4)],[true,true,true,true,true]);
const WL=[{platform:'furnizor',url:'https://maxy.ro/x',status:'aștept screenshot'}];const h5=A.rsxStepsHtml({id:8,title:'X',links:WL},{links:WL,table:'',competitorMin:0,hasListing:false});
eq('pagină furnizor necitită → avertisment cu ce ai de făcut',h5.includes('nu s-a putut citi automat'),true);
eq('escaping în titlul anunțului',A.rsxStepsHtml({id:1,title:'X',verdict:'Ok',listing:{title:'<b>x</b>'},links:[L('emag')]},{links:[L('emag')],table:'t',competitorMin:50,hasListing:true}).includes('<b>x</b>'),false);

// #852 — „Lucrează doar pe linkul furnizorului”
A.SO.add(90);
const so={id:90,title:'X',verdict:'Evită',links:[F]};
eq('doar pe furnizor → pașii 2-4 săriți, pasul curent = 5 (anunțul)',cur(so),5);
const hs=A.rsxStepsHtml(so,{links:[F],table:'',competitorMin:0,hasListing:false});
eq('3 pași marcați „sărit”, fără avertismentul „Evită”, cu „Revino”',[(hs.match(/rsx-step done skip|rsx-step done cur skip|class="rsx-step done[^"]*skip/g)||[]).length,hs.includes('probabil nu merită'),hs.includes('Revino la căutarea concurenței'),hs.includes('Din linkul furnizorului')],[3,false,true,true]);
eq('doar pe furnizor + anunț generat → pasul 6',cur({...so,listing:{title:'T'}}),6);
eq('alt dosar (neales) → neschimbat',[cur({id:91,title:'X',links:[F]}),A.rsxStepsHtml({id:91,title:'X',links:[F]},{links:[F],table:'',competitorMin:0,hasListing:false}).includes('Lucrează doar pe linkul furnizorului')],[2,true]);
eq('fără link de furnizor, butonul e dezactivat',/disabled title="Pune întâi linkul furnizorului/.test(A.rsxStepsHtml({id:92,title:'X',links:[]},{links:[],table:'',competitorMin:0,hasListing:false})),true);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

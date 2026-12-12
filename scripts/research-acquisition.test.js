#!/usr/bin/env node
/* Test „Achiziție editabilă pe dosar” (Update #872): parseAcquisitionInput (REAL din index.html) +
   acțiunea update_project_acquisition și achiziția luată din rândul furnizorului la recalc_project
   (api/research-projects.js, cu fetch simulat — nicio scriere reală). Rulează: node scripts/research-acquisition.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const A=new Function(grab('parseAcquisitionInput')+';return{parseAcquisitionInput}')();
(async()=>{
console.log('\n— Ce scrie utilizatorul în câmp —');
eq('„22.70” / „22,7” / „22.70 lei” → RON',[A.parseAcquisitionInput('22.70'),A.parseAcquisitionInput('22,7'),A.parseAcquisitionInput('22.70 lei')],[{price:22.7,currency:'RON'},{price:22.7,currency:'RON'},{price:22.7,currency:'RON'}]);
eq('„4.48 EUR” / „4,48 eur” / „4.48€” → EUR',[A.parseAcquisitionInput('4.48 EUR'),A.parseAcquisitionInput('4,48 eur'),A.parseAcquisitionInput('4.48€')],[{price:4.48,currency:'EUR'},{price:4.48,currency:'EUR'},{price:4.48,currency:'EUR'}]);
eq('text neclar → null („de la 4”, „4.48 USD”, „1.299,00”)',[A.parseAcquisitionInput('de la 4'),A.parseAcquisitionInput('4.48 USD'),A.parseAcquisitionInput('1.299,00')],[null,null,null]);

console.log('\n— Server (fetch simulat) —');
let DB;const calls=[];
const reset=(acq,links)=>{DB={proj:{id:58,acquisition_price:acq,title:'Ghirlanda'},links};calls.length=0;};
global.fetch=async(url,opt)=>{const m=opt&&opt.method||'GET',u=String(url).split('/rest/v1/')[1]||'',b=opt&&opt.body?JSON.parse(opt.body):null;calls.push([m,u,b]);
  let body='[]';
  if(/research_projects\?id=eq\.58/.test(u)){if(m==='PATCH')Object.assign(DB.proj,b);body=JSON.stringify([DB.proj]);}
  else if(/research_projects\?id=eq\.99/.test(u))body='[]';
  else if(m==='GET'&&/research_links\?project_id=eq\.58/.test(u))body=JSON.stringify(DB.links);
  return{ok:true,status:200,text:async()=>body};};
const handler=require(path.join(__dirname,'..','api','research-projects.js'));
const run=async b=>{let out;const res={status(c){this.c=c;return this;},json(o){out={c:this.c,o};return this;},setHeader(){},end(){}};await handler({method:'POST',body:b,headers:{}},res);return out;};
const sup={id:293,platform:'furnizor',price:4.48,currency:'EUR',status:'analizat'};
const comp=[{id:1,platform:'emag',price:69.99,currency:'RON',status:'analizat'},{id:2,platform:'emag',price:79.99,currency:'RON',status:'analizat'}];

reset(0,[sup,...comp]);
let o=await run({action:'update_project_acquisition',project_id:58,price:4.48,currency:'EUR'});
eq('4.48 EUR → salvat 22.71 RON, răspuns 200',[o.c,DB.proj.acquisition_price,o.o.project&&o.o.project.acquisition_price],[200,22.71,22.71]);
eq('verdictul se recalculează (nu mai e „Date insuficiente”)',DB.proj.verdict!=='Date insuficiente'&&!!DB.proj.verdict,true);
reset(10,[sup,...comp]);
o=await run({action:'update_project_acquisition',project_id:58,price:'12,5',currency:'ron'});
eq('„12,5” RON → 12.5',[o.c,DB.proj.acquisition_price],[200,12.5]);
reset(10,[sup]);
eq('preț invalid / negativ / monedă necunoscută → 400, nicio scriere',[(await run({action:'update_project_acquisition',project_id:58,price:'abc'})).c,(await run({action:'update_project_acquisition',project_id:58,price:-1})).c,(await run({action:'update_project_acquisition',project_id:58,price:4,currency:'XYZ'})).c,calls.filter(c=>c[0]==='PATCH').length],[400,400,400,0]);
reset(0,[]);
eq('dosar inexistent → 404',(await run({action:'update_project_acquisition',project_id:99,price:4})).c,404);

console.log('\n— recalc_project: achiziția 0 se ia din rândul furnizorului —');
reset(0,[sup,...comp]);
o=await run({action:'recalc_project',project_id:58});
eq('achiziție 0 + furnizor 4.48 EUR → 22.71 RON salvat',[o.c,DB.proj.acquisition_price,calls.some(c=>c[0]==='PATCH'&&c[2]&&c[2].acquisition_price===22.71)],[200,22.71,true]);
eq('verdict calculat din ea',DB.proj.notes!=='Lipsește prețul de achiziție.',true);
reset(15,[sup,...comp]);
await run({action:'recalc_project',project_id:58});
eq('achiziție deja pusă (15) → NU e suprascrisă de furnizor',[DB.proj.acquisition_price,calls.some(c=>c[0]==='PATCH'&&c[2]&&'acquisition_price' in c[2])],[15,false]);
reset(0,[{...sup,price:0},...comp]);
await run({action:'recalc_project',project_id:58});
eq('furnizor fără preț → rămâne „Lipsește prețul de achiziție.”',[DB.proj.acquisition_price,DB.proj.notes],[0,'Lipsește prețul de achiziție.']);
reset(0,[{...sup,price:'52',currency:'PLN'},...comp]);
await run({action:'recalc_project',project_id:58});
eq('furnizor în PLN (52) → convertit în lei (59.8)',DB.proj.acquisition_price,59.8);

console.log(failed?`\n${failed} TESTE PICATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});

#!/usr/bin/env node
/* Test (Update #864): 2 cereri add_links SIMULTANE cu același link → un singur rând în dosar. Rulează handlerul REAL
   din api/research-projects.js peste o bază simulată în memorie (nicio cerere reală). Rulează: node scripts/research-add-race.test.js */
const path=require('path');
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const DB={research_links:[],research_projects:[{id:7,title:'Mașinuță test',acquisition_price:10}]};let nid=1;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const filt=(rows,qs)=>{for(const [k,v] of qs){if(['select','limit','order'].includes(k))continue;const m=/^(eq|in)\.(.*)$/.exec(v);if(!m)continue;
  rows=rows.filter(r=>m[1]==='eq'?String(r[k])===m[2]:m[2].replace(/[()]/g,'').split(',').includes(String(r[k])));}return rows;};
global.fetch=async(url,opt={})=>{
  url=String(url);const body=opt.body?JSON.parse(opt.body):null;
  if(url.includes('/rest/v1/')){
    const u=new URL(url),tbl=u.pathname.split('/rest/v1/')[1];DB[tbl]=DB[tbl]||[];
    const qs=[...u.searchParams.entries()];let out;
    if(opt.method==='GET')out=filt(DB[tbl],qs);
    else if(opt.method==='POST'){const rows=(Array.isArray(body)?body:[body]).map(r=>({id:nid++,...r}));DB[tbl].push(...rows);out=rows;}
    else if(opt.method==='PATCH'){out=filt(DB[tbl],qs);out.forEach(r=>Object.assign(r,body));}
    else if(opt.method==='DELETE'){const del=filt(DB[tbl],qs);DB[tbl]=DB[tbl].filter(r=>!del.includes(r));out=del;}
    return{ok:true,status:200,text:async()=>JSON.stringify(out||[]),json:async()=>out||[]};
  }
  await sleep(400); // pagina furnizorului se citește greu → fereastra în care intra a doua cerere
  const html='<html><head><title>Mașinuță test</title><meta property="og:title" content="Mașinuță test"></head><body><h1>Mașinuță test</h1></body></html>';
  return{ok:true,status:200,headers:{get:()=>'text/html'},text:async()=>html,arrayBuffer:async()=>Buffer.from(html),body:null,url};
};
const handler=require(path.join(__dirname,'..','api','research-projects.js'));
const call=b=>new Promise(res=>{const r={statusCode:200,setHeader(){},status(c){this.statusCode=c;return this},json(d){res({code:this.statusCode,d})},end(){res({code:this.statusCode})}};
  handler({method:'POST',headers:{},body:b,query:{}},r).catch(e=>res({code:500,d:{error:e.message}}));});
(async()=>{
  const U='https://bazarulonline.ro/masinuta-test-engros/';
  const [a,b]=await Promise.all([call({action:'add_links',project_id:7,urls:[U]}),sleep(150).then(()=>call({action:'add_links',project_id:7,urls:[U]}))]);
  const rows=DB.research_links.filter(l=>l.project_id===7);
  eq('2 cereri simultane cu același link → 1 singur rând în dosar',rows.length,1);
  eq('una îl adaugă, cealaltă îl raportează ca duplicat',[(a.d?.added||[]).length+(b.d?.added||[]).length,(a.d?.skipped||[]).length+(b.d?.skipped||[]).length],[1,1]);
  const c=await call({action:'add_links',project_id:7,urls:['https://bazarulonline.ro/alt-produs-engros/']});
  eq('alt link se adaugă normal',[(c.d?.added||[]).length,DB.research_links.length],[1,2]);
  const d=await call({action:'add_links',project_id:7,urls:[U]});
  eq('același link, mai târziu → duplicat (verificarea veche, neschimbată)',[(d.d?.added||[]).length,DB.research_links.length],[0,2]);
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
})();

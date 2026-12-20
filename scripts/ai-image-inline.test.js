#!/usr/bin/env node
/* Test Update #889: „Eroare generator anunț: Error while downloading file. Upstream status code: 403.” — OpenAI nu poate
   descărca o poză de pe site-ul furnizorului. Rulează handlerele REALE api/listing-builder.js și api/openai.js cu fetch simulat
   (fără rețea, fără OpenAI real). Rulează: node scripts/ai-image-inline.test.js */
const path=require('path');
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
process.env.OPENAI_API_KEY='test';
const JPG=Buffer.from([0xff,0xd8,0xff,0xe0,1,2,3,4]);
const DL_ERR={error:{message:'Error while downloading file. Upstream status code: 403.',type:'invalid_request_error',code:'invalid_value'}};
const LISTING={title:'Ghirlandă argintie pentru brad, 2 m',description:'x',bullets:['a'],specs:{Culoare:'argintiu'},images:[]};
function mkFetch(opts){
  const calls=[];
  const f=async(url,init={})=>{
    url=String(url);calls.push({url,body:init.body?JSON.parse(init.body):null});
    const J=(o,s=200)=>({ok:s<300,status:s,json:async()=>o,headers:{get:()=>'application/json'},arrayBuffer:async()=>Buffer.from(JSON.stringify(o))});
    if(url.includes('/rest/v1/'))return J([]);
    if(url.includes('api.openai.com')){
      const parts=calls[calls.length-1].body.input[0].content;
      const remote=parts.some(p=>p.type==='input_image'&&/^https?:/.test(p.image_url));
      if(opts.openaiFailsAlways&&parts.some(p=>p.type==='input_image'))return J(DL_ERR,400);
      if(remote)return J(DL_ERR,400);   // OpenAI nu poate descărca linkul (site-ul îl blochează)
      return J({output_text:opts.text||JSON.stringify(LISTING)});
    }
    if(url.includes('furnizor.test/produs'))return{ok:true,status:200,headers:{get:()=>'text/html'},arrayBuffer:async()=>Buffer.from(`<html><head><title>Ghirlanda argintie 2 m</title><meta property="og:image" content="https://furnizor.test/img/ghirlanda-lifestyle-1200x1200.jpg"></head><body>${['a','b','c','d'].map(x=>`<img src="https://furnizor.test/img/ghirlanda-${x}-lifestyle-1200x1200.jpg">`).join('')}</body></html>`)};
    if(url.includes('furnizor.test/img/')){
      if(opts.imgBlocked&&url.includes(opts.imgBlocked))return{ok:false,status:403,headers:{get:()=>'text/html'},arrayBuffer:async()=>Buffer.alloc(0)};
      return{ok:true,status:200,headers:{get:()=>'image/jpeg'},arrayBuffer:async()=>JPG};
    }
    if(url.includes('duckduckgo'))return{ok:false,status:500,headers:{get:()=>''},text:async()=>'',json:async()=>({}),arrayBuffer:async()=>Buffer.alloc(0)};
    return J({},404);
  };
  return{f,calls};
}
const mkRes=()=>{const r={code:0,body:null,status(c){r.code=c;return r;},json(b){r.body=b;return r;},setHeader(){}};return r;};
const fresh=m=>{delete require.cache[require.resolve(m)];return require(m);};
const LB=path.join(__dirname,'..','api','listing-builder.js'),OA=path.join(__dirname,'..','api','openai.js');
(async()=>{
  // 1) generator anunț: pozele merg atașate (data:), nu ca link → OpenAI nu mai are ce descărca
  {const {f,calls}=mkFetch({});global.fetch=f;const h=fresh(LB),res=mkRes();
   await h({method:'POST',body:{mode:'build',urls:['https://furnizor.test/produs'],product:{name:'Ghirlanda argintie'}}},res);
   const oa=calls.filter(c=>c.url.includes('api.openai.com'));const imgs=oa[0].body.input[0].content.filter(p=>p.type==='input_image');
   eq('generator: anunțul iese (200), o singură cerere OpenAI',[res.code,oa.length,res.body?.listing?.title],[200,1,LISTING.title]);
   eq('… pozele trimise atașate (data:image/jpeg), niciun link',[imgs.length>0,imgs.every(p=>p.image_url.startsWith('data:image/jpeg;base64,'))],[true,true]);}
  // 2) o poză blocată și pentru noi (403) → sărită, restul merg
  {const {f,calls}=mkFetch({imgBlocked:'ghirlanda-a-'});global.fetch=f;const h=fresh(LB),res=mkRes();
   await h({method:'POST',body:{mode:'build',urls:['https://furnizor.test/produs']}},res);
   const imgs=calls.find(c=>c.url.includes('api.openai.com')).body.input[0].content.filter(p=>p.type==='input_image');
   eq('poză blocată și pentru server → sărită, anunțul iese',[res.code,imgs.every(p=>p.image_url.startsWith('data:'))],[200,true]);}
  // 3) OpenAI refuză oricum pozele → a doua încercare DOAR cu text
  {const {f,calls}=mkFetch({openaiFailsAlways:true});global.fetch=f;const h=fresh(LB),res=mkRes();
   await h({method:'POST',body:{mode:'build',urls:['https://furnizor.test/produs']}},res);
   const oa=calls.filter(c=>c.url.includes('api.openai.com'));
   eq('OpenAI refuză pozele → reîncercare fără poze, anunțul iese',[res.code,oa.length,oa[1]?.body.input[0].content.map(p=>p.type)],[200,2,['input_text']]);}
  // 4) proxy /api/openai: poză ca link → eroare 403 de descărcare → reîncercare cu poza atașată
  {const {f,calls}=mkFetch({text:'{"ok":true}'});global.fetch=f;const h=fresh(OA),res=mkRes();
   await h({method:'POST',body:{tier:'analysis',messages:[{role:'user',content:[{type:'image',source:{type:'url',url:'https://furnizor.test/img/ghirlanda-a-lifestyle-1200x1200.jpg'}},{type:'text',text:'Descrie'}]}]}},res);
   const oa=calls.filter(c=>c.url.includes('api.openai.com'));
   eq('proxy AI: a doua încercare cu poza atașată → răspuns 200',[res.code,oa.length,res.body?.content?.[0]?.text],[200,2,'{"ok":true}']);
   eq('… prima cu link, a doua cu data:',[oa[0].body.input[0].content[0].image_url.slice(0,5),oa[1].body.input[0].content[0].image_url.slice(0,10)],['https','data:image']);}
  // 5) proxy: altă eroare OpenAI (nu de descărcare) → neschimbat, fără reîncercare
  {const calls=[];global.fetch=async(u,i)=>{calls.push(u);return{ok:false,status:429,json:async()=>({error:{message:'Rate limit'}})};};const h=fresh(OA),res=mkRes();
   await h({method:'POST',body:{messages:[{role:'user',content:'salut'}]}},res);
   eq('proxy AI: altă eroare → transmisă ca înainte, o singură cerere',[res.code,calls.length],[429,1]);}
  // 6) gardă: adrese private nu se descarcă
  {const {f,calls}=mkFetch({});global.fetch=f;const h=fresh(OA),res=mkRes();
   global.fetch=async(u,i)=>{calls.push({url:String(u),body:i&&i.body?JSON.parse(i.body):null});if(String(u).includes('openai'))return{ok:false,status:400,json:async()=>DL_ERR};throw new Error('nu trebuia');};
   await h({method:'POST',body:{messages:[{role:'user',content:[{type:'image',source:{type:'url',url:'http://127.0.0.1/x.jpg'}},{type:'text',text:'x'}]}]}},res);
   eq('proxy AI: adresă locală/privată nu se descarcă (doar cererile OpenAI)',calls.every(c=>c.url.includes('openai')),true);}
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
  process.exit(failed?1:0);
})();

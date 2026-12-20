const MAX_BODY_BYTES=10*1024*1024;
// Selectare model pe 2 niveluri (al 3-lea, "listing", trăiește separat în api/listing-builder.js,
// care nu trece prin acest proxy) — vezi Environment Variables în Vercel:
//   OPENAI_MODEL          -> gpt-5.6-luna  (implicit: traduceri, reformulări, clasificări simple)
//   OPENAI_MODEL_ANALYSIS -> gpt-5.6-terra (analiză imagini, PDF-uri, research, extrageri complexe)
// Fallback în lanț: analysis -> OPENAI_MODEL_ANALYSIS, apoi OPENAI_MODEL, apoi implicitul din cod.
function simpleModel(){return process.env.OPENAI_MODEL||'gpt-5.6-luna';}
function analysisModel(){return process.env.OPENAI_MODEL_ANALYSIS||simpleModel();}
function modelForTier(tier){return tier==='analysis'?analysisModel():simpleModel();}

function contentParts(content){
  if(typeof content==='string')return[{type:'input_text',text:content}];
  if(!Array.isArray(content))return[{type:'input_text',text:String(content||'')}];
  return content.flatMap(part=>{
    if(part?.type==='text')return[{type:'input_text',text:String(part.text||'')}];
    if(part?.type==='image'){
      const src=part.source||{},image_url=src.type==='base64'?`data:${src.media_type||'image/jpeg'};base64,${src.data||''}`:src.url;
      return image_url?[{type:'input_image',image_url}]:[];
    }
    if(part?.type==='document'){
      const src=part.source||{},file_data=src.type==='base64'?`data:${src.media_type||'application/pdf'};base64,${src.data||''}`:src.url;
      return file_data?[{type:'input_file',filename:'factura.pdf',file_data}]:[];
    }
    return[];
  });
}

// #889: OpenAI descarcă singur pozele primite ca link; unele site-uri îl refuză („Error while downloading file.
// Upstream status code: 403”) și cade toată cererea. La această eroare, descărcăm noi pozele (antet de browser)
// și reîncercăm o dată cu ele atașate (data:); o poză care nu se descarcă nici de aici rămâne pe dinafară.
const IMG_HDRS={'user-agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36','accept':'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8'};
function isPrivateHost(h){return h==='localhost'||h.endsWith('.localhost')||h==='0.0.0.0'||h==='::1'||/^127\./.test(h)||/^10\./.test(h)||/^192\.168\./.test(h)||/^169\.254\./.test(h)||/^172\.(1[6-9]|2\d|3[01])\./.test(h);}
async function inlineImage(url,fetchFn=fetch){
  try{
    const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||isPrivateHost(u.hostname.toLowerCase()))return null;
    const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),6000);
    try{
      const r=await fetchFn(url,{headers:{...IMG_HDRS,referer:u.origin+'/'},redirect:'follow',signal:ctrl.signal});
      if(!r.ok)return null;
      const type=String(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
      if(!/^image\/(jpeg|jpg|png|webp|gif)$/.test(type))return null;
      const buf=Buffer.from(await r.arrayBuffer());if(!buf.length||buf.length>4*1024*1024)return null;
      return`data:${type==='image/jpg'?'image/jpeg':type};base64,${buf.toString('base64')}`;
    }finally{clearTimeout(t);}
  }catch(e){return null;}
}
function isImageDownloadError(data){return /download|upstream status|invalid_image|could not (?:process|fetch)/i.test(JSON.stringify(data?.error||data||''));}
async function inlineRemoteImages(input,fetchFn=fetch){
  let n=0;
  const out=await Promise.all(input.map(async m=>{
    if(!Array.isArray(m.content))return m;
    const parts=await Promise.all(m.content.map(async p=>{
      if(p?.type!=='input_image'||/^data:/i.test(p.image_url||''))return p;
      n++;const d=await inlineImage(p.image_url,fetchFn);return d?{...p,image_url:d}:null;
    }));
    return{...m,content:parts.filter(Boolean)};
  }));
  return{input:out,n};
}

function outputText(data){
  if(typeof data?.output_text==='string')return data.output_text;
  return(data?.output||[]).flatMap(item=>item?.content||[]).filter(x=>x?.type==='output_text').map(x=>x.text||'').join('\n');
}

module.exports=async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:{message:'Metodă nepermisă'}});
  if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:{message:'OPENAI_API_KEY nu este configurată în Vercel'}});
  try{
    const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body||{});
    if(Buffer.byteLength(raw)>MAX_BODY_BYTES)return res.status(413).json({error:{message:'Cererea AI este prea mare'}});
    const input=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!Array.isArray(input?.messages)||!input.messages.length)return res.status(400).json({error:{message:'Lipsesc mesajele pentru OpenAI'}});
    const body={
      model:modelForTier(input.tier),
      // reasoning:effort 'low' — bug real găsit (23.08.2026): modelele gpt-5.6-* fac raționament intern
      // înainte de răspuns (niveluri none/low/medium/high/xhigh/max); fără să setăm explicit unul JOS,
      // modelul poate consuma TOT bugetul de tokeni pe raționament, fără să mai apuce să scrie vreun
      // text vizibil — output_text iese gol, callAI() întoarce '', iar orice apelant care așteaptă JSON
      // (ex. citirea unui screenshot Trendyol/furnizor) eșuează cu „Răspuns invalid de la AI", deși
      // cererea a reușit tehnic (HTTP 200). Același fix era deja aplicat DOAR în api/listing-builder.js
      // (endpoint separat) — lipsea aici, în proxy-ul folosit de callAI() pentru restul aplicației
      // (sugestie categorie, citire poze, PDF facturi, Visual DNA galerie etc.). Task de redactare
      // simplă (citește o poză/extrage JSON), nu de logică multi-pas — un nivel mai mare adaugă doar
      // latență și risc de răspuns gol, fără beneficiu real.
      reasoning:{effort:'low'},
      // Plafon ridicat de la 4000 la 8000 — bug real găsit: planul Galeriei AI produs (8 cadre, câmpuri
      // multiple per cadru) cerea deja exact 4000 (cel mai mare dintre toți apelanții din index.html)
      // și tot ieșea trunchiat ("JSON Parse error: Expected ']'"), pentru că răspunsul complet depășea
      // plafonul vechi. Restul apelanților cer mult sub 4000, deci nu sunt afectați de ridicarea limitei.
      max_output_tokens:Math.min(Math.max(Number(input.max_tokens)||400,1),8000),
      input:input.messages.map(m=>({role:m.role==='assistant'?'assistant':'user',content:contentParts(m.content)}))
    };
    if(typeof input.system==='string'&&input.system.trim())body.instructions=input.system.slice(0,20000);
    // schema — opt-in structured output (Responses API `text.format`), folosit doar de apelanții care
    // trimit explicit input.schema (ex. extragerea de produse din factură) — restul apelanților (sugestie
    // categorie, listing builder etc.) nu trimit acest câmp, deci comportamentul lor rămâne identic.
    if(input.schema&&typeof input.schema==='object'){
      body.text={format:{type:'json_schema',name:String(input.schemaName||'structured_response').slice(0,64),schema:input.schema,strict:true}};
    }
    const send=b=>fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+process.env.OPENAI_API_KEY},body:JSON.stringify(b)});
    let response=await send(body);
    let data=await response.json();
    if(!response.ok&&isImageDownloadError(data)){   // #889
      const fixed=await inlineRemoteImages(body.input);
      if(fixed.n){body.input=fixed.input;response=await send(body);data=await response.json();}
    }
    if(!response.ok)return res.status(response.status).json(data);
    return res.status(200).json({content:[{type:'text',text:outputText(data)}],model:data.model,id:data.id});
  }catch(err){
    console.error('OpenAI proxy error:',err);
    return res.status(500).json({error:{message:'Eroare internă la conectarea cu OpenAI'}});
  }
};
// maxDuration — bug real, raportat direct, pe un lot real (comenzi 26.10.pdf): „nu mai găsește și
// asociază deloc bine" — multe pagini rămâneau „format nerecunoscut" chiar și după fallback-ul pe
// imagine (vezi index.html, extractAwbLabelDataWithAIVision) și după adăugarea unui timeout generos pe
// client (90s, vezi callAI). Fără acest export, Vercel folosește limita IMPLICITĂ a planului pentru
// funcția serverless — nesetată explicit, poate fi mult sub cât durează o cerere cu imagine (viziune +
// JSON structurat), mai ales sub concurență (3 cereri AWB simultane, vezi AWB_AI_MAX_CONCURRENT) —
// funcția e omorâtă de Vercel ÎNAINTE ca OpenAI să apuce să răspundă, indiferent cât de generos e
// timeout-ul clientului. 60s e maximul configurabil pe planurile standard (Hobby rămâne oricum plafonat
// la propria limită, mai mică — acest export nu poate depăși plafonul planului, doar îl folosește pe tot).
// Trebuie setat DUPĂ `module.exports=...` de mai sus — altfel reasignarea îl șterge imediat.
module.exports.config={maxDuration:60};

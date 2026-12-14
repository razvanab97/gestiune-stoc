#!/usr/bin/env node
/* Migrare ai_images → fișiere (Update #879). Pași, fiecare DOAR cu comanda lui:
     node scripts/migrate-ai-images.js                 dry-run: doar citește (fără image_data) și raportează cifrele — nu scrie nimic
     node scripts/migrate-ai-images.js --apply [--limit N] [--out DIR]
         descarcă fiecare rând, îl salvează ca fișier în DIR (implicit ~/Desktop/ai_images-export), urcă în Storage (JPEG 1600 px, prin `sips`)
         DOAR pozele folosite (anunț / Inventar / galerie aprobată), apoi înlocuiește /api/ai-image?id=N cu linkul nou în research_projects.listing,
         produse, product_generated_images. Scrie DIR/map.json (id → fișier, url). Nu șterge nimic.
     node scripts/migrate-ai-images.js --verify [--out DIR]   fiecare fișier exportat există și are mărimea corectă, fiecare URL nou răspunde, nu mai rămâne nicio referință
     node scripts/migrate-ai-images.js --clear [--out DIR]    golește image_data DOAR pentru rândurile exportate și verificate (cere --yes; doar cu acordul utilizatorului)
   Trafic: dry-run ≈ câțiva MB; --apply descarcă toate pozele o dată (≈ 279 MB pe 14.12.2026). */
const fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const SUPA_URL=(src.match(/SUPA_URL='([^']+)'/)||[])[1],SUPA_KEY=(src.match(/SUPA_KEY='([^']+)'/)||[])[1];
const args=process.argv.slice(2),has=f=>args.includes(f),val=(f,d)=>{const i=args.indexOf(f);return i>=0?args[i+1]:d;};
const OUT=val('--out',path.join(os.homedir(),'Desktop','ai_images-export')),LIMIT=Number(val('--limit',0))||0;
const AI_RE=/\/api\/ai-image\?id=(\d+)/g;
// Pur: id-urile ai_images din orice valoare (obiect/șir), cu locul unde apar.
function aiIdsIn(v){const s=typeof v==='string'?v:JSON.stringify(v||'');return[...new Set([...s.matchAll(AI_RE)].map(m=>Number(m[1])))];}
// Pur: înlocuiește linkurile (absolute sau relative, cu orice domeniu) pentru id-urile din map {id:url}; întoarce {value, n}.
function replaceAiUrls(v,map){
  let n=0;const re=/(?:https?:\/\/[^"'\s)<>]*?)?\/api\/ai-image\?id=(\d+)/g;
  const s=JSON.stringify(v),out=s.replace(re,(m,id)=>map[id]?(n++,map[id]):m);
  return{value:n?JSON.parse(out):v,n};
}
async function rest(method,p,body,extra){
  const r=await fetch(`${SUPA_URL}/rest/v1/${p}`,{method,headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY,'content-type':'application/json',prefer:'return=minimal',...(extra||{})},body:body?JSON.stringify(body):undefined});
  if(!r.ok)throw new Error(`${method} ${p.slice(0,60)}: ${r.status} ${(await r.text()).slice(0,200)}`);
  const t=await r.text();return t?JSON.parse(t):null;
}
async function scan(){
  const ids=(await rest('GET','ai_images?select=id,mime,created_at&order=id'))||[];
  const projects=(await rest('GET','research_projects?select=id,title,listing'))||[];
  const prods=(await rest('GET','produse?select=*'))||[];
  const frames=(await rest('GET','product_generated_images?select=id,project_id,generated_image_url,approved,status'))||[];
  const used={listing:new Set(),produse:new Set(),approved:new Set(),frames:new Set()};
  projects.forEach(p=>aiIdsIn(p.listing).forEach(i=>used.listing.add(i)));
  prods.forEach(p=>aiIdsIn(p).forEach(i=>used.produse.add(i)));
  frames.forEach(f=>aiIdsIn(f.generated_image_url).forEach(i=>{used.frames.add(i);if(f.approved)used.approved.add(i);}));
  const all=new Set(ids.map(r=>r.id)),needRemote=new Set([...used.listing,...used.produse,...used.approved]);
  const anyRef=new Set([...needRemote,...used.frames]);
  return{ids,projects,prods,frames,used,all,needRemote,anyRef,orphans:[...all].filter(i=>!anyRef.has(i)),dangling:[...anyRef].filter(i=>!all.has(i))};
}
function report(s){
  const MB=279/275;   // mărimea medie măsurată (279 MB / 275 rânduri, 14.12.2026)
  console.log(`ai_images: ${s.all.size} rânduri (~${Math.round(s.all.size*MB)} MB în bază)`);
  console.log(`  folosite într-un anunț (research_projects.listing): ${s.used.listing.size}`);
  console.log(`  folosite în Inventar (produse):                      ${s.used.produse.size}`);
  console.log(`  cadre de galerie aprobate:                           ${s.used.approved.size}`);
  console.log(`  → de urcat în Storage, comprimate (JPEG 1600 px):     ${s.needRemote.size}  (~${Math.round(s.needRemote.size*0.28)} MB în Storage, față de ~${Math.round(s.needRemote.size*MB)} MB acum)`);
  console.log(`  doar în cadre de galerie neaprobate:                 ${[...s.used.frames].filter(i=>!s.needRemote.has(i)).length}  (doar export local)`);
  console.log(`  nefolosite nicăieri:                                 ${s.orphans.length}  (doar export local)`);
  console.log(`  referințe către rânduri inexistente:                 ${s.dangling.length}`);
  const rows=s.projects.filter(p=>aiIdsIn(p.listing).length).length+s.prods.filter(p=>aiIdsIn(p).length).length+s.frames.filter(f=>aiIdsIn(f.generated_image_url).length).length;
  console.log(`  rânduri de actualizat la --apply: ${rows} (dosare ${s.projects.filter(p=>aiIdsIn(p.listing).length).length}, produse ${s.prods.filter(p=>aiIdsIn(p).length).length}, cadre ${s.frames.filter(f=>aiIdsIn(f.generated_image_url).length).length})`);
  console.log(`  după --clear, baza scade cu ~${Math.round(s.all.size*MB)} MB (din 387 MB).`);
}
async function apply(s){
  fs.mkdirSync(OUT,{recursive:true});
  const mapFile=path.join(OUT,'map.json'),map=fs.existsSync(mapFile)?JSON.parse(fs.readFileSync(mapFile,'utf8')):{};
  const todo=[...s.all].filter(id=>!map[id]||!map[id].file).slice(0,LIMIT||undefined);
  console.log(`Export: ${todo.length} rânduri → ${OUT}`);
  for(const id of todo){
    const row=(await rest('GET',`ai_images?id=eq.${id}&select=id,image_data,mime`))?.[0];
    if(!row||!row.image_data){console.log(`  #${id}: gol, sărit`);continue;}
    const buf=Buffer.from(row.image_data,'base64'),ext=/jpe?g/.test(row.mime||'')?'jpg':'png',file=path.join(OUT,`ai-${id}.${ext}`);
    fs.writeFileSync(file,buf);
    const e={file,size:buf.length};
    if(s.needRemote.has(id)){
      const jpg=path.join(OUT,`ai-${id}-1600.jpg`);
      execFileSync('sips',['-s','format','jpeg','-s','formatOptions','82','-Z','1600',file,'--out',jpg],{stdio:'ignore'});
      const body=fs.readFileSync(jpg),name=`ai-${id}-${Date.now().toString(36)}.jpg`;
      const r=await fetch(`${SUPA_URL}/storage/v1/object/product-images/${name}`,{method:'POST',headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY,'Content-Type':'image/jpeg','cache-control':'max-age=31536000'},body});
      if(!r.ok)throw new Error(`Storage #${id}: ${r.status} ${(await r.text()).slice(0,160)}`);
      e.url=`${SUPA_URL}/storage/v1/object/public/product-images/${name}`;e.jpgSize=body.length;
    }
    map[id]=e;fs.writeFileSync(mapFile,JSON.stringify(map,null,1));
    console.log(`  #${id}: ${Math.round(buf.length/1024)} KB${e.url?` → Storage ${Math.round(e.jpgSize/1024)} KB`:' (doar local)'}`);
  }
  const urls={};Object.entries(map).forEach(([id,e])=>{if(e.url)urls[id]=e.url;});
  let n=0;const now=new Date().toISOString();
  for(const p of s.projects){const r=replaceAiUrls(p.listing,urls);if(r.n){await rest('PATCH',`research_projects?id=eq.${p.id}`,{listing:r.value,updated_at:now});n+=r.n;}}
  for(const p of s.prods){const patch={};let k=0;for(const [col,v] of Object.entries(p)){if(col==='id')continue;const r=replaceAiUrls(v,urls);if(r.n){patch[col]=r.value;k+=r.n;}}if(k){await rest('PATCH',`produse?id=eq.${p.id}`,patch);n+=k;}}
  for(const f of s.frames){const r=replaceAiUrls(f.generated_image_url,urls);if(r.n){await rest('PATCH',`product_generated_images?id=eq.${f.id}`,{generated_image_url:r.value});n+=r.n;}}
  console.log(`Linkuri înlocuite: ${n}. Hartă: ${mapFile}. Nimic șters. Pasul următor: --verify`);
}
async function verify(s){
  const mapFile=path.join(OUT,'map.json');if(!fs.existsSync(mapFile)){console.log('Lipsește '+mapFile+' — rulează întâi --apply');return false;}
  const map=JSON.parse(fs.readFileSync(mapFile,'utf8'));let bad=0;
  for(const [id,e] of Object.entries(map)){
    if(!fs.existsSync(e.file)||fs.statSync(e.file).size!==e.size){bad++;console.log(`  #${id}: fișier lipsă/mărime greșită`);}
    if(e.url){const r=await fetch(e.url,{method:'HEAD'});if(!r.ok){bad++;console.log(`  #${id}: URL ${r.status}`);}}
  }
  const left=[...s.anyRef].filter(id=>map[id]?.url);   // referințe rămase către rânduri care au deja URL nou
  const notExported=[...s.all].filter(id=>!map[id]);
  console.log(`Exportate: ${Object.keys(map).length}/${s.all.size} · probleme: ${bad} · referințe vechi rămase (cu URL nou): ${left.length} · neexportate: ${notExported.length}`);
  return!bad&&!left.length&&!notExported.length;
}
async function clear(s){
  if(!has('--yes')){console.log('--clear golește image_data în bază. Rulează cu --yes DOAR după acordul utilizatorului și după --verify fără probleme.');return;}
  if(!(await verify(s))){console.log('Verificarea are probleme — nu golesc nimic.');return;}
  const map=JSON.parse(fs.readFileSync(path.join(OUT,'map.json'),'utf8'));let n=0;
  for(const id of Object.keys(map)){await rest('PATCH',`ai_images?id=eq.${id}`,{image_data:''});n++;}
  console.log(`image_data golit pe ${n} rânduri (fișierele rămân în ${OUT}, cele folosite și în Storage).`);
}
if(require.main===module)(async()=>{
  if(!SUPA_URL||!SUPA_KEY)throw new Error('Nu găsesc SUPA_URL/SUPA_KEY în index.html');
  const s=await scan();report(s);
  if(has('--apply'))await apply(s);
  else if(has('--verify'))await verify(await scan());
  else if(has('--clear'))await clear(s);
  else console.log('\nDRY-RUN — nu s-a scris nimic. Pasul următor (doar cu acord): --apply (poți începe cu --limit 3).');
})().catch(e=>{console.error('Eroare:',e.message);process.exit(1);});
module.exports={aiIdsIn,replaceAiUrls};

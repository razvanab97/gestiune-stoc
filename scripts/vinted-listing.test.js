#!/usr/bin/env node
/* Test Vinted (Update #834 → #880: DOUĂ postări, câte una pe cont): vintedSanitize, vintedFacts, cadrele Vinted pe 2 seturi × 3 poze,
   refacerea unui singur set, dosarele vechi cu 4 cadre, numele fișierelor de pe SSD, cele 2 anunțuri text și fișierele RTF cu prețul
   de achiziție (doar în fișier). Funcțiile REALE din index.html. Rulează: node scripts/vinted-listing.test.js */
const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const lineV=n=>{const i=src.indexOf('const '+n+'=');if(i<0)throw new Error('lipsește '+n);return src.slice(i,src.indexOf('\n',i)+1);};
const arrV=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf('\n];\n',i)+4);};
const brk=n=>{const i=src.indexOf('const '+n+'=');let d=0,k=src.indexOf('[',i);for(;k<src.length;k++){if(src[k]==='[')d++;else if(src[k]===']'){d--;if(!d)break;}}return src.slice(i,k+1)+';\n';};
const GAL_CONSTS=arrV('GALLERY_VINTED_SLOTS')+arrV('GALLERY_VINTED_SCENES')+lineV('GALLERY_VINTED_SCENES_EN')+lineV('GALLERY_VINTED_PARTIAL')+arrV('GALLERY_VINTED_HOMES')+lineV('GALLERY_VINTED_LIGHTS')+lineV('GALLERY_VINTED_ROLES')+lineV('GALLERY_VINTED_SETS')+lineV('GALLERY_VINTED_SIDE')+arrV('GALLERY_VINTED_SPOTS')+lineV('GALLERY_VINTED_TONE')+lineV('GALLERY_RECENT_KEY');
const GAL_FNS=['galleryRecentGet','galleryRecentPush','galleryVintedSlotOf','galleryVintedRoleOfSlot','galleryVintedRoleOf','galleryVintedSetOf','galleryVintedScene','galleryVintedCam','galleryVintedAvoid','galleryVintedFrames','galleryVintedFileBase','galleryIsVinted','galleryVintedMissing','galleryVintedReplace','galleryVintedAddPlan','galleryVintedPrompt','galleryMetaKey','galleryMetaSave','galleryMetaApply'];
const VST={};
const A=new Function('__st','__g',GAL_CONSTS+"const LISTING_DISCLAIMER='Notă: Descrierea și imaginile acestei listări au fost realizate cu AI.';const localStorage={getItem:k=>__st[k]||null,setItem:(k,v)=>{__st[k]=v}};"+
  'function galleryFor(){return __g}function updateGallerySetting(id,k,v){__g.settings[k]=v}'+
  ['vintedNoDia','vintedSanitize','vintedWithNote','vintedFacts',...GAL_FNS].map(grab).join('\n')+
  ';return{vintedSanitize,vintedWithNote,vintedFacts,'+GAL_FNS.join(',')+',GALLERY_VINTED_SCENES,GALLERY_VINTED_HOMES,GALLERY_VINTED_LIGHTS,GALLERY_VINTED_TONE,GALLERY_VINTED_SPOTS}')(VST,{dna:{must_preserve:['galben','cupă neagră']},settings:{},plan:[]});
const G=(()=>{const g={dna:{must_preserve:['galben','cupă neagră']},settings:{},plan:[]};return g;})();

eq('linkuri/telefon/email/rețele: propoziția întreagă dispare, restul rămâne',A.vintedSanitize('Vând un excavator nou. Vezi www.site.ro sau sună la 0722 123 456.\n• Material: plastic\nScrie-mi pe WhatsApp. Răspund repede.'),'Vand un excavator nou.\n• Material: plastic\nRaspund repede.');
eq('fără hashtag-uri și fără „aici pe Vinted”; textul rămâne',A.vintedSanitize('Îmi poți scrie, aici pe Vinted.\n#excavator #jucarii\nMerge foarte bine #nou'),'Imi poti scrie.\nMerge foarte bine');
const proj={links:[{platform:'furnizor',title:'Buldozer metalic, die-cast, galben, 21x8.5x6 cm',description:'Cupă funcțională',specs:{Material:'metal'},product_code:'8888'},{platform:'emag',title:'Excavator concurent',description:'lumini și sunete'},{platform:'furnizor',url:'x',status:'aștept screenshot'}]};
const fx=A.vintedFacts({title:'Anunț eMAG',bullets:['lumini']},proj);
eq('sursa = doar furnizorul (nu eMAG, nu anunțul generat, nu rânduri goale)',[fx.length,fx[0].titlu,JSON.stringify(fx).includes('concurent'),JSON.stringify(fx).includes('Anunț eMAG')],[1,'Buldozer metalic, die-cast, galben, 21x8.5x6 cm',false,false]);
eq('fără furnizor → listă goală (butonul cere linkul)',A.vintedFacts({},{links:[{platform:'emag',title:'x'}]}).length,0);
eq('Vinted: fără nota AI (#853), și scoasă din textele vechi',[A.vintedWithNote('Vând x.'),A.vintedWithNote('Vând x.\n\nNotă: Descrierea și imaginile acestei listări au fost realizate cu AI.')],['Vând x.','Vând x.']);

console.log('\n— #880: 6 cadre Vinted = 2 postări × 3 poze, oglindite (dreapta / stânga) —');
let sd=1;const rnd=()=>{sd=(sd*9301+49297)%233280;return sd/233280;};
const fr=A.galleryVintedFrames(9,['r1'],{rnd});
const S1=fr.filter(f=>f.vset===1),S2=fr.filter(f=>f.vset===2);
eq('6 cadre, pozițiile 9-14, tip vinted, fără text, cu referințele',fr.map(f=>[f.position,f.type,f.overlay_bullets.length,f.reference_images.length]),[9,10,11,12,13,14].map(p=>[p,'vinted',0,1]));
eq('3 pe set, în ordinea copertă / lateral / din spate cu cutia',[S1.map(A.galleryVintedRoleOf),S2.map(A.galleryVintedRoleOf)],[['cover','side','back'],['cover','side','back']]);
eq('aceleași 3 poze, oglindite: Postarea 1 din dreapta, Postarea 2 din stânga',[S1.map(f=>f.title),S2.map(f=>f.title)],
  [['Vinted — copertă, din dreapta','Vinted — lateral dreapta','Vinted — din spate cu cutia, dreapta'],['Vinted — copertă, din stânga','Vinted — lateral stânga','Vinted — din spate cu cutia, stânga']]);
const sets=[];for(let k=0;k<60;k++)sets.push(A.galleryVintedFrames(9,['r1'],{rnd}));
const by=(s,n)=>s.filter(f=>f.vset===n);
eq('60 de generări: în set același loc, aceeași casă și lumină în toate 3 pozele',sets.every(s=>[1,2].every(n=>new Set(by(s,n).map(f=>f.vspot+'|'+f.vhome+'|'+f.vlight)).size===1)),true);
eq('60 de generări: cealaltă postare — alt loc (fundal), altă casă, altă lumină',sets.every(s=>{const a=by(s,1)[0],b=by(s,2)[0];return a.vspot!==b.vspot&&a.vhome!==b.vhome&&a.vlight!==b.vlight;}),true);
eq('60 de generări: casa și lumina celor două postări au și ton diferit (cald / rece)',sets.every(s=>{const a=by(s,1)[0],b=by(s,2)[0],T=A.GALLERY_VINTED_TONE;return T[a.vhome]!==T[b.vhome]&&T[a.vlight]!==T[b.vlight];}),true);
eq('generare după generare se schimbă locul (fundalul) — nu se repetă cu cel de dinainte',sets.slice(1).every((s,k)=>!by(s,1).concat(by(s,2)).some(f=>[by(sets[k],1)[0].vspot,by(sets[k],2)[0].vspot].includes(f.vspot))),true);
{const p1=A.galleryVintedPrompt(1,S1[0]),p2=A.galleryVintedPrompt(1,S2[0]),pb=A.galleryVintedPrompt(1,S1[2]),H=k=>A.GALLERY_VINTED_HOMES.find(x=>x.k===k).en,SPt=k=>A.GALLERY_VINTED_SPOTS.find(x=>x.k===k).en;
 eq('promptul fiecărui cadru: unghiul lui, locul + casa postării; telefon, fără oameni/animale/text, produsul identic, nimic adăugat',
  [/FRONT-RIGHT/.test(p1),/FRONT-LEFT/.test(p2),p1.includes(SPt(S1[0].vspot))&&p1.includes(H(S1[0].vhome)),p1.includes(SPt(S2[0].vspot)),/same spot in all 3 photos/.test(p1),...['SMARTPHONE','no people','no pets','No text','IDENTICAL','Do not add accessories','galben, cupă neagră'].map(k=>p1.includes(k)&&p2.includes(k))],[true,true,true,false,true,true,true,true,true,true,true,true]);
 eq('poza 3: spatele, cu cutia originală (doar dacă există în pozele de referință), din spate-dreapta',[/BACK of the product/.test(pb),/REAR-RIGHT/.test(pb),/original box from the reference photos/.test(pb),/show no box, only the back/.test(pb)],[true,true,true,true]);
 eq('toate scenele: fără română în partea de scenă (au variantă în engleză)',A.GALLERY_VINTED_SCENES.every(x=>!/[ăâîșț]/.test(A.galleryVintedPrompt(1,{...x,type:'vinted',vhome:'scandi',vlight:'overcast',vspot:'bed'}).split('The product must')[0])),true);}

console.log('\n— setul se păstrează după reîncărcare (frameMeta, cheie tip|titlu) —');
{const g={settings:{},plan:fr.map(f=>({...f}))};
 const Fm=new Function('__g',GAL_CONSTS+'const localStorage={getItem:()=>null,setItem:()=>{}};function galleryFor(){return __g}function updateGallerySetting(id,k,v){__g.settings[k]=v}'+GAL_FNS.map(grab).join('\n')+';return{galleryMetaSave,galleryMetaApply,galleryVintedSetOf}')(g);
 Fm.galleryMetaSave(1);
 const fromDb=fr.map(f=>({position:f.position,type:'vinted',title:f.title,status:'planned'}));   // ce vine din product_generated_images (fără vset/loc/casă/lumină)
 const g2={settings:JSON.parse(JSON.stringify(g.settings)),plan:fromDb};Fm.galleryMetaApply(g2);
 eq('după reîncărcare: fiecare cadru își recapătă postarea, locul, casa și lumina',g2.plan.map(f=>[f.vset,f.vspot,f.vhome,f.vlight]),fr.map(f=>[f.vset,f.vspot,f.vhome,f.vlight]));
 eq('cheile frameMeta sunt unice (titlurile diferă între postări)',Object.keys(g.settings.frameMeta).length,6);}

console.log('\n— refacerea unui singur set —');
{const emag=[1,2,3].map(p=>({position:p,type:'hero',title:'eMAG '+p,url:'u'+p}));
 const plan=[...emag,...fr.map(f=>({...f,dbId:100+f.position}))];
 const before=JSON.stringify(plan.filter(f=>f.vset===1||f.type!=='vinted'));
 const r=A.galleryVintedReplace(plan,2,['r1'],rnd);
 const n1=r.plan.filter(f=>f.type==='vinted'&&f.vset===1),n2=r.plan.filter(f=>f.type==='vinted'&&f.vset===2);
 eq('Postarea 2 refăcută: Postarea 1 și cadrele eMAG identice (aceleași obiecte, aceeași ordine)',JSON.stringify(r.plan.filter(f=>f.vset===1||f.type!=='vinted')),before);
 eq('Postarea 2 nouă: aceleași unghiuri (stânga), alt loc / casă / lumină decât Postarea 1 și decât setul vechi',
  [n2.map(f=>f.title),n2[0].vspot!==n1[0].vspot&&n2[0].vspot!==S2[0].vspot,n2[0].vhome!==n1[0].vhome&&n2[0].vhome!==S2[0].vhome,n2[0].vlight!==n1[0].vlight&&n2[0].vlight!==S2[0].vlight],[S2.map(f=>f.title),true,true,true]);
 eq('ocupă pozițiile vechi ale setului; se șterg din bază doar cadrele vechi ale Postării 2',[n2.map(f=>f.position),r.old.map(f=>f.dbId)],[[12,13,14],[112,113,114]]);
 const r1=A.galleryVintedReplace(plan,1,['r1'],rnd);
 eq('Postarea 1 refăcută: Postarea 2 neatinsă',JSON.stringify(r1.plan.filter(f=>f.vset===2)),JSON.stringify(plan.filter(f=>f.vset===2)));
 const rb=A.galleryVintedReplace(plan,0,['r1'],rnd);
 eq('„Recreează doar cadrele Vinted” (ambele): 6 cadre noi, eMAG neatins',[rb.plan.filter(f=>f.type==='vinted').length,rb.plan.slice(0,3).map(f=>f.url)],[6,['u1','u2','u3']]);}

console.log('\n— dosar vechi cu 4 cadre Vinted (fără postare) —');
{const old=[{position:9,type:'vinted',title:'Vinted — pe pat',vhome:'warm',vlight:'morning',url:'local:aaa'},{position:10,type:'vinted',title:'Vinted — pe masă / podea',vhome:'warm',vlight:'morning',url:'local:bbb'},{position:11,type:'vinted',title:'Vinted — detaliu de aproape',vhome:'warm',vlight:'morning'},{position:12,type:'vinted',title:'Vinted — altă parte / ce primești',vhome:'warm',vlight:'morning',url:'/api/ai-image?id=5'}];
 const plan=[{position:1,type:'hero',title:'H'},...old.map(f=>({...f}))];
 eq('se deschide ca Postarea 1 (toate 4): copertă / lateral (fost „acasă”) / spate (fost „detaliu”) / spate',[plan.slice(1).map(A.galleryVintedSetOf),plan.slice(1).map(A.galleryVintedRoleOf)],[[1,1,1,1],['cover','side','back','back']]);
 eq('lipsește doar Postarea 2 (3 cadre)',A.galleryVintedMissing({plan}),[{set:2,k:'cover'},{set:2,k:'side'},{set:2,k:'back'}]);
 eq('numele fișierelor pentru setul vechi: 1-01-coperta, 1-02-lateral, 1-03-spate, 1-04-spate',plan.slice(1).map(f=>A.galleryVintedFileBase(plan,f)),['1-01-coperta','1-02-lateral','1-03-spate','1-04-spate']);
 const add=A.galleryVintedAddPlan(plan,['r1'],rnd);
 eq('„+ Adaugă cadrele Vinted lipsă” → Postarea 2 (3 cadre din stânga, pozițiile 13-15), altă casă și lumină; cadrele vechi și pozele lor neatinse',
  [add.map(f=>[f.vset,f.position]),add.map(f=>f.title),add[0].vhome!=='warm'&&add[0].vlight!=='morning',plan.slice(1).map(f=>[f.title,f.url||null,f.vhome])],
  [[[2,13],[2,14],[2,15]],S2.map(f=>f.title),true,old.map(f=>[f.title,f.url||null,'warm'])]);
 const r=A.galleryVintedReplace(plan,1,['r1'],rnd);
 eq('„Recreează doar setul acesta” pe setul vechi → 3 cadre noi (din dreapta) la pozițiile 9-11',r.plan.filter(f=>f.type==='vinted').map(f=>[f.vset,f.position,f.title]),S1.map((f,k)=>[1,9+k,f.title]));}
{const old4=[{position:9,type:'vinted',title:'Vinted — pe pat'},{position:10,type:'vinted',title:'Vinted — pe masă / podea'},{position:11,type:'vinted',title:'Vinted — detaliu de aproape'},{position:12,type:'vinted',title:'Vinted — cu ambalajul original'}];
 const plan=[{position:1,type:'hero',title:'H'},...old4.map(f=>({...f}))];const{plan:p2}=A.galleryVintedReplace(plan,1,['r1'],rnd);
 eq('#887 cazul real: dosar vechi, „Recreează doar setul acesta” pe Postarea 1 → rămâne doar Postarea 1 (3), lipsește Postarea 2',[p2.filter(f=>f.type==='vinted').length,A.galleryVintedMissing({plan:p2}).length],[3,3]);
 const add=A.galleryVintedAddPlan(p2,['r1'],rnd);p2.push(...add);
 eq('#887 … completarea adaugă Postarea 2 (din stânga, alt loc/casă) → 3 + 3',[p2.filter(f=>f.type==='vinted'&&f.vset===1).length,add.map(f=>f.title),add[0].vspot!==p2.find(f=>f.vset===1&&f.type==='vinted').vspot,add[0].vhome!==p2.find(f=>f.vset===1&&f.type==='vinted').vhome],[3,S2.map(f=>f.title),true,true]);}
eq('#887 „Recreează setul” completează și postarea lipsă; deschiderea galeriei completează automat',[/fresh\.push\(\.\.\.galleryVintedAddPlan\(plan,/.test(grab('galleryRecreateVinted')),/galleryVintedMissing\(g\)\.length\)\{try\{await galleryAddVintedFrames\(projectId,true\)/.test(grab('loadProductGallery')),/g\._settingsRead&&g\.plan\.some/.test(grab('loadProductGallery')),/select=gallery_settings,visual_dna,gallery_ref_images/.test(grab('loadProductGallery'))],[true,true,true,true]);
eq('numele fișierelor pentru 2 postări noi',fr.map(f=>A.galleryVintedFileBase(fr,f)),['1-01-coperta','1-02-lateral','1-03-spate','2-01-coperta','2-02-lateral','2-03-spate']);
eq('pe SSD: pozele Vinted direct în folderul produsului, cu numele de mai sus și extensia reală',/vinted\?`\$\{galleryVintedFileBase\(galleryFor\(projectId\)\.plan,f\)\}\.\$\{ext\}`/.test(grab('rsxStoreGalleryBlob'))&&/const sub=vinted\?'':/.test(grab('rsxStoreGalleryBlob')),true);
eq('↻ pe un cadru Vinted → același unghi, alt loc (nu al celeilalte postări)',/galleryVintedScene\(role,set\)/.test(grab('regenerateFramePlan'))&&/x\.k!==f\.vspot&&!av\.spots\.includes\(x\.k\)/.test(grab('regenerateFramePlan')),true);
eq('buildGalleryFramePrompt trimite cadrele Vinted pe promptul lor',/if\(galleryIsVinted\(f\)\)return galleryVintedPrompt\(projectId,f\)/.test(grab('buildGalleryFramePrompt')),true);
eq('cadrele Vinted nu primesc text pe poză',/galleryIsVinted\(f\)[^;]*\)return'none'/.test(grab('galleryTextLayoutKind').replace(/\s/g,'')),true);
eq('planul nou: cadrele eMAG + cele 6 Vinted (dacă setarea nu e „fără”)',/g\.settings\.vinted===false\?frames:\[\.\.\.frames,\.\.\.galleryVintedFrames/.test(grab('createGalleryPlan')),true);
eq('„+ Adaugă” scrie în bază doar cadrele noi (nu rescrie planul)',/persistGalleryPlan/.test(grab('galleryAddVintedFrames')),false);

console.log('\n— #880: 2 anunțuri text —');
const T=new Function('__ctx',"const EUR_RON=5.07;const VINTED_CONDITIONS=['Nou, cu etichetă','Nou, fără etichetă'];"+brk('VINTED_ANGLES')+brk('VINTED_ORDERS')+
  'const listingProjectId=__ctx.pid;const researchProjects=__ctx.rp;const esc=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");'+
  ['vintedNoDia','vintedSanitize','vintedWithNote','vintedPosts','vintedSetPosts','vintedBuyPriceText','vintedRtfEsc','vintedRtf','vintedSectionHtml','vintedWords','vintedSimilar','vintedHead','vintedTooClose','vintedPickAngleEx'].map(grab).join('\n')+
  ';return{vintedPosts,vintedSetPosts,vintedBuyPriceText,vintedRtf,vintedSectionHtml,vintedTooClose,vintedPickAngleEx}');
const ctxT={pid:7,rp:[{id:7,acquisition_price:22.71,links:[{platform:'furnizor',price:4.48,currency:'EUR'}]}]};
const X=T(ctxT);
const oldL={title:'x',vinted:{title:'Masinuta metalica SUV grena',description:'Vand masinuta.',condition:'Nou, cu etichetă',angle:'poveste',prev:[{title:'v0',description:'d0'}]}};
eq('format vechi → Postarea 1 (cu variantele vechi), Postarea 2 goală',X.vintedPosts(oldL).map(p=>p&&[p.title,p.angle,p.prev.length]),[['Masinuta metalica SUV grena','poveste',1],null]);
{const l=JSON.parse(JSON.stringify(oldL));X.vintedSetPosts(l,[X.vintedPosts(l)[0],{title:'SUV din metal',description:'Altfel.',angle:'cadou'}]);
 eq('salvare: posts[0..1] + Postarea 1 oglindită în câmpurile vechi (compatibil)',[l.vinted.posts.length,l.vinted.posts[1].title,l.vinted.title,l.vinted.description,l.vinted.condition],[2,'SUV din metal','Masinuta metalica SUV grena','Vand masinuta.','Nou, cu etichetă']);}
eq('prețul de achiziție: lei + euro când furnizorul e în EUR; doar lei; doar furnizor EUR; nimic → „necompletat”',[
  X.vintedBuyPriceText(ctxT.rp[0]),X.vintedBuyPriceText({acquisition_price:40,links:[]}),X.vintedBuyPriceText({acquisition_price:0,links:[{platform:'furnizor',price:10,currency:'EUR'}]}),
  X.vintedBuyPriceText({acquisition_price:0,links:[{platform:'emag',price:99,currency:'RON'}]}),X.vintedBuyPriceText(null),X.vintedBuyPriceText({acquisition_price:30,links:[{platform:'furnizor',price:9,currency:'EUR'}]})],
  ['4,48 EUR (22,71 RON)','40,00 RON','10,00 EUR (50,70 RON)','necompletat','necompletat','30,00 RON']);
{const post={title:'Masinuta {SUV} grena',description:'Vand masinuta noua.\n\nDimensiuni 15,5 x 7 cm.'};const r=X.vintedRtf('4,48 EUR (22,71 RON)',post);
 eq('RTF: rând bold cu prețul, linia „NU COPIA”, titlul, rând gol, descrierea; acolade scăpate',[r.startsWith('{\\rtf1'),r.includes('{\\b Pret achizitie: 4,48 EUR (22,71 RON)}\\par'),r.indexOf('NU COPIA')>r.indexOf('Pret achizitie')&&r.indexOf('NU COPIA')<r.indexOf('Masinuta'),r.includes('Masinuta \\{SUV\\} grena\\par\n\\par\nVand masinuta')],[true,true,true,true]);
 if(process.platform==='darwin'){const f=path.join(os.tmpdir(),'vinted-test-'+process.pid+'.rtf');fs.writeFileSync(f,r);let txt='';try{txt=cp.execFileSync('textutil',['-convert','txt','-stdout',f]).toString();}catch(e){}fs.unlinkSync(f);
  eq('RTF citit de textutil (macOS): exact structura cerută',txt.split('\n').slice(0,6),['Pret achizitie: 4,48 EUR (22,71 RON)','--- NU COPIA PE VINTED CE E MAI SUS ---','Masinuta {SUV} grena','','Vand masinuta noua.','']);}
 eq('RTF fără preț în dosar → „Pret achizitie: necompletat”',X.vintedRtf('necompletat',post).includes('{\\b Pret achizitie: necompletat}'),true);}
{const l={title:'x',vinted:{posts:[{title:'Masinuta metalica SUV grena',description:'Vand masinuta noua.'},{title:'SUV din metal grena',description:'Cauti un cadou?'}]}};
 const h=X.vintedSectionHtml(l);
 const pub=[...h.matchAll(/<textarea[^>]*>([\s\S]*?)<\/textarea>/g)].map(m=>m[1]).join('|')+[...h.matchAll(/<input id="vinted-title-\d"[^>]*value="([^"]*)"/g)].map(m=>m[1]).join('|');
 eq('interfață: 2 postări separate, fiecare cu titlu, descriere, Copiază și ↻ Regenerează postarea N; + „Salvează descrierile pe SSD”',
  ['vinted-title-1','vinted-desc-1','vinted-title-2','vinted-desc-2','vintedGenerate(0)','vintedGenerate(1)','Regenerează postarea 2','vintedSaveToSsd()','Salvează descrierile pe SSD'].map(k=>h.includes(k)),[true,true,true,true,true,true,true,true,true]);
 eq('prețul NU e în textul public (titluri, descrieri) și „Copiază” ia doar câmpurile',[pub.includes('22,71'),pub.includes('4,48'),[...h.matchAll(/rsxCopy\(([^,]+),/g)].every(m=>/^document\.getElementById\('vinted-(title|desc)-\d'\)\.value$/.test(m[1]))],[false,false,true]);}
{const l={title:'x',vinted:{posts:[{title:'A',description:'a'},null]}};const h=X.vintedSectionHtml(l);eq('doar Postarea 1 generată → buton „Generează postarea 2”',h.includes('✨ Generează postarea 2'),true);}
eq('prea asemănătoare: același început de titlu / de descriere / multe cuvinte comune; diferite → nu',[
  X.vintedTooClose({title:'Masinuta metalica rosie',description:'Cauti un cadou?'},[{title:'Masinuta metalica SUV',description:'Vand ceva nou.'}]),
  X.vintedTooClose({title:'SUV din metal',description:'Vand masinuta noua azi.'},[{title:'Masinuta metalica SUV',description:'Vand masinuta noua, cu eticheta.'}]),
  X.vintedTooClose({title:'SUV din metal grena',description:'Model mic de colectie, finisaj metalizat, usi care se deschid.'},[{title:'Masinuta metalica SUV grena',description:'Vand masinuta metalica tip SUV, noua, cu eticheta.'}])],[true,true,false]);
eq('unghiul: niciodată cel al celeilalte postări sau cel folosit data trecută',[0,.2,.5,.8,.99].every(r=>!['poveste','cadou'].includes(X.vintedPickAngleEx(['poveste','cadou'],r).k)),true);

// generarea (AI simulat): ambele postări, apoi doar una
const ctx={listingData:null,listingProjectId:7,researchProjects:[{id:7,links:[]}],calls:[],answers:[],toasts:[]};
const doc={getElementById:id=>id==='vinted-cond'?{value:'Nou, cu etichetă'}:/^vinted-(title|desc)-/.test(id)?null:{set innerHTML(v){},disabled:false,textContent:''}};
const B=new Function('ctx','document','toast',brk('VINTED_ANGLES')+brk('VINTED_ORDERS')+
  ['vintedNoDia','vintedSanitize','vintedWithNote','vintedWords','vintedSimilar','vintedHead','vintedTooClose','vintedPickAngleEx','vintedPosts','vintedSetPosts','vintedCollect','vintedWriteOne','vintedGenerate'].map(n=>(/^(vintedWriteOne|vintedGenerate)$/.test(n)?'async ':'')+grab(n)).join('\n').replace(/\blistingData\b/g,'ctx.listingData').replace(/\blistingProjectId\b/g,'ctx.listingProjectId').replace(/\bresearchProjects\b/g,'ctx.researchProjects')+
  ';function vintedFacts(){return[{titlu:"Masinuta SUV grena 15,5x7 cm"}]}function vintedSectionHtml(){return""}async function vintedPersist(){}async function callAI(m){ctx.calls.push(m[0].content);return JSON.stringify(ctx.answers.shift())}'+
  ';return{vintedGenerate}')(ctx,doc,(m)=>ctx.toasts.push(m));
(async()=>{
  ctx.listingData={title:'Anunt',vinted:null};
  ctx.answers=[{title:'Mașinuță metalică SUV grena, 15,5x7 cm',description:'Vând mașinuță metalică tip SUV, nouă, cu etichetă. Îmi poți scrie dacă ai întrebări.'},
    {title:'Mașinuță metalică, model SUV',description:'Vând mașinuță metalică SUV, nouă.'},   // prea asemănătoare cu 1 → se cere din nou
    {title:'SUV de jucarie din metal, culoare grena',description:'Cauti un cadou pentru un mic pasionat de masini? Aceasta jucarie din metal are 15,5 x 7 cm.'}];
  await B.vintedGenerate();const P=ctx.listingData.vinted.posts;
  eq('„Generează cele 2 postări”: 2 postări, fără diacritice, titluri și începuturi diferite',[P.length,/[ăâîșțşţ]/i.test(JSON.stringify(P)),P[0].title,P[1].title],[2,false,'Masinuta metalica SUV grena, 15,5x7 cm','SUV de jucarie din metal, culoare grena']);
  eq('Postarea 2: primește Postarea 1 ca interzisă, altă ordine a informațiilor, alt unghi; a ieșit prea asemănătoare → cerută din nou',
   [ctx.calls.length,/POSTAREA 1 din 2/.test(ctx.calls[0]),/TEXTE INTERZISE/.test(ctx.calls[0]),/POSTAREA 2 din 2/.test(ctx.calls[1]),ctx.calls[1].includes('Cealaltă postare (celălalt cont): TITLU „Masinuta metalica SUV grena'),ctx.calls[0].match(/ORDINEA INFORMAȚIILOR[^\n]*/)[0]!==ctx.calls[1].match(/ORDINEA INFORMAȚIILOR[^\n]*/)[0],P[0].angle!==P[1].angle,/prea asemănătoare/.test(ctx.calls[2])],
   [3,true,false,true,true,true,true,true]);
  eq('promptul cere fapte doar de la furnizor, fără diacritice, fără prețuri',[/SINGURA sursă este informația de la furnizor/.test(ctx.calls[0]),/FĂRĂ diacritice/.test(ctx.calls[0]),/prețuri/.test(ctx.calls[0])],[true,true,true]);
  const p1=JSON.stringify(P[0]);ctx.calls=[];
  ctx.answers=[{title:'Jucarie SUV metalica grena',description:'Model mic de colectie, cu finisaj metalizat si usi care se deschid.'}];
  await B.vintedGenerate(1);const Q=ctx.listingData.vinted.posts;
  eq('„↻ Regenerează postarea 2”: doar ea se schimbă; Postarea 1 identică',[JSON.stringify(Q[0])===p1,Q[1].title,ctx.calls.length],[true,'Jucarie SUV metalica grena',1]);
  eq('…cu Postarea 1 și varianta ei veche ca interzise, iar varianta veche ținută minte',[ctx.calls[0].includes('Cealaltă postare (celălalt cont): TITLU „Masinuta metalica'),ctx.calls[0].includes('Varianta veche 1: TITLU „SUV de jucarie din metal'),Q[1].prev[0].title],[true,true,'SUV de jucarie din metal, culoare grena']);
  eq('formatul vechi rămâne oglindit (Postarea 1 în l.vinted.title)',ctx.listingData.vinted.title,Q[0].title);
  ctx.calls=[];ctx.listingData={title:'Anunt',vinted:{title:'Masinuta veche',description:'Text vechi de pe Vinted.',angle:'poveste'}};
  ctx.answers=[{title:'Model SUV metal grena',description:'Cu usi care se deschid, 15,5 x 7 cm.'}];
  await B.vintedGenerate(1);
  eq('dosar vechi (un singur anunț): „Generează postarea 2” → anunțul vechi rămâne Postarea 1, iar a 2-a îl evită',[ctx.listingData.vinted.posts[0].title,ctx.listingData.vinted.posts[1].title,ctx.calls[0].includes('Cealaltă postare (celălalt cont): TITLU „Masinuta veche')],['Masinuta veche','Model SUV metal grena',true]);
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
})();

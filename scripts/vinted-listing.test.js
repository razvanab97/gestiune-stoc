#!/usr/bin/env node
/* Test Vinted (Update #834): vintedSanitize, galleryVintedFrames, galleryVintedPrompt, buildGalleryFramePrompt pe cadre Vinted — funcțiile
   REALE din index.html. Rulează: node scripts/vinted-listing.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const cst=n=>{const i=src.indexOf('const '+n+'=');let d=0,k=src.indexOf('[',i);for(;k<src.length;k++){if(src[k]==='[')d++;else if(src[k]===']'){d--;if(!d)break;}}return src.slice(i,k+1)+';';};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const lineV=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf('\n',i)+1);};
const arrV=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf('\n];\n',i)+4);};
const VST={};const A=new Function('__st',arrV('GALLERY_VINTED_SLOTS')+arrV('GALLERY_VINTED_SCENES')+lineV('GALLERY_VINTED_SCENES_EN')+lineV('GALLERY_VINTED_PARTIAL')+arrV('GALLERY_VINTED_HOMES')+lineV('GALLERY_VINTED_LIGHTS')+lineV('GALLERY_RECENT_KEY')+"const LISTING_DISCLAIMER='Notă: Descrierea și imaginile acestei listări au fost realizate cu AI.';const localStorage={getItem:k=>__st[k]||null,setItem:(k,v)=>{__st[k]=v}};"+'function galleryFor(){return{dna:{must_preserve:["galben","cupă neagră"]}}}'+['vintedNoDia','vintedSanitize','vintedWithNote','vintedFacts','galleryRecentGet','galleryRecentPush','galleryVintedSlotOf','galleryVintedMissing','galleryVintedFrames','galleryIsVinted','galleryVintedPrompt'].map(grab).join('\n')+';return{vintedSanitize,vintedWithNote,vintedFacts,galleryVintedFrames,galleryIsVinted,galleryVintedPrompt,galleryVintedMissing,galleryVintedSlotOf,GALLERY_VINTED_SCENES,GALLERY_VINTED_HOMES}')(VST);
eq('linkuri/telefon/email/rețele: propoziția întreagă dispare, restul rămâne',A.vintedSanitize('Vând un excavator nou. Vezi www.site.ro sau sună la 0722 123 456.\n• Material: plastic\nScrie-mi pe WhatsApp. Răspund repede.'),'Vand un excavator nou.\n• Material: plastic\nRaspund repede.');
eq('fără hashtag-uri și fără „aici pe Vinted”; textul rămâne',A.vintedSanitize('Îmi poți scrie, aici pe Vinted.\n#excavator #jucarii\nMerge foarte bine #nou'),'Imi poti scrie.\nMerge foarte bine');
const proj={links:[{platform:'furnizor',title:'Buldozer metalic, die-cast, galben, 21x8.5x6 cm',description:'Cupă funcțională',specs:{Material:'metal'},product_code:'8888'},{platform:'emag',title:'Excavator concurent',description:'lumini și sunete'},{platform:'furnizor',url:'x',status:'aștept screenshot'}]};
const fx=A.vintedFacts({title:'Anunț eMAG',bullets:['lumini']},proj);
eq('sursa = doar furnizorul (nu eMAG, nu anunțul generat, nu rânduri goale)',[fx.length,fx[0].titlu,JSON.stringify(fx).includes('concurent'),JSON.stringify(fx).includes('Anunț eMAG')],[1,'Buldozer metalic, die-cast, galben, 21x8.5x6 cm',false,false]);
eq('fără furnizor → listă goală (butonul cere linkul)',A.vintedFacts({},{links:[{platform:'emag',title:'x'}]}).length,0);
eq('Vinted: fără nota AI (#853), și scoasă din textele vechi',[A.vintedWithNote('Vând x.'),A.vintedWithNote('Vând x.\n\nNotă: Descrierea și imaginile acestei listări au fost realizate cu AI.')],['Vând x.','Vând x.']);
const fr=A.galleryVintedFrames(9,['r1'],{titles:['Vinted — pe pat','Vinted — pe masă / podea','Vinted — detaliu de aproape','Vinted — altă parte / ce primești'],home:'warm',light:'morning'});
eq('#863: 4 cadre Vinted la pozițiile 9-12, tip vinted, fără text',fr.map(f=>[f.position,f.type,f.overlay_bullets.length,f.reference_images.length]),[[9,'vinted',0,1],[10,'vinted',0,1],[11,'vinted',0,1],[12,'vinted',0,1]]);
{const pd=A.galleryVintedPrompt(1,fr[2]),pa=A.galleryVintedPrompt(1,fr[3]);
 eq('#863: detaliu de aproape — close-up, starea reală, poate fi tăiat (nu „whole product visible”), tot natural/telefon',[/close-up/.test(pd),/real condition/.test(pd),/whole product visible/.test(pd),pd.includes('SMARTPHONE'),pd.includes('No text')],[true,true,false,true,true]);
 eq('#863: altă parte / ce primești — spate/lateral, doar accesoriile care vin cu el, întreg în cadru',[/back or side/.test(pa),/only items that really come with it/.test(pa),/whole product visible/.test(pa),/Do not add accessories/.test(pa)],[true,true,true,true]);
 eq('#863: toate scenele Vinted au variantă în engleză (fără română în prompt)',fr.map(f=>/[ăâîșț]/.test(A.galleryVintedPrompt(1,f).split('The product must')[0])),[false,false,false,false]);}
const pr=A.galleryVintedPrompt(1,fr[0]);
eq('prompt: telefon, vertical 3:4, lumină de fereastră, fără studio/text, produs identic',['SMARTPHONE','3:4','window','NO studio','No text','IDENTICAL','galben, cupă neagră'].map(k=>pr.includes(k)),[true,true,true,true,true,true,true]);
console.log('\n— #867: Vinted — scene diferite la fiecare generare, tot după regula Vinted —');
{let sd=1;const rnd=()=>{sd=(sd*9301+49297)%233280;return sd/233280;};
 const sets=[1,2,3,4].map(()=>A.galleryVintedFrames(9,['r1'],{rnd}));
 eq('fiecare set: 4 roluri (copertă, la locul lui, starea reală, ce n-ai văzut), aceeași casă și lumină pe tot setul',sets.map(s=>[s.map(f=>A.galleryVintedSlotOf(f)).join(','),new Set(s.map(f=>f.vhome+'|'+f.vlight)).size]),[['cover,context,detail,more',1],['cover,context,detail,more',1],['cover,context,detail,more',1],['cover,context,detail,more',1]]);
 eq('4 generări la rând → seturi diferite (scenele folosite trec la coadă)',new Set(sets.map(s=>s.map(f=>f.title).join('|'))).size,4);
 eq('generări consecutive: copertele diferă',sets.slice(1).every((s,i)=>s[0].title!==sets[i][0].title),true);
 eq('catalog: 4–5 scene pe fiecare rol',['cover','context','detail','more'].map(k=>A.GALLERY_VINTED_SCENES.filter(x=>x.slot===k).length>=4),[true,true,true,true]);
 const all=A.GALLERY_VINTED_SCENES.map(x=>A.galleryVintedPrompt(1,{...x,type:'vinted',vhome:'scandi',vlight:'overcast'}));
 eq('toate scenele: telefon, fără oameni/animale/text, produsul identic, nimic adăugat; casa + lumina setului; fără română în partea de scenă',
  all.map(p=>['SMARTPHONE','no people','no pets','No text','IDENTICAL','Do not add accessories','Scandinavian','overcast'].every(k=>p.includes(k))&&!/[ăâîșț]/.test(p.split('The product must')[0])),A.GALLERY_VINTED_SCENES.map(()=>true));
 eq('coperta spune rolul ei (thumbnail în feed); detaliile pot tăia produsul',[/COVER photo/.test(all[0])&&/thumbnail/.test(all[0]),A.GALLERY_VINTED_SCENES.filter(x=>x.slot==='detail').every(x=>!/whole product visible/.test(A.galleryVintedPrompt(1,{...x,type:'vinted'})))],[true,true]);
 eq('plan vechi cu 2 cadre Vinted → lipsesc rolurile „starea reală” și „ce n-ai văzut”',A.galleryVintedMissing({plan:[{type:'vinted',title:'Vinted — pe pat'},{type:'vinted',title:'Vinted — pe masă / podea'}]}).map(x=>x.k),['detail','more']);
 const add=A.galleryVintedFrames(11,['r1'],{slots:['detail','more'],home:'grey',light:'afternoon'});
 eq('„+ Adaugă cadrele Vinted lipsă” → doar rolurile lipsă, în casa setului existent',add.map(f=>[f.position,A.galleryVintedSlotOf(f),f.vhome]),[[11,'detail','grey'],[12,'more','grey']]);}
eq('#871: mai multe locuri (noptieră, banchetă, hol, balcon, camera copiilor, masa din sufragerie) și 10 case',[['pe noptieră','pe bancheta de la fereastră','pe banca de la intrare','pe balcon, lângă plante','pe covorul din camera copiilor','pe masa din sufragerie'].every(x=>A.GALLERY_VINTED_SCENES.some(v=>v.title==='Vinted — '+x)),A.GALLERY_VINTED_HOMES.length,new Set(A.GALLERY_VINTED_SCENES.map(v=>v.title)).size===A.GALLERY_VINTED_SCENES.length],[true,10,true]);
eq('#871: „↻ Recreează doar cadrele Vinted” — șterge doar cadrele Vinted vechi (după id), păstrează eMAG, set nou cu altă casă',[/g\.plan=\[\.\.\.keep,\.\.\.fresh\.c\]/.test(grab('galleryRecreateVinted')),/product_generated_images\?id=in\./.test(grab('galleryRecreateVinted')),/c\[0\]\.vhome!==v0\.vhome/.test(grab('galleryRecreateVinted'))],[true,true,true]);
eq('↻ pe un cadru Vinted → altă scenă din același rol, aceeași casă',/GALLERY_VINTED_SCENES\.filter\(x=>x\.slot===slot&&!used\.has\(x\.title\)\)/.test(grab('regenerateFramePlan')),true);
eq('buildGalleryFramePrompt trimite cadrele Vinted pe promptul lor',/if\(galleryIsVinted\(f\)\)return galleryVintedPrompt\(projectId,f\)/.test(grab('buildGalleryFramePrompt')),true);
eq('cadrele Vinted nu primesc text pe poză',/galleryIsVinted\(f\)[^;]*\)return'none'/.test(grab('galleryTextLayoutKind').replace(/\s/g,'')),true);
eq('planul nou: cadrele eMAG + 2 Vinted (dacă setarea nu e „fără”)',/g\.settings\.vinted===false\?frames:\[\.\.\.frames,\.\.\.galleryVintedFrames/.test(grab('createGalleryPlan')),true);
console.log('\n— #865: Regenerează = variantă complet diferită, fără diacritice —');
{const ctx={listingData:null,listingProjectId:null,researchProjects:[],calls:[],answers:[],toasts:[]};
 const doc={getElementById:id=>id==='vinted-cond'?{value:'Nou, cu etichetă'}:{set innerHTML(v){},disabled:false,textContent:''}};
 const B=new Function('ctx','document','toast',"const LISTING_DISCLAIMER='x';"+(i=>{let d=0,k=src.indexOf('[',i);for(;k<src.length;k++){if(src[k]==='[')d++;else if(src[k]===']'){d--;if(!d)break;}}return src.slice(i,k+1)+';';})(src.indexOf('const VINTED_ANGLES='))+
  ['vintedNoDia','vintedSanitize','vintedWithNote','vintedWords','vintedSimilar','vintedPickAngle','vintedGenerate'].map(n=>(n==='vintedGenerate'?'async ':'')+grab(n)).join('\n').replace(/\blistingData\b/g,'ctx.listingData').replace(/\blistingProjectId\b/g,'ctx.listingProjectId').replace(/\bresearchProjects\b/g,'ctx.researchProjects')+
  ';function vintedFacts(){return[{titlu:"Masinuta SUV grena 15,5x7 cm"}]}function vintedSectionHtml(){return""}async function vintedPersist(){}async function callAI(m){ctx.calls.push(m[0].content);return JSON.stringify(ctx.answers.shift())}'+
  ';return{vintedGenerate,vintedNoDia,vintedSimilar,vintedPickAngle,VINTED_ANGLES}')(ctx,doc,(m)=>ctx.toasts.push(m));
 eq('fără diacritice: ă â î ș ț (și ş ţ cu sedilă) → a a i s t',B.vintedNoDia('Mașinuță în stare bună, ţesătură şi râu'),'Masinuta in stare buna, tesatura si rau');
 eq('unghiul nou e mereu altul decât cel de data trecută',[0,.3,.6,.99].map(r=>B.vintedPickAngle('poveste',r).k!=='poveste'),[true,true,true,true]);
 (async()=>{
  ctx.listingData={title:'Anunt',vinted:null};
  ctx.answers=[{title:'Mașinuță metalică SUV grena, 15,5x7 cm',description:'Vând mașinuță metalică tip SUV, nouă, cu etichetă. Îmi poți scrie dacă ai întrebări.'}];
  await B.vintedGenerate();const v1=ctx.listingData.vinted;
  eq('prima generare: fără diacritice în titlu și descriere; promptul cere fără diacritice',[/[ăâîșțşţ]/i.test(v1.title+v1.description),v1.title,/FĂRĂ diacritice/.test(ctx.calls[0]),/REGENERARE/.test(ctx.calls[0])],[false,'Masinuta metalica SUV grena, 15,5x7 cm',true,true].map((x,i)=>i===3?false:x));
  ctx.calls=[];ctx.answers=[{title:'Masinuta metalica SUV grena, 15,5x7 cm',description:'Vand masinuta metalica tip SUV, noua, cu eticheta. Imi poti scrie daca ai intrebari.'},{title:'SUV de jucarie din metal, culoare grena',description:'Cauti un cadou pentru un mic pasionat de masini? Aceasta jucarie din metal are usi care se deschid.'}];
  await B.vintedGenerate();const v2=ctx.listingData.vinted;
  eq('Regenerează: promptul conține varianta veche ca interzisă + alt unghi',[/REGENERARE/.test(ctx.calls[0]),ctx.calls[0].includes('Masinuta metalica SUV grena'),/alt început \(nu „Vand masinuta…”\)/.test(ctx.calls[0]),v2.angle!==v1.angle],[true,true,true,true]);
  eq('a ieșit identic → se cere automat încă o dată; se păstrează varianta nouă',[ctx.calls.length,/prea asemănătoare/.test(ctx.calls[1]),v2.title],[2,true,'SUV de jucarie din metal, culoare grena']);
  eq('variantele vechi sunt ținute minte (max 3)',[v2.prev.length,v2.prev[0].title],[1,'Masinuta metalica SUV grena, 15,5x7 cm']);
  ctx.calls=[];ctx.answers=[{title:'Masinuta din metal SUV, grena',description:'Model mic de SUV pentru joaca si colectie, cu finisaj metalizat.'}];
  await B.vintedGenerate();
  eq('a treia: ambele variante vechi în prompt, una singură cerere (diferită din prima)',[ctx.calls.length,ctx.calls[0].includes('SUV de jucarie din metal'),ctx.calls[0].includes('Masinuta metalica SUV grena'),ctx.listingData.vinted.prev.length],[1,true,true,2]);
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
 })();}

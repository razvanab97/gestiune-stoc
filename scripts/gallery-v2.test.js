#!/usr/bin/env node
/* Test Galerie v2 (Update #866): idei de cadre + atmosfere care se schimbă, etichete legate de părțile produsului, cote ca într-un desen
   tehnic, texte scurtate fără coadă atârnată. Funcțiile REALE din index.html. Rulează: node scripts/gallery-v2.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const cst=n=>{const i=src.indexOf('const '+n+'=');if(i<0)throw new Error('lipsește '+n);return src.slice(i,src.indexOf(';\n',i)+2);};
const arr=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf('\n];\n',i)+4);};
const obj=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf('};\n',i)+3);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const fns=['galleryTextLayoutRaw','galleryCategoryProfile','galleryBenefitPhrase','galleryBenefitPool','galleryBenefitFrames','galleryBenefitsFor','galleryIsVinted','emgSpecClean','galleryProjectListing','galleryTextFacts','galleryShort','galleryTextLayout','galleryHead','galleryCap','galleryBulletsFor','galleryTextLayoutKind','galleryHasAge','galleryTextPromptBlock',
  'galleryCastPool','galleryRecentGet','galleryRecentPush','galleryConcept','galleryMood','galleryPickConcepts','galleryFactPool','galleryResolveCallouts','galleryNums','galleryResolveCopy','galleryApplyPolish','galleryWhereEn','galleryChatgptPrompt','galleryFrameWantsScene','galleryStripNoPeople','galleryBrandMode','galleryCategoryBlock','galleryArtDirection','galleryLearnBlock','galleryLearnDirectives','galleryLearnScore'];
const consts=cst('EMG_SPEC_FILLER')+cst('GALLERY_TAIL_WORDS')+cst('GALLERY_CLICHES')+cst('GALLERY_BRAND_ACCENT')+cst('GALLERY_CATEGORY_PROFILES')+cst('GALLERY_CATEGORY_DEFAULT')+arr('GALLERY_CONCEPTS')+cst('GALLERY_HERO_ANGLES')+arr('GALLERY_MOODS')+arr('GALLERY_CAMS')+obj('GALLERY_FIXED_CAM')+(i=>src.slice(i,src.indexOf('\n};\n',i)+4))(src.indexOf('const GALLERY_CASTS='))+cst('GALLERY_WHITE_MOOD')+cst('GALLERY_RECENT_KEY')+arr('GALLERY_WHERE_EN')+obj('GALLERY_GOAL_EN')+cst('GALLERY_LEARN_KEY')+obj('GALLERY_LEARN_TAGS');
const mk=(plan,listing,model,store)=>new Function('__plan','__l','__m','__st',consts+`const researchProjects=[{id:1,listing:__l}];const listingProjectId=1,listingData=__l;const localStorage={getItem:k=>__st[k]||null,setItem:(k,v)=>{__st[k]=v}};
  function galleryFor(){return{plan:__plan,settings:{brand:'original'},dna:{product_type:'mașinuță',must_preserve:['caroserie roșie']}}}function emgSpecModel(){return __m}`+fns.map(grab).join('\n')+';return{galleryTextLayout,galleryPickConcepts,galleryFactPool,galleryResolveCallouts,galleryResolveCopy,galleryApplyPolish,galleryChatgptPrompt,galleryShort,galleryRecentGet,galleryRecentPush,galleryConcept}')(plan,listing,model,store);
const listing={title:'Mașinuță metalică SUV',specs:{'Tip produs':'Mașinuță metalică',Material:'Metal die-cast',Caracteristici:'Uși funcționale, roți mobile, interior detaliat',Dimensiuni:'Aproximativ 15,5 x 7 cm'},bullets:['Uși care se deschid pentru joacă realistă','Potrivită pentru copii pasionați de mașini de colecție și curse']};
const modelFull={emag:[['Lungime','32,5 cm','din fișa produsului din Inventar — Easybox (colet)'],['Lățime','16,5 cm',''],['Înălțime','13 cm',''],['Conținut pachet','1 mașinuță',''],['Material','Metal','']],desc:[]};
const model2={emag:[['Material','Metal','']],desc:[]};
let seq=0;const rnd=()=>{seq=(seq*9301+49297)%233280;return seq/233280;};
// ── alegerea ideilor
{const st={};const A=mk([],listing,modelFull,st);seq=7;const P=A.galleryPickConcepts(1,8,rnd);const ks=P.map(x=>x.k);
 const C=k=>A.galleryConcept(k);
 eq('plan 8: 1 = principală (alb pur), 2 = viața reală; „De ce să-l alegi?” + dimensiuni obligatorii; toate diferite',[ks[0],P[0].mood,ks[1],ks.includes('why'),ks.includes('dims'),new Set(ks).size],['hero','white','life',true,true,8]);
 eq('minim 2 cadre de beneficiu (moment / acțiune / înainte-după / cadou)',ks.filter(k=>['moment','action','split','gift'].includes(k)).length>=2,true);
 eq('alternat: informativ, emoțional (de la poziția 3)',ks.slice(2).map(k=>C(k).slot),['info','emo','info','emo','info','emo']);
 eq('fiecare cadru are altă atmosferă, din familia lui (studio / real)',[new Set(P.map(x=>x.mood)).size,P.every(x=>{const c=C(x.k);return c.set==='white'?x.mood==='white':(/^(lilac|graphite|pearl|chrome|sky|pop|holo|aurora|levitate|monolith|liquid|prism|cloud)$/.test(x.mood)===(c.set==='studio'))})],[8,true]);
 A.galleryRecentPush(P.flatMap(x=>[x.k,x.mood]));seq=7;const P2=A.galleryPickConcepts(1,8,rnd);
 eq('a doua generare (același noroc) → ideile/atmosferele folosite trec la coadă: plan diferit',JSON.stringify(P2)!==JSON.stringify(P),true);
 const opt=P2.map(x=>x.k).filter(k=>!['hero','life','why','dims'].includes(k));
 eq('după generare: ideile opționale noi sunt întâi cele nefolosite data trecută',opt.filter(k=>!ks.includes(k)).length>=1,true);
 seq=3;const P3=mk([],{...listing,specs:{...listing.specs,Dimensiuni:''}},model2,{}).galleryPickConcepts(1,8,rnd).map(x=>x.k);
 eq('fără cote cunoscute → „la scară reală” în loc de dimensiuni',[P3.includes('dims'),P3.includes('scale')],[false,true]);}
// ── texte scurtate + fapte + etichete
{const A=mk([],listing,model2,{});
 eq('scurtare fără coadă atârnată („… pasionați de” → „… pasionați”)',A.galleryShort('Potrivită pentru copii pasionați de mașini de colecție',5),'Potrivită pentru copii pasionați');
 const pool=A.galleryFactPool(1);
 eq('faptele (cu ID) vin doar din anunț: caracteristici, beneficii, material',pool.map(x=>x.id+':'+x.text),['F1:Uși funcționale','F2:Roți mobile','F3:Interior detaliat','F4:Uși care se deschid','F5:Material: metal die-cast','F6:Dimensiuni: 15,5 × 7 cm']);
 const used=new Set();
 eq('etichete: ID inexistent și parte goală ignorate; max respectat',A.galleryResolveCallouts([{f:'F2',part:'front-left wheel'},{f:'F9',part:'x'},{f:'F1',part:''},{f:'f3',part:'dashboard seen through the window.'}],pool,used,4),[{text:'Roți mobile',part:'front-left wheel'},{text:'Interior detaliat',part:'dashboard seen through the window'}]);
 eq('același fapt nu apare în două cadre',A.galleryResolveCallouts([{f:'F2',part:'rear wheel'}],pool,used,4),[]);}
// ── layout cu etichete + promptul ChatGPT
{const plan=[{position:1,type:'hero',concept:'hero',mood:'white'},{position:2,type:'lifestyle',concept:'life',mood:'golden'},
  {position:3,type:'features',concept:'anatomy',mood:'graphite',title:'Detalii care impresionează',camera_angle:'three-quarter front-left',callouts:[{text:'Roți mobile',part:'front-left wheel'},{text:'Uși funcționale',part:'open driver door'}],hook:'See every detail before you buy',
   scene_description:'Square 1:1 macro-style product photo using the exact reference toy. On a matte black surface, leave clean lower space for overlay.'},
  {position:4,type:'dimensions',concept:'dims',mood:'pearl',title:'Dimensiuni'}];
 const A=mk(plan,listing,modelFull,{});
 const L3=A.galleryTextLayout(1,plan[2]);
 eq('cadrul cu etichete: titlu + câte un reper pe parte',[L3.kind,L3.lines.map(x=>x.text),L3.parts],['callouts',['Detalii care impresionează','Roți mobile','Uși funcționale'],['front-left wheel','open driver door']]);
 const p3=A.galleryChatgptPrompt(1,plan[2]);
 eq('prompt: eticheta „Roți mobile” are linia care se termină exact pe roată',/"Roți mobile" — callout 1 — .*leader .*ends exactly on the front-left wheel/.test(p3),true);
 eq('prompt: camera aleasă ca părțile să se vadă; etichetele nu acoperă produsul',[/Choose the camera angle so these parts are clearly visible: front-left wheel, open driver door/.test(p3),/never cover the product/.test(p3)],[true,true]);
 eq('prompt: ideea (anatomie) + atmosfera (grafit) + hook',[/anatomy/.test(p3),/deep graphite set/.test(p3),/Why it works: See every detail before you buy/.test(p3)],[true,true,true]);
 eq('scena curățată: fără „Square 1:1 … using the exact reference toy” și fără „lasă loc pentru text”',[/Square 1:1 macro/.test(p3.split('SCENE')[1]),/overlay/.test(p3.split('SCENE')[1].split('COMPOSITION')[0])],[false,false]);
 const L4=A.galleryTextLayout(1,plan[3]),p4=A.galleryChatgptPrompt(1,plan[3]);
 eq('cote: lungime / înălțime / lățime cu valorile lor, pe COLET (dimensiuni Easybox)',[L4.lines.map(x=>x.text),L4.box],[['Dimensiuni','32,5 cm','13 cm','16,5 cm'],true]);
 eq('cote ca în desenul tehnic: 3/4 de sus, fiecare linie paralelă cu muchia ei, linii de capăt din colțuri, proporții reale',
  [/three-quarter view from about 25° above/.test(p4),/parallel to the exact edge it measures/.test(p4),/extension lines starting exactly at the object’s corners/.test(p4),/32,5 cm : 13 cm : 16,5 cm/.test(p4),/RETAIL BOX/.test(p4)],[true,true,true,true,true]);
 eq('lungimea pe muchia de jos din față, înălțimea pe colțul vertical, lățimea pe muchia care merge spre spate',[/bottom front edge/.test(p4),/front-right vertical corner/.test(p4),/recedes toward the back in perspective/.test(p4)],[true,true,true]);}
{const plan=[{position:1,type:'hero'},{position:2,type:'lifestyle'},{position:3,type:'dimensions',concept:'dims',title:'Mărime'}];
 const A=mk(plan,listing,model2,{}),L=A.galleryTextLayout(1,plan[2]);
 eq('doar 2 cifre („15,5 x 7 cm”) → cota pe lungime (cea mai mare) + eticheta cu ambele, fără să ghicească axa celei mici',L.lines.map(x=>x.text),['Dimensiuni','15,5 cm','15,5 × 7 cm']);}
// ── unghiuri și personaje (cerut: „schimbă unghiurile de la o poză la alta, schimbă personajele — copii, părinți, animale; pune animale drăguțe”)
{const A=mk([],listing,modelFull,{});for(const sd of [1,5,9,13]){seq=sd;const P=A.galleryPickConcepts(1,8,rnd);
  const free=P.filter(x=>!['hero','dims','box','flatlay','views','macro'].includes(x.k));
  const real=P.filter(x=>x.cast);
  eq(`seed ${sd}: unghiuri diferite pe fiecare poză; personaje diferite; cel puțin un animal drăguț`,[new Set(free.map(x=>x.cam)).size===free.length,new Set(real.map(x=>x.cast)).size===real.length,real.some(x=>/puppy|kitten|cat|dog/.test(x.cast))],[true,true,true]);}
 seq=2;const P=A.galleryPickConcepts(1,8,rnd);eq('dimensiunile își păstrează unghiul 3/4 de sus; principala — unghiul ei',[P.find(x=>x.k==='dims').cam,P[0].cam===P[0].angle],['three-quarter view from about 25° above (front-left)',true]);
 const plan=[{position:1,type:'hero'},{position:2,type:'lifestyle',concept:'life',mood:'golden',cam:'low camera angle looking slightly up at the product, heroic and dynamic',cast:'a child playing while a cute fluffy puppy watches curiously nearby',scene_description:'Living room floor'}];
 const p=mk(plan,listing,modelFull,{}).galleryChatgptPrompt(1,plan[1]);
 eq('prompt: camera aleasă + personajele + reguli (copii îmbrăcați, animale care nu acoperă produsul)',[/Camera: low camera angle/.test(p),/In this photo: a child playing while a cute fluffy puppy/.test(p),/children fully and normally clothed/.test(p),/never cover, chew or damage the product/.test(p)],[true,true,true,true]);}
// ── #868: textul de pe poză scris de plan (titlu, subtitlu, casete „[ TITLU ]”, cipuri), legat de fapte
{const A=mk([],listing,modelFull,{});const pool=A.galleryFactPool(1);const id=t=>(pool.find(x=>x.text.startsWith(t))||{}).id;
 eq('faptele includ și cifrele reale (lungime, înălțime, lățime) pentru cipuri',['Lungime: 32,5 cm','Înălțime: 13 cm','Lățime: 16,5 cm'].every(x=>pool.some(p=>p.text===x)),true);
 const used=new Set();
 const cp=A.galleryResolveCopy({headline:'Detalii ca la original',sub:'Model die-cast, uși care se deschid',callouts:[{title:'Acces total',lines:['4 uși funcționale','Habitaclu detaliat'],f:[id('Uși funcționale')],part:'driver door'},{title:'Roți',lines:['Roți mobile'],f:[id('Roți mobile')],part:'front-left wheel'},{title:'Inventat',lines:['Motor turbo'],f:['F99'],part:'hood'}],
   chips:[{label:'Lungime',value:'32,5 cm',f:id('Lungime')},{label:'Viteză',value:'40 km/h',f:id('Lungime')}]},pool,used,4);
 eq('cifra inventată („4 uși”) scoasă, rândul adevărat rămâne; caseta fără fapt valid cade; cipul cu cifră care nu e în fapt cade',[cp.callouts.map(c=>[c.title,c.lines]),cp.chips],[[['ACCES TOTAL',['Habitaclu detaliat']],['ROȚI',['Roți mobile']]],[{label:'LUNGIME',value:'32,5 cm'}]]);
 eq('același fapt nu mai apare în altă poză',A.galleryResolveCopy({headline:'X',callouts:[{title:'Uși',lines:['Se deschid'],f:[id('Uși funcționale')],part:'door'}]},pool,used,4).callouts.length,0);
 const plan=[{position:1,type:'hero',copy:cp},{position:2,type:'lifestyle',concept:'life',mood:'golden',cast:'a parent and a child playing together, laughing',copy:{headline:'Gata de aventură',sub:'Joacă împreună, în sufragerie',callouts:[{title:'Uși',lines:['Se deschid de-adevăratelea'],part:'driver door'}],chips:[]}},{position:3,type:'features',concept:'anatomy',mood:'graphite',copy:cp}];
 const B=mk(plan,listing,modelFull,{});
 eq('poza 1 rămâne fără text (eMAG), poza 2 primește text (avea doar dacă e scris de plan)',[B.galleryTextLayout(1,plan[0]).kind,B.galleryTextLayout(1,plan[1]).kind],['none','hud']);
 const L=B.galleryTextLayout(1,plan[2]);
 eq('layout HUD: titlu, subtitlu, „[ TITLU ]” + rânduri cu bifă, SPECIFICAȚII + cipuri',L.lines.map(x=>x.text),['Detalii ca la original','Model die-cast, uși care se deschid','[ ACCES TOTAL ]','✓ Habitaclu detaliat','[ ROȚI ]','✓ Roți mobile','SPECIFICAȚII','LUNGIME: 32,5 cm']);
 const p=B.galleryChatgptPrompt(1,plan[2]);
 eq('prompt HUD: caseta cu linie care se termină pe piesa ei; panouri de sticlă cu paranteze; cipuri jos; fără text peste produs / față / animal',[/"\[ ROȚI \]" — panel 2 — .*ends exactly on the front-left wheel/.test(p),/frosted-glass rectangles/.test(p),/spec chips as a neat row/.test(p),/never covering the product, a face or an animal/.test(p),/Choose the camera angle so these parts are clearly visible: driver door, front-left wheel/.test(p)],[true,true,true,true,true]);
 const p2=B.galleryChatgptPrompt(1,plan[1]);
 eq('poza cu oameni: textul logic pentru scenă + personajele',[/"Gata de aventură"/.test(p2),/In this photo: a parent and a child/.test(p2)],[true,true]);}
// ── #868: dinamism („poze mai dinamice, mai multe idei… asta e statică și basic”)
{const plan=[{position:1,type:'hero',concept:'hero'},{position:2,type:'lifestyle',concept:'life',mood:'golden',cast:'a cute puppy chasing the toy',story:'The truck jumps a ramp of books while a puppy chases it'},{position:3,type:'features',concept:'anatomy',mood:'graphite'},{position:4,type:'dimensions',concept:'dims',mood:'pearl'}];
 const A=mk(plan,listing,modelFull,{});const P=i=>A.galleryChatgptPrompt(1,plan[i]);
 eq('poza cu oameni/animale: acțiune surprinsă, nu produs care stă / persoană care doar îl ține; povestea din plan; 3 planuri',[/mid-action/.test(P(1)),/never a person just holding it/.test(P(1)),/Story: The truck jumps a ramp of books/.test(P(1)),/three depth layers/.test(P(1)),/static, boring/.test(P(1))],[true,true,true,true,true]);
 eq('cadrul de studio: produsul în starea cea mai expresivă, unghi îndrăzneț',[/most expressive state/.test(P(2)),/mid-action/.test(P(2))],[true,false]);
 eq('cadrele de precizie (principala, dimensiunile) rămân calme',[/ENERGY/.test(A.galleryChatgptPrompt(1,plan[0])),/ENERGY/.test(P(3))],[false,false]);}
eq('planul cere DINAMISM + câmpul „story”',[/3c\. DINAMISM — nicio poză statică/.test(grab('createGalleryPlan')),/"story":""/.test(grab('createGalleryPlan')),/DINAMISM/.test(grab('regenerateFramePlan'))],[true,true,true]);
// ── #869: text care vinde — întrebarea clientului + avantaj / dovadă
{const A=mk([],listing,modelFull,{});const pool=A.galleryFactPool(1);const id=x=>(pool.find(p=>p.text.startsWith(x))||{}).id;const used=new Set();
 const cp=A.galleryResolveCopy({q:'Rezistă la joacă?',headline:'Rezistă la joacă intensă?',sub:'Caroserie din metal, făcută să țină',callouts:[{title:'01 · Rezistă la joacă',lines:['Construcție metalică die-cast'],f:[id('Material')],part:'roof'},{title:'4 uși reale',lines:['Se deschid'],f:[id('Uși funcționale')],part:'door'},{title:'02 · Uși care se deschid',lines:['Uși funcționale'],f:[id('Uși funcționale')],part:'driver door'}]},pool,used,4);
 eq('întrebarea (cu „?”) e titlu; „01 ·” e permis; cifra inventată din titlu („4 uși”) face caseta să cadă',[cp.q,cp.headline,cp.callouts.map(c=>c.title)],['Rezistă la joacă?','Rezistă la joacă intensă?',['01 · REZISTĂ LA JOACĂ','02 · UȘI CARE SE DESCHID']]);
 eq('„3 motive să-l alegi” e permis (nu e cifră de produs); „5 ani garanție” nu',[A.galleryResolveCopy({headline:'3 motive să-l alegi'},pool,new Set(),4).headline,(A.galleryResolveCopy({headline:'5 ani garanție',callouts:[{title:'x',lines:['y'],f:[id('Roți')],part:'wheel'}]},pool,new Set(),4)||{}).headline],['3 motive să-l alegi','']);
 const plan=[{position:1,type:'hero'},{position:2,type:'lifestyle',concept:'life',copy:cp}];const B=mk(plan,listing,modelFull,{});
 eq('promptul spune la ce întrebare a clientului răspunde poza; obiectele din scenă au legătură cu produsul',[/Buyer question this photo answers: „Rezistă la joacă\?”/.test(B.galleryChatgptPrompt(1,plan[1])),/no random props/.test(B.galleryChatgptPrompt(1,plan[1]))],[true,true]);}
eq('planul: întâi întrebările clientului, câte una pe poză; avantaj + dovadă; obiecte cu legătură',[/Pune-te întâi în locul clientului/.test(grab('createGalleryPlan')),/title = AVANTAJUL/.test(grab('createGalleryPlan')),/NU busolă și hartă/.test(grab('createGalleryPlan')),/"q":""/.test(grab('regenerateFramePlan'))],[true,true,true,true]);
// ── #870: redactorul — texte firești, o poveste, fără cifre noi / clișee
{const A=mk([],listing,modelFull,{});const pool=A.galleryFactPool(1);
 const plan=[{position:2,copy:{headline:'Stil futurist în fiecare detaliu',sub:'Siluetă pickup, aer futurist',callouts:[{title:'MATERIAL',lines:['Metal + plastic','Uși funcționale']}]}},{position:3,copy:{headline:'Rezistă?',sub:'Da',callouts:[]}}];
 const n=A.galleryApplyPolish(plan,{frames:[{position:2,headline:'Ce primește copilul tău?',sub:'O mașinuță din metal, cu uși care chiar se deschid',callouts:[{title:'Ține la joacă',lines:['E din metal, nu din plastic subțire','Rezistă 1000 de căzături']},{title:'extra',lines:['x']}]},{position:3,headline:'Design modern și elegant',sub:'Da — caroseria e din metal'},{position:9,headline:'nu există'}]},pool);
 eq('titlul/subtitlul/casetele rescrise firesc; cifra nouă („1000”) respinsă → rândul vechi rămâne; caseta în plus ignorată; clișeul respins',
  [plan[0].copy.headline,plan[0].copy.sub,plan[0].copy.callouts[0].title,plan[0].copy.callouts[0].lines,plan[0].copy.callouts.length,plan[1].copy.headline,plan[1].copy.sub],
  ['Ce primește copilul tău?','O mașinuță din metal, cu uși care chiar se deschid','ȚINE LA JOACĂ',['E din metal, nu din plastic subțire','Uși funcționale'],1,'Rezistă?','Da — caroseria e din metal']);}
eq('planul: povestea în 3 propoziții + rolul fiecărei poze + tonul uman (fără clișee); redactorul rulează după plan',[/"poveste":""/.test(grab('createGalleryPlan')),/"beat":""/.test(grab('createGalleryPlan')),/CUM SCRII \(foarte important\)/.test(grab('createGalleryPlan')),/await galleryPolishCopy\(projectId,true\)/.test(grab('createGalleryPlan')),/galleryPolishCopy\(projectId,false,btn\)/.test(grab('galleryPunchyCopy'))],[true,true,true,true,true]);
{const A=mk([],listing,modelFull,{});const pool=A.galleryFactPool(1);
 eq('clișeul din plan nu ajunge pe poză (titlu / subtitlu goale → rămân casetele)',(c=>[c.headline,c.sub])(A.galleryResolveCopy({headline:'Stil futurist în fiecare detaliu',sub:'Perfect pentru orice ocazie',callouts:[{title:'Uși',lines:['Se deschid'],f:[pool[1].id],part:'door'}]},pool,new Set(),4)),['','']);}

// ── #880: galeria cu 2 postări Vinted — grupurile de copiere și frameMeta pe un plan mixt eMAG + Vinted
console.log('\n— #880: 2 postări Vinted în galerie —');
{const lv=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf('\n',i)+1);};
 const C=arr('GALLERY_VINTED_SLOTS')+arr('GALLERY_VINTED_SCENES')+arr('GALLERY_VINTED_HOMES')+lv('GALLERY_VINTED_LIGHTS')+lv('GALLERY_VINTED_ROLES')+lv('GALLERY_VINTED_SETS')+lv('GALLERY_VINTED_SIDE')+arr('GALLERY_VINTED_SPOTS')+lv('GALLERY_VINTED_TONE')+cst('GALLERY_RECENT_KEY');
 const g={settings:{},plan:[]};
 const V=new Function('__g',C+'const localStorage={getItem:()=>null,setItem:()=>{}};function galleryFor(){return __g}function updateGallerySetting(id,k,v){__g.settings[k]=v}'+
  ['galleryRecentGet','galleryRecentPush','galleryIsVinted','galleryVintedSlotOf','galleryVintedRoleOfSlot','galleryVintedRoleOf','galleryVintedSetOf','galleryVintedScene','galleryVintedCam','galleryVintedFrames','galleryInGroup','galleryGroupCopyKey','galleryMetaKey','galleryMetaSave','galleryMetaApply'].map(grab).join('\n')+
  ';return{galleryVintedFrames,galleryInGroup,galleryGroupCopyKey,galleryMetaSave,galleryMetaApply,galleryVintedSetOf}')(g);
 let q=3;const r2=()=>{q=(q*9301+49297)%233280;return q/233280;};
 const em=[1,2].map(p=>({position:p,type:'features',title:'Cadru '+p,concept:'why',mood:'lilac',scene_description:'scena '+p}));
 g.plan=[...em,...V.galleryVintedFrames(3,['r'],{rnd:r2})];
 eq('grupuri: eMAG (false), tot Vinted (true), Postarea 1 / Postarea 2 (număr)',[false,true,1,2].map(k=>g.plan.filter(f=>V.galleryInGroup(f,k)).length),[2,6,3,3]);
 eq('chei de „copiat” separate pe postare (refacerea unei postări nu le șterge pe ale celeilalte)',[V.galleryGroupCopyKey(false),V.galleryGroupCopyKey(true),V.galleryGroupCopyKey(1),V.galleryGroupCopyKey(2),V.galleryGroupCopyKey(2,1,3)],['g:e:all','g:v:all','g:v1:all','g:v2:all','g:v2:1-3']);
 V.galleryMetaSave(1);
 const g2={settings:JSON.parse(JSON.stringify(g.settings)),plan:g.plan.map(f=>({position:f.position,type:f.type,title:f.title}))};V.galleryMetaApply(g2);
 eq('după reîncărcare: eMAG își păstrează ideea/atmosfera/scena, Vinted postarea/locul/casa/lumina',g2.plan.map(f=>f.type==='vinted'?[f.vset,f.vspot,f.vhome,f.vlight]:[f.concept,f.mood,f.scene_description]),g.plan.map(f=>f.type==='vinted'?[f.vset,f.vspot,f.vhome,f.vlight]:[f.concept,f.mood,f.scene_description]));
 eq('Copiază toate pe o postare: butonul cheamă grupul cu numărul ei; antetul „Vinted – Postarea N” + „Recreează doar setul acesta”',[/galleryCopyAllBtn\(projectId,s,na,/.test(grab('galleryInnerHtml').replace(/\s+/g,' ')),/Vinted – Postarea \$\{s\}/.test(grab('galleryInnerHtml')),/galleryRecreateVinted\(\$\{projectId\},\$\{s\}\)/.test(grab('galleryInnerHtml'))],[true,true,true]);}
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);

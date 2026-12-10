#!/usr/bin/env node
/* Test prompturi pe categorii (Update #841): galleryCategoryProfile, galleryFrameWantsScene, galleryCategoryBlock, stilul textului și
   „Texte mai atractive” aplicate în galleryTextLayout — REALE din index.html. Rulează: node scripts/gallery-category.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const cst=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf(';\n',i)+2);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const mk=(l,plan,settings={})=>new Function('__l','__plan','__s',cst('GALLERY_BRAND_ACCENT')+cst('GALLERY_CATEGORY_PROFILES')+cst('GALLERY_CATEGORY_DEFAULT')+`const __g={plan:__plan,settings:__s,dna:{}};function galleryFor(){return __g}function galleryProjectListing(){return{pr:{title:''},l:__l}}
  function galleryTextLayoutRaw(p,f){return f.__L}`+['galleryIsVinted','galleryCategoryProfile','galleryFrameWantsScene','galleryCategoryBlock','galleryTextLayout','galleryTextPromptBlock'].map(grab).join('\n')+';return{galleryCategoryProfile,galleryCategoryBlock,galleryTextLayout,galleryTextPromptBlock}')(l,plan,settings);
const cat=t=>mk({title:t},[]).galleryCategoryProfile(1).k;
eq('categoria recunoscută din titlu',[cat('Buldozer metalic de jucărie'),cat('Litieră pentru pisici'),cat('Tigaie antiaderentă'),cat('Set 20 umerașe'),cat('Furtun grădină 10 m'),cat('Gantere 5 kg'),cat('Căști bluetooth'),cat('Obiect oarecare')],['toys','pets','kitchen','home','garden','sport','tech','general']);
const plan=[{position:1,type:'hero'},{position:2,type:'lifestyle'},{position:3,type:'profile'},{position:5,type:'benefits'},{position:8,type:'package'},{position:9,type:'vinted'}];
const T=mk({title:'Excavator de jucărie',category_emag:'Jucării'},plan);
const b=f=>T.galleryCategoryBlock(1,f);
eq('jucării: copil care se joacă pe lifestyle/beneficii; fără oameni pe principală, profil, pachet',[/child/.test(b(plan[1])),/child/.test(b(plan[3])),/PEOPLE: none/.test(b(plan[0])),/PEOPLE: none/.test(b(plan[2])),/PEOPLE: none/.test(b(plan[4]))],[true,true,true,true,true]);
eq('copilul: îmbrăcat normal, persoană generică, produsul rămâne erou',[/fully and normally clothed/.test(b(plan[1])),/non-identifiable/.test(b(plan[1])),/product stays the hero/i.test(b(plan[1]))],[true,true,true]);
eq('scene diferite pe cadre diferite',b(plan[1]).match(/Scene idea: (.*?) \(/)[1]!==b(plan[3]).match(/Scene idea: (.*?) \(/)[1],true);
eq('categorie non-copii: fără copii',/no children/i.test(mk({title:'Tigaie'},plan).galleryCategoryBlock(1,plan[1])),true);
const P2=[{position:4,type:'benefits',__L:{kind:'benefits',lines:[{text:'Jocuri de rol mai realiste',where:'titlu'},{text:'✓ Ideal pentru cadou',where:'x'},{text:'21 cm',where:'y'}]}}];
const C=mk({title:'Jucărie'},P2,{copy:{'Jocuri de rol mai realiste':'Aventuri de șantier reale','Ideal pentru cadou':'Cadoul care încântă'}});
const L=C.galleryTextLayout(1,P2[0]);
eq('„Texte mai atractive”: aplicate (păstrează bifa), originalul ținut; cifrele neatinse',[L.lines.map(x=>x.text),L.lines[0].orig],[['Aventuri de șantier reale','✓ Cadoul care încântă','21 cm'],'Jocuri de rol mai realiste']);
eq('stil text: minimalist, futurist, movul brandului la toate categoriile, fără portocaliu',[/MINIMALIST, PREMIUM, FUTURISTIC/.test(C.galleryTextPromptBlock(L)),C.galleryTextPromptBlock(L).includes('#7657F6'),C.galleryTextPromptBlock(L).includes('#A99BFF'),L.accent,/No orange/.test(C.galleryTextPromptBlock(L)),/swoosh/.test(C.galleryTextPromptBlock(L))],[true,true,true,'#7657F6',true,false]);
eq('regula veche „NEVER include a child” nu mai e în prompt; blocul de categorie e',[/NEVER include a child/.test(grab('buildGalleryFramePrompt')),/galleryCategoryBlock\(projectId,f\)/.test(grab('buildGalleryFramePrompt'))],[false,true]);
const ST=new Function(grab('galleryStripNoPeople')+';return galleryStripNoPeople')();
eq('plan vechi: „fără copii / no children” scos din scenă, restul rămâne',[ST('Produsul pe o suprafață cu nisip, într-un decor exterior luminos, fără copii sau persoane vizibile'),ST('Toy on sand, no children or people visible, warm light. NEVER include a child under any circumstance.')],['Produsul pe o suprafață cu nisip, într-un decor exterior luminos','Toy on sand, warm light.']);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

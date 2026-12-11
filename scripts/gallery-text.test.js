#!/usr/bin/env node
/* Test „text pe poză” în prompturile ChatGPT ale galeriei (Update #833): galleryTextLayout & co. REALE din index.html, cu dosarul și
   caracteristicile eMAG simulate. Rulează: node scripts/gallery-text.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const cst=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf(';\n',i)+2);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const fns=['galleryTextLayoutRaw','galleryCategoryProfile','galleryBenefitPhrase','galleryBenefitPool','galleryBenefitFrames','galleryBenefitsFor','galleryIsVinted','emgSpecClean','galleryProjectListing','galleryTextFacts','galleryShort','galleryTextLayout','galleryHead','galleryCap','galleryBulletsFor','galleryTextLayoutKind','galleryHasAge','galleryTextPromptBlock'];
const mk=(plan,listing,model)=>new Function('__plan','__l','__m',cst('EMG_SPEC_FILLER')+cst('GALLERY_TAIL_WORDS')+cst('GALLERY_BRAND_ACCENT')+cst('GALLERY_CATEGORY_PROFILES')+cst('GALLERY_CATEGORY_DEFAULT')+'const researchProjects=[{id:1,listing:__l}];const listingProjectId=1,listingData=__l;function galleryFor(){return{plan:__plan,settings:{}}}function emgSpecModel(){return __m}'+fns.map(grab).join('\n')+';return{galleryTextLayout,galleryTextPromptBlock}')(plan,listing,model);
const plan=[{position:1,type:'hero',title:'Excavator realist'},{position:2,type:'lifestyle',title:'Joacă acasă'},{position:3,type:'profile',title:'Design compact'},{position:4,type:'features',title:'Braț și cupă mobile',scene_description:'detaliu braț'},{position:5,type:'benefits',title:'Roți pentru deplasare',scene_description:'roți cauciuc'},{position:6,type:'interactive',title:'Lumini și sunete'},{position:7,type:'package',title:'Cadou'}];
const listing={specs:{'Tip produs':'Excavator de jucărie',Material:'Plastic',Caracteristici:'Braț și cupă mobile, lumini, sunete, roți din cauciuc, mecanism de deplasare'},bullets:['Excavator de jucărie cu design inspirat de utilaje','Roți din cauciuc pentru deplasare stabilă','Potrivit pentru copii cu vârsta de minimum 3 ani']};
const model={emag:[['Lungime','21 cm','din fișa produsului din Inventar'],['Lățime','8,5 cm',''],['Înălțime','6 cm',''],['Greutate','350 g',''],['Vârstă recomandată','3+ ani',''],['Conținut pachet','1 excavator; 1 telecomandă',''],['Material','Plastic',''],['Culoare','Galben','']],desc:[]};
const A=mk(plan,listing,model),L=i=>A.galleryTextLayout(1,plan[i]);
eq('cadrele 1-2: fără text',[L(0).kind,L(1).kind],['none','none']);
eq('profil (fără cadru de dimensiuni) → cote exacte + greutate',L(2).lines.map(x=>x.text),['Dimensiuni','21 cm','6 cm','8,5 cm','Greutate: 350 g']);
eq('cote: lungime sub produs, înălțime în dreapta',[/LUNGIME/.test(L(2).lines[1].where),/ÎNĂLȚIME.*dreapta/.test(L(2).lines[2].where)],[true,true]);
eq('pachet: titlu + elemente cu bife',L(6).lines.map(x=>x.text),['Conținutul pachetului','✓ 1 excavator','✓ 1 telecomandă']);
const all=[3,4,5].flatMap(i=>L(i).lines.map(x=>x.text));
eq('fără repetări între cadre și fără titlul cadrului ca bifă',all.filter(x=>x.startsWith('✓')).length,new Set(all.filter(x=>x.startsWith('✓'))).size);
eq('vârsta: o singură insignă, nu bifă',[all.filter(x=>x==='3+ ani').length,all.some(x=>/vârst|ani\b/.test(x)&&x.startsWith('✓'))],[1,false]);
eq('cadrul „benefits” arată BENEFICIUL (rezultatul), nu specificația',[L(4).lines[0].text,L(4).kind,!!L(4).benefit],['Deplasare stabilă',"benefits",true]);
eq('specificația „Roți din cauciuc” rămâne pe un cadru de caracteristici, nu dispare',all.includes('✓ Roți din cauciuc')||L(3).lines.concat(L(5).lines).some(x=>/Roți din cauciuc/.test(x.text)),true);
eq('fraza generică cu tipul produsului nu e beneficiu',all.some(x=>/Excavator de jucărie/.test(x)),false);
const blk=A.galleryTextPromptBlock(L(2));
eq('prompt: text exact, diacritice, fără alt text',[/EXACTLY these text elements/.test(blk),/diacritics/.test(blk),/Add NO other text/.test(blk),blk.includes('"21 cm"')],[true,true,true,true]);
eq('cadru Vinted → fără text',A.galleryTextLayout(1,{position:9,type:'vinted',title:'Vinted — pe pat'}).kind,'none');
eq('cadru fără text → interdicție explicită de text',/Do NOT add any text/.test(A.galleryTextPromptBlock(L(0))),true);
const BP=new Function(['galleryShort','galleryCap','galleryBenefitPhrase'].map(n=>grab(n)).join('\n')+';return galleryBenefitPhrase')();
eq('beneficiul = partea de după „pentru”; „Ideal pentru…” scurtat; vârsta și frazele fără rezultat → nimic',['Braț și cupă mobile pentru jocuri de rol mai realiste','Lumini și sunete pentru o experiență interactivă','Ideal pentru cadou și pentru colecțiile de vehicule','Potrivit pentru copii cu vârsta de minimum 3 ani','Realizat din plastic, la scara 1:16'].map(BP),['Jocuri de rol mai realiste','Experiență interactivă','Ideal pentru cadou','','']);
const plan2=[{position:1,type:'hero'},{position:2,type:'lifestyle'},{position:3,type:'features',title:'A'},{position:4,type:'features',title:'B'},{position:5,type:'scale',title:'C'},{position:6,type:'details',title:'D'}];
const C=mk(plan2,{specs:{Caracteristici:'braț, cupă, roți, lumini'},bullets:['Braț mobil pentru jocuri de rol','Lumini pentru o experiență interactivă','Ideal pentru cadou']},model);
eq('plan fără cadre de beneficii → ultimele 2 cadre cu text devin de beneficii (minim 2), restul rămân caracteristici',plan2.slice(2).map(f=>C.galleryTextLayout(1,f).benefit?'B':'S'),['S','S','B','B']);
const B=mk(plan,{specs:{}},{emag:[['Lungime','',''],['Conținut pachet','','']],desc:[]});
eq('fără date → nimic inventat (profil fără cote, pachet fără listă)',[B.galleryTextLayout(1,plan[2]).kind,B.galleryTextLayout(1,plan[6]).lines.map(x=>x.text)],['title',['Cadou']]);
const pr=src.slice(src.indexOf('async function copyGalleryFramePrompt('),src.indexOf('async function copyGalleryFramePrompt(')+400);
eq('„Copiază prompt” cere varianta pentru ChatGPT; generarea automată nu',[/buildGalleryFramePrompt\(projectId,f,\{chatgpt:true\}\)/.test(pr),/const promptText=buildGalleryFramePrompt\(projectId,f\);/.test(grab('generateOneGalleryImage'))],[true,true]);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

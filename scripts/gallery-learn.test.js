#!/usr/bin/env node
/* Test Update #888: direcția de artă 2027 + memoria de stil (evaluări → alegerea ideilor/decorurilor, reguli în prompt, „Prompt vN”).
   Funcțiile REALE din index.html. Rulează: node scripts/gallery-learn.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);if(src.slice(i-6,i)==='async ')i-=6;let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const cst=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf(';\n',i)+2);};
const obj=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf('};\n',i)+3);};
const arr=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf('\n];\n',i)+4);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const W=new Function('__mem',cst('GALLERY_BRAND_ACCENT')+cst('GALLERY_LEARN_KEY')+obj('GALLERY_LEARN_TAGS')+arr('GALLERY_MOODS')+arr('GALLERY_CAMS')+
  `GALLERY_LEARN=__mem;function galleryMetaKey(f){return f.type+'|'+f.title}`+['galleryArtDirection','galleryLearnScore','galleryLearnDirectives','galleryLearnBlock','galleryLearnVersion','galleryLearnId','galleryLearnRating','galleryCamKey'].map(grab).join('\n')+
  ';return{galleryArtDirection,galleryLearnScore,galleryLearnDirectives,galleryLearnBlock,galleryLearnVersion,GALLERY_MOODS,set(m){GALLERY_LEARN=m}}');
{const A=W(null);
 eq('fără evaluări: niciun bloc de lecții, scor 0, Prompt v1',[A.galleryLearnBlock({mood:'lilac'}),A.galleryLearnScore('lilac'),A.galleryLearnVersion()],['',0,1]);
 eq('direcția de artă 2027: campanie pe decor de studio, hero pe principală, lifestyle pe viața reală, curată pe cote',
  [/2027 flagship campaign key visual/.test(A.galleryArtDirection({position:4},{set:'studio'},false)),/2027 hero shot/.test(A.galleryArtDirection({position:1},null,true)),
   /2027 lifestyle campaign/.test(A.galleryArtDirection({position:2},{set:'real'},false)),/2027, precise/.test(A.galleryArtDirection({position:5},{set:'studio'},true))],[true,true,true,true]);
 eq('6 decoruri noi, spectaculoase, în familia studio',['aurora','levitate','monolith','liquid','prism','cloud'].map(k=>(A.GALLERY_MOODS.find(m=>m.k===k)||{}).set),Array(6).fill('studio'));}
{const R=[{id:'1|a',s:2,concept:'moment',mood:'aurora',cam:'low',tags:['wow_light','wow_bg']},{id:'1|b',s:2,concept:'cinema',mood:'aurora',cam:'low',tags:['wow_bg']},
   {id:'1|c',s:-1,concept:'flatlay',mood:'pearl',cam:'eye',tags:['static','flat_light']},{id:'2|d',s:-1,concept:'flatlay',mood:'pearl',cam:'eye',tags:['static']},{id:'2|e',s:1,concept:'why',mood:'sky',tags:[]}];
 const A=W({ratings:R,lessons:{dos:['Use a glowing violet rim light.'],donts:['Never use beige rooms.'],n:5,ver:2}});
 eq('scoruri: Wow +2, Meh −1 (idee / decor / unghi)',[A.galleryLearnScore('aurora'),A.galleryLearnScore('flatlay'),A.galleryLearnScore('pearl'),A.galleryLearnScore('low'),A.galleryLearnScore('why')],[4,-2,-2,4,1]);
 const D=A.galleryLearnDirectives();
 eq('reguli: lecțiile AI primele, apoi motivele cele mai dese (prea statică ×2 înaintea luminii plate)',[D.dos[0],D.donts[0],/Never static/.test(D.donts[1]),/Cinematic lighting/.test(D.donts[2]),/best-rated photos had: a designed, futuristic set/.test(D.dos[1])],['Use a glowing violet rim light.','Never use beige rooms.',true,true,true]);
 const b=A.galleryLearnBlock({mood:'aurora',concept:'moment'});
 eq('blocul din prompt: titlu cu numărul de evaluări + regulile + „decor Wow → mai departe”',[/LEARNED FROM OUR PAST SHOOTS \(feedback on 5 rated photos/.test(b),/rated WOW in earlier shoots — push it even further/.test(b),b.includes('Never use beige rooms.')],[true,true,true]);
 eq('Prompt v3 după a doua distilare',A.galleryLearnVersion(),3);}
// alegerea: decorurile / ideile cu Meh repetat ajung la coadă; cele cu Wow primele
{const pc=grab('galleryPickConcepts');
 eq('galleryPickConcepts folosește scorul: Wow primele, Meh (≤ −2) după cele recente',[/ls\(k\)>=2/.test(pc),/\.\.\.shuf\(a\.filter\(bad\)\)\]/.test(pc)],[true,true]);
 eq('promptul ChatGPT conține direcția de artă și lecțiile, înainte de AVOID',(s=>s.indexOf('galleryArtDirection(')>0&&s.indexOf('galleryLearnBlock(')>s.indexOf('galleryArtDirection(')&&s.indexOf('\\nAVOID')>s.indexOf('galleryLearnBlock('))(grab('galleryChatgptPrompt')),true);
 eq('evaluarea: aceeași notă din nou o anulează; la 5 evaluări noi AI-ul distilează regulile',[/R\[k\]\.s===v\)\{R\.splice\(k,1\)/.test(grab('galleryRate')),/>=5\)galleryLearnDistill\(projectId,false\)/.test(grab('galleryRate'))],[true,true]);
 eq('memoria se salvează în setari_app (prin /api/settings), comună tuturor dosarelor',/key:GALLERY_LEARN_KEY/.test(grab('galleryLearnSave'))&&cst('GALLERY_LEARN_KEY').includes("'gallery_learning'"),true);}
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);

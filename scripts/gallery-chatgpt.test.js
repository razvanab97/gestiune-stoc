#!/usr/bin/env node
/* Test #862 „prompturile ChatGPT refăcute + copiere câte 4”: galleryWhereEn (toate pozițiile scrise de galleryTextLayoutRaw au traducere),
   galleryGroupPromptsText (bucăți 1–4 / 5–8). Structura promptului pe un dosar real: python3 (scratch) / manual. Rulează: node scripts/gallery-chatgpt.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const W=src.slice(src.indexOf('const GALLERY_WHERE_EN='),src.indexOf('];\n',src.indexOf('const GALLERY_WHERE_EN='))+3);
const A=new Function(W+grab('galleryWhereEn')+';return{galleryWhereEn}')();
// toate textele „where:” din galleryTextLayoutRaw (inclusiv cele cu ${…}, evaluate pe variantele stânga/dreapta)
const raw=grab('galleryTextLayoutRaw');
const wheres=[...raw.matchAll(/where:(['`])([\s\S]*?)\1/g)].map(m=>m[2]);
const expand=w=>w.includes('${')?[w.replace(/\$\{[^}]*i\+2[^}]*\}/,'2').replace(/\$\{[^}]*i\+1[^}]*\}/,'1').replace(/\$\{i===0[^}]*\}/,'informația').replace(/\$\{i%2\?'în dreapta':'în stânga'\}/,'în dreapta').replace(/\$\{i%2\?'dreaptă':'stângă'\}/,'dreaptă'),
  w.replace(/\$\{[^}]*i\+2[^}]*\}/,'3').replace(/\$\{[^}]*i\+1[^}]*\}/,'2').replace(/\$\{i===0[^}]*\}/,'informația').replace(/\$\{i%2\?'în dreapta':'în stânga'\}/,'în stânga').replace(/\$\{i%2\?'dreaptă':'stângă'\}/,'stângă')]:[w];
const all=wheres.flatMap(expand);
const ro=/[ăâîșțĂÂÎȘȚ]|\b(sus|jos|stânga|dreapta|titlu|centrat|mare|mic|cotă|linie|insignă)\b/i;
const untranslated=all.filter(w=>ro.test(A.galleryWhereEn(w)));
eq(`toate cele ${all.length} poziții ale textelor de pe poză au traducere în engleză`,untranslated,[]);
eq('exemplu: beneficiul 2 în dreapta',A.galleryWhereEn('beneficiul 2 — în dreapta, într-o etichetă rotunjită discretă, lângă scena care îl arată'),'benefit 2 — right side, in a small capsule label next to the part of the scene that shows it');
// bucăți de câte 4
const plan=[...Array(8)].map((_,i)=>({type:'features',position:i+1,enabled:i!==9})).concat([{type:'vinted'},{type:'vinted'}]);
const B=new Function('plan',`function galleryFor(){return{plan}}function galleryIsVinted(f){return f.type==='vinted'}function buildGalleryFramePrompt(p,f){return'P'+f.position}${grab('galleryVintedSetOf')}${grab('galleryInGroup')}${grab('galleryGroupPromptsText')}${grab('galleryCopiedAt')}${grab('galleryCopiedAttr')}${grab('galleryGroupCopyKey')}${grab('galleryCopyChunksHtml')};return{galleryGroupPromptsText,galleryCopyChunksHtml}`)(plan);
eq('„5–8” → 4 prompturi numerotate 5..8',B.galleryGroupPromptsText(1,false,5,8).text.split('────────────────────').map(x=>x.trim().slice(0,5)),['5. P5','6. P6','7. P7','8. P8']);
eq('fără limite → toate 8',B.galleryGroupPromptsText(1,false).n,8);
eq('butoane: 1–4, 5–8 (8 cadre); niciunul la ≤4',[(B.galleryCopyChunksHtml(1,false,8).match(/📋 [^<]+/g)||[]),B.galleryCopyChunksHtml(1,true,2)],[['📋 1–4','📋 5–8'],'']);
eq('6 cadre → 1–4, 5–6',(B.galleryCopyChunksHtml(1,false,6).match(/📋 [^<]+/g)||[]),['📋 1–4','📋 5–6']);
eq('promptul ChatGPT are toate secțiunile, în ordine',(s=>['GOAL','THE PRODUCT','SCENE','PEOPLE','TEXT ON THE IMAGE','STYLE','AVOID'].map(k=>s.indexOf('\\n'+k)).every((v,i,a)=>v>0&&(!i||v>a[i-1])))(grab('galleryChatgptPrompt')),true);
{const B2=new Function('plan',`function galleryFor(){return{plan,settings:{copied:{'g:e:5-8':'2026-12-13T10:00:00Z'}}}}${grab('galleryCopiedAt')}${grab('galleryCopiedAttr')}${grab('galleryGroupCopyKey')}${grab('galleryCopyChunksHtml')};return{galleryCopyChunksHtml}`)(plan);
 eq('#875: „5–8” copiat rămâne marcat (✓, verde), „1–4” nu',(B2.galleryCopyChunksHtml(1,false,8).match(/class="[^"]*"[^>]*>[^<]+/g)||[]).map(x=>[/gpc-copied/.test(x),x.split('>').pop()]),[[false,'📋 1–4'],[true,'✓ 5–8']]);}
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);

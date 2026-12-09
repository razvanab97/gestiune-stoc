#!/usr/bin/env node
/* Test rebranding AB HOMES® în galeria AI (Update #835): galleryBrandMode, galleryBrandPromptBlock și buildGalleryFramePrompt REALE
   din index.html. Rulează: node scripts/gallery-brand.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const mk=brand=>new Function('__s',`const __g={settings:{style:'Natural comercial',brand:__s},dna:{must_preserve:['caroserie galbenă','cupă neagră','logo XLC pe cutie','inscripția DIE CAST'],branding:['XLC'],product_type:'încărcător frontal'},plan:[]};
  function galleryFor(){return __g}function galleryVintedPrompt(){return'VINTED'}function galleryTextLayout(){return{kind:'none',lines:[]}}function galleryTextPromptBlock(){return''}function galleryCategoryBlock(){return''}
  ${['galleryIsVinted','galleryFrameWantsScene','galleryStripNoPeople','galleryBrandMode','galleryBrandPromptBlock','buildGalleryFramePrompt'].map(grab).join('\n')};return{galleryBrandPromptBlock,buildGalleryFramePrompt,galleryBrandMode,g:__g}`)(brand);
const f={position:4,type:'features',scene_description:'pe masă',generation_prompt:''};
const R=mk(undefined),pr=R.buildGalleryFramePrompt(1,f,{chatgpt:true});
eq('implicit: AB HOMES® (cu ®)',[R.galleryBrandMode(R.g),pr.includes('"AB HOMES®"'),/® as a small superscript/.test(pr)],['reg',true,true]);
eq('ca în exemplu: logo din colț → AB peste HOMES cu acoperiș; titlul mare (DIE CAST) → AB HOMES®; restul identic',[/"AB" above "HOMES"/.test(pr),/house-roof/.test(pr),/DIE CAST/.test(pr),/"3\+"/.test(pr),/"580"/.test(pr)],[true,true,true,true,true]);
eq('elementele de brand vechi nu mai sunt „de păstrat”; restul da',[/logo XLC/.test(pr),/inscripția DIE CAST/.test(pr),/caroserie galbenă/.test(pr),/XLC/.test(pr.split('BRANDING')[0])],[false,false,true,false]);
const P=mk('plain').buildGalleryFramePrompt(1,f,{chatgpt:true});
eq('„fără ®”',[P.includes('"AB HOMES"'),P.includes('®')],[true,false]);
const O=mk('original').buildGalleryFramePrompt(1,f,{chatgpt:true});
eq('„păstrează originalul”: fără bloc BRANDING, brandul vechi rămâne de păstrat',[/BRANDING/.test(O),/logo XLC/.test(O)],[false,true]);
eq('cadrele Vinted nu se rebranduiesc',R.buildGalleryFramePrompt(1,{position:9,type:'vinted'},{chatgpt:true}),'VINTED');
eq('și generarea automată primește rebrandingul',R.buildGalleryFramePrompt(1,f).includes('AB HOMES®'),true);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

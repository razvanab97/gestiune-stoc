#!/usr/bin/env node
/* Test rebranding AB HOMES® în galeria AI (Update #835): galleryBrandMode, galleryBrandPromptBlock și buildGalleryFramePrompt REALE
   din index.html. Rulează: node scripts/gallery-brand.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const mk=brand=>new Function('__s',`const __g={settings:{style:'Natural comercial',brand:__s},dna:{must_preserve:['caroserie galbenă','cupă neagră','logo XLC pe cutie','inscripția DIE CAST'],branding:['XLC'],product_type:'încărcător frontal'},plan:[]};
  function galleryFor(){return __g}function galleryVintedPrompt(){return'VINTED'}function galleryTextLayout(){return{kind:'none',lines:[]}}function galleryTextPromptBlock(){return''}function galleryCategoryBlock(){return''}function galleryCategoryProfile(){return{name:'Jucării',scenes:['x'],people:'child',mood:'joy'}}const GALLERY_BRAND_ACCENT='#7657F6',GALLERY_BRAND_ACCENT2='#A99BFF';function galleryConcept(){return null}function galleryMood(){return null}const GALLERY_WHITE_MOOD={en:'pure white'};
  ${['galleryIsVinted','galleryFrameWantsScene','galleryStripNoPeople','galleryBrandMode','galleryBrandPromptBlock','galleryWhereEn','galleryChatgptPrompt','buildGalleryFramePrompt','galleryArtDirection','galleryLearnBlock','galleryLearnDirectives','galleryLearnScore'].map(grab).join('\n')+';let GALLERY_LEARN=null;'+['GALLERY_WHERE_EN','GALLERY_GOAL_EN'].map(n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf('};\n',i)>0&&n==='GALLERY_GOAL_EN'?src.indexOf('};\n',i)+3:src.indexOf('];\n',i)+3);}).join('\n')};return{galleryBrandPromptBlock,buildGalleryFramePrompt,galleryBrandMode,g:__g}`)(brand);
const f={position:4,type:'features',scene_description:'pe masă',generation_prompt:''};
const R=mk(undefined),pr=R.buildGalleryFramePrompt(1,f,{chatgpt:true});
eq('implicit: AB HOMES® (cu ®)',[R.galleryBrandMode(R.g),pr.includes('"AB HOMES®"'),/small ® after HOMES/.test(pr)],['reg',true,true]);
eq('#862: brand ca etichetă proprie (private label), logo AB peste HOMES cu acoperiș; numele mare de pe cutie → AB HOMES®; restul cutiei identic',[/private label/.test(pr),/"AB" stacked above "HOMES"/.test(pr),/house-roof/.test(pr),/large brand or series name, show "AB HOMES®"/.test(pr),/age mark, numbers, safety icons/.test(pr)],[true,true,true,true,true]);
eq('#862: fără formularea „înlocuiește logoul producătorului” (ChatGPT o refuză uneori)',/manufacturer logo|replace it with|company name or logo/i.test(pr),false);
eq('elementele de brand vechi nu mai sunt „de păstrat”; restul da',[/logo XLC/.test(pr),/inscripția DIE CAST/.test(pr),/caroserie galbenă/.test(pr),/XLC/.test(pr.split('BRAND —')[0])],[false,false,true,false]);
const P=mk('plain').buildGalleryFramePrompt(1,f,{chatgpt:true});
eq('„fără ®”',[P.includes('"AB HOMES"'),P.includes('®')],[true,false]);
const O=mk('original').buildGalleryFramePrompt(1,f,{chatgpt:true});
eq('„păstrează originalul”: fără bloc BRAND și fără AB HOMES nicăieri, brandul vechi rămâne de păstrat',[/BRAND —/.test(O),/AB HOMES/.test(O),/logo XLC/.test(O)],[false,false,true]);
eq('cadrele Vinted nu se rebranduiesc',R.buildGalleryFramePrompt(1,{position:9,type:'vinted'},{chatgpt:true}),'VINTED');
eq('și generarea automată primește rebrandingul',R.buildGalleryFramePrompt(1,f).includes('AB HOMES®'),true);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

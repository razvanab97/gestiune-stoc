#!/usr/bin/env node
/* Test Vinted (Update #834): vintedSanitize, galleryVintedFrames, galleryVintedPrompt, buildGalleryFramePrompt pe cadre Vinted — funcțiile
   REALE din index.html. Rulează: node scripts/vinted-listing.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const cst=n=>{const i=src.indexOf('const '+n+'=');let d=0,k=src.indexOf('[',i);for(;k<src.length;k++){if(src[k]==='[')d++;else if(src[k]===']'){d--;if(!d)break;}}return src.slice(i,k+1)+';';};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const A=new Function(cst('GALLERY_VINTED_SCENES')+'function galleryFor(){return{dna:{must_preserve:["galben","cupă neagră"]}}}'+['vintedSanitize','galleryVintedFrames','galleryIsVinted','galleryVintedPrompt'].map(grab).join('\n')+';return{vintedSanitize,galleryVintedFrames,galleryIsVinted,galleryVintedPrompt}')();
eq('linkuri/telefon/email/rețele: propoziția întreagă dispare, restul rămâne',A.vintedSanitize('Vând un excavator nou. Vezi www.site.ro sau sună la 0722 123 456.\n• Material: plastic\nScrie-mi pe WhatsApp. Răspund repede.'),'Vând un excavator nou.\n• Material: plastic\nRăspund repede.');
const fr=A.galleryVintedFrames(9,['r1']);
eq('2 cadre Vinted la pozițiile 9-10, tip vinted, fără text',fr.map(f=>[f.position,f.type,f.overlay_bullets.length,f.reference_images.length]),[[9,'vinted',0,1],[10,'vinted',0,1]]);
const pr=A.galleryVintedPrompt(1,fr[0]);
eq('prompt: telefon, vertical 3:4, lumină de fereastră, fără studio/text, produs identic',['SMARTPHONE','3:4','window','NO studio','No text','IDENTICAL','galben, cupă neagră'].map(k=>pr.includes(k)),[true,true,true,true,true,true,true]);
eq('buildGalleryFramePrompt trimite cadrele Vinted pe promptul lor',/if\(galleryIsVinted\(f\)\)return galleryVintedPrompt\(projectId,f\)/.test(grab('buildGalleryFramePrompt')),true);
eq('cadrele Vinted nu primesc text pe poză',/galleryIsVinted\(f\)\)return'none'/.test(grab('galleryTextLayoutKind').replace(/\s/g,'')),true);
eq('planul nou: cadrele eMAG + 2 Vinted (dacă setarea nu e „fără”)',/g\.settings\.vinted===false\?frames:\[\.\.\.frames,\.\.\.galleryVintedFrames/.test(grab('createGalleryPlan')),true);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

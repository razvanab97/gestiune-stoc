#!/usr/bin/env node
/* Test Vinted (Update #834): vintedSanitize, galleryVintedFrames, galleryVintedPrompt, buildGalleryFramePrompt pe cadre Vinted — funcțiile
   REALE din index.html. Rulează: node scripts/vinted-listing.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const cst=n=>{const i=src.indexOf('const '+n+'=');let d=0,k=src.indexOf('[',i);for(;k<src.length;k++){if(src[k]==='[')d++;else if(src[k]===']'){d--;if(!d)break;}}return src.slice(i,k+1)+';';};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const A=new Function(cst('GALLERY_VINTED_SCENES')+(i=>src.slice(i,src.indexOf('};\n',i)+3))(src.indexOf('const GALLERY_VINTED_SCENES_EN='))+(i=>src.slice(i,src.indexOf(';',i)+1))(src.indexOf('const GALLERY_VINTED_PARTIAL='))+"const LISTING_DISCLAIMER='Notă: Descrierea și imaginile acestei listări au fost realizate cu AI.';"+'function galleryFor(){return{dna:{must_preserve:["galben","cupă neagră"]}}}'+['vintedSanitize','vintedWithNote','vintedFacts','galleryVintedFrames','galleryIsVinted','galleryVintedPrompt'].map(grab).join('\n')+';return{vintedSanitize,vintedWithNote,vintedFacts,galleryVintedFrames,galleryIsVinted,galleryVintedPrompt}')();
eq('linkuri/telefon/email/rețele: propoziția întreagă dispare, restul rămâne',A.vintedSanitize('Vând un excavator nou. Vezi www.site.ro sau sună la 0722 123 456.\n• Material: plastic\nScrie-mi pe WhatsApp. Răspund repede.'),'Vând un excavator nou.\n• Material: plastic\nRăspund repede.');
eq('fără hashtag-uri și fără „aici pe Vinted”; textul rămâne',A.vintedSanitize('Îmi poți scrie, aici pe Vinted.\n#excavator #jucarii\nMerge foarte bine #nou'),'Îmi poți scrie.\nMerge foarte bine');
const proj={links:[{platform:'furnizor',title:'Buldozer metalic, die-cast, galben, 21x8.5x6 cm',description:'Cupă funcțională',specs:{Material:'metal'},product_code:'8888'},{platform:'emag',title:'Excavator concurent',description:'lumini și sunete'},{platform:'furnizor',url:'x',status:'aștept screenshot'}]};
const fx=A.vintedFacts({title:'Anunț eMAG',bullets:['lumini']},proj);
eq('sursa = doar furnizorul (nu eMAG, nu anunțul generat, nu rânduri goale)',[fx.length,fx[0].titlu,JSON.stringify(fx).includes('concurent'),JSON.stringify(fx).includes('Anunț eMAG')],[1,'Buldozer metalic, die-cast, galben, 21x8.5x6 cm',false,false]);
eq('fără furnizor → listă goală (butonul cere linkul)',A.vintedFacts({},{links:[{platform:'emag',title:'x'}]}).length,0);
eq('Vinted: fără nota AI (#853), și scoasă din textele vechi',[A.vintedWithNote('Vând x.'),A.vintedWithNote('Vând x.\n\nNotă: Descrierea și imaginile acestei listări au fost realizate cu AI.')],['Vând x.','Vând x.']);
const fr=A.galleryVintedFrames(9,['r1']);
eq('#863: 4 cadre Vinted la pozițiile 9-12, tip vinted, fără text',fr.map(f=>[f.position,f.type,f.overlay_bullets.length,f.reference_images.length]),[[9,'vinted',0,1],[10,'vinted',0,1],[11,'vinted',0,1],[12,'vinted',0,1]]);
{const pd=A.galleryVintedPrompt(1,fr[2]),pa=A.galleryVintedPrompt(1,fr[3]);
 eq('#863: detaliu de aproape — close-up, starea reală, poate fi tăiat (nu „whole product visible”), tot natural/telefon',[/close-up/.test(pd),/real condition/.test(pd),/whole product visible/.test(pd),pd.includes('SMARTPHONE'),pd.includes('No text')],[true,true,false,true,true]);
 eq('#863: altă parte / ce primești — spate/lateral, doar accesoriile care vin cu el, întreg în cadru',[/back or side/.test(pa),/only items that really come with it/.test(pa),/whole product visible/.test(pa),/Do not add accessories/.test(pa)],[true,true,true,true]);
 eq('#863: toate scenele Vinted au variantă în engleză (fără română în prompt)',fr.map(f=>/[ăâîșț]/.test(A.galleryVintedPrompt(1,f).split('The product must')[0])),[false,false,false,false]);}
const pr=A.galleryVintedPrompt(1,fr[0]);
eq('prompt: telefon, vertical 3:4, lumină de fereastră, fără studio/text, produs identic',['SMARTPHONE','3:4','window','NO studio','No text','IDENTICAL','galben, cupă neagră'].map(k=>pr.includes(k)),[true,true,true,true,true,true,true]);
eq('buildGalleryFramePrompt trimite cadrele Vinted pe promptul lor',/if\(galleryIsVinted\(f\)\)return galleryVintedPrompt\(projectId,f\)/.test(grab('buildGalleryFramePrompt')),true);
eq('cadrele Vinted nu primesc text pe poză',/galleryIsVinted\(f\)\)return'none'/.test(grab('galleryTextLayoutKind').replace(/\s/g,'')),true);
eq('planul nou: cadrele eMAG + 2 Vinted (dacă setarea nu e „fără”)',/g\.settings\.vinted===false\?frames:\[\.\.\.frames,\.\.\.galleryVintedFrames/.test(grab('createGalleryPlan')),true);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

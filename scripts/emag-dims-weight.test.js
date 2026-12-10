#!/usr/bin/env node
/* Test dimensiuni + greutate pentru „Gata de eMAG” (Update #831): parseDimsMM, emgWeightG, emgDimsWeightSources REALE din index.html.
   Rulează: node scripts/emag-dims-weight.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const A=new Function(['parseDimsMM','parseLabeledDimsMM','emgWeightG','emgDimsWeightSources'].map(grab).join('\n')+';return{parseDimsMM,parseLabeledDimsMM,emgWeightG,emgDimsWeightSources}')();
console.log('\n— Dimensiuni —');
eq('21x8.5x6 cm / 210 x 85 x 60 mm / 41 x 21,5 x 3cm',[A.parseDimsMM('dimensiuni 21x8.5x6 cm'),A.parseDimsMM('210 x 85 x 60 mm'),A.parseDimsMM('41 x 21,5 x 3cm')],[{l:210,w:85,h:60},{l:210,w:85,h:60},{l:410,w:215,h:30}]);
eq('fără unitate / doar 2 dimensiuni / scară → nimic',[A.parseDimsMM('21x8x6'),A.parseDimsMM('150x200 cm'),A.parseDimsMM('Scară 1:16')],[null,null,null]);
eq('cu etichetă: „înălțime 45 cm, lățime 20 cm, lungime 15 cm” → L 150, l 200, Î 450 (caz Moș Crăciun)',A.parseLabeledDimsMM('Dimensiuni: înălțime 45 cm, lățime 20 cm, lungime 15 cm. Conținut pachet'),{l:150,w:200,h:450});
eq('„Lungime: 45 cm Lățime: 20 cm Înălțime: 15 cm” și mm; doar 2 din 3 → nimic',[A.parseLabeledDimsMM('Lungime: 45 cm Lățime: 20 cm Înălțime: 15 cm'),A.parseLabeledDimsMM('lungime de 210 mm, latime 85 mm, inaltime 60 mm'),A.parseLabeledDimsMM('înălțime 45 cm, lățime 20 cm')],[{l:450,w:200,h:150},{l:210,w:85,h:60},null]);
console.log('\n— Greutate: doar greutatea produsului, nu sarcina suportată —');
eq('„6 kg” (strict) / „Greutate netă: 2,4 kg” / „250g, 30x20x10 cm” (fișă)',[A.emgWeightG('6 kg','strict'),A.emgWeightG('Greutate netă: 2,4 kg','strict'),A.emgWeightG('250g, 30x20x10 cm','any')],[6000,2400,250]);
eq('sarcină maximă / „maximum 10 kg pe fiecare bară” / „Nu se aplică” → nimic',[A.emgWeightG('Sarcină maximă declarată: 5 kg per umeraș','strict'),A.emgWeightG('Maximum 10 kg pe fiecare bară','strict'),A.emgWeightG('Nu se aplică','strict')],['','','']);
eq('text liber: doar cu etichetă (greutate/weight)',[A.emgWeightG('Buldozer metalic, greutate 350 g, galben','label'),A.emgWeightG('ambalaj 2 kg','label')],[350,'']);
console.log('\n— Surse, în ordine —');
const srcs=A.emgDimsWeightSources({title:'X 10x10x10 cm',specs:{'Capacitate/Greutate':'6 kg'}},{links:[{platform:'furnizor',title:'Buldozer 21x8.5x6 cm',specs:{Greutate:'350 g'}},{platform:'emag',specs:{Greutate:'9 kg'}}]},{dims:'250g'});
eq('fișă → anunț → furnizor (specificații, descriere) → titlu; eMAG ignorat',srcs.map(x=>x.kind+':'+x.src),['dims:fișa produsului din Inventar','weight:fișa produsului din Inventar','weight:specificațiile anunțului','weight:linkul furnizorului','dims:linkul furnizorului','dims:linkul furnizorului (descriere)','weight:linkul furnizorului (descriere)','dims:titlul anunțului']);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

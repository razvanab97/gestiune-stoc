#!/usr/bin/env node
/* Test „Caracteristici pentru eMAG” (Update #832): emgSpecClean, emgSpecAge, emgSpecModel REALE din index.html (dimensiuni/greutate
   simulate prin emagManualGuideData). Rulează: node scripts/emag-specs.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const cst=n=>{const i=src.indexOf('const '+n+'=');return src.slice(i,src.indexOf(';\n',i)+2);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const mk=guide=>new Function('__g',cst('EMG_SPEC_FILLER')+['parseDimsMM','emgSpecClean','emgSpecAge','emgSpecModel','specsCopyText'].map(grab).join('\n')+';function emagManualGuideData(){return __g}return{emgSpecClean,emgSpecAge,emgSpecModel,specsCopyText}')(guide);
const A=mk({volume:{l:210,w:85,h:60},volumeSrc:'fișa produsului din Inventar',weightG:350,weightSrc:'linkul furnizorului'});
eq('umplutura AI se scoate, partea reală rămâne',[A.emgSpecClean('Nu se aplică'),A.emgSpecClean('Nespecificat în sursele disponibile'),A.emgSpecClean('Pătură ponderată; alte accesorii nu sunt confirmate'),A.emgSpecClean('Scară 1:16; dimensiunile exacte nu sunt specificate în sursele disponibile'),A.emgSpecClean('Plastic')],['','','Pătură ponderată','Scară 1:16','Plastic']);
eq('vârsta doar când e scrisă explicit',[A.emgSpecAge({x:'Recomandat copiilor cu vârsta de minimum 3 ani'}),A.emgSpecAge({x:'3+ ani'}),A.emgSpecAge({x:'garanție 2 ani'})],['3+ ani','3+ ani','']);
const specs={'Tip produs':'Excavator de jucărie',Material:'Plastic',Culoare:'Galben',Dimensiuni:'Scară 1:16; dimensiunile exacte nu sunt specificate','Capacitate/Greutate':'Nu se aplică',Utilizare:'Joacă',['Alte detalii']:'Recomandat copiilor cu vârsta de minimum 3 ani','Conținut pachet':'1 excavator de jucărie'};
const m=A.emgSpecModel(specs,{title:'x'},null);
eq('câmpuri eMAG în ordine, dimensiuni separate în cm, greutate',m.emag.map(r=>r[0]+'='+r[1]),['Brand=AB HOMES','Tip produs=Excavator de jucărie','Culoare=Galben','Material=Plastic','Lungime=21 cm','Lățime=8,5 cm','Înălțime=6 cm','Greutate=350 g','Vârstă recomandată=3+ ani','Conținut pachet=1 excavator de jucărie']);
eq('„doar pentru descriere”: fără umplutură, fără ce e deja sus',m.desc,[['Dimensiuni','Scară 1:16'],['Utilizare','Joacă'],['Alte detalii','Recomandat copiilor cu vârsta de minimum 3 ani']]);
eq('sursa dimensiunilor/greutății e scrisă',[m.emag[4][2],m.emag[7][2]],['din fișa produsului din Inventar','din linkul furnizorului']);
const B=mk({volume:{},weightG:''});
const m2=B.emgSpecModel({Material:'Nespecificat în sursele disponibile'},{title:'x'},null);
eq('lipsă → gol (afișat „lipsește”, fără buton) și nu intră în „Copiază tot”',[m2.emag.find(r=>r[0]==='Material')[1],m2.emag.find(r=>r[0]==='Lungime')[1],B.specsCopyText({Material:'Nespecificat'},{},null)],['','','Brand: AB HOMES']);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

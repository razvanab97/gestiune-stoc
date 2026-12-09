#!/usr/bin/env node
/* Test „Caracteristici de categorie eMAG” (Update #844): emgCharParse, emgCharCatKey — REALE din index.html. Rulează: node scripts/emag-chars.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const A=new Function(['emgCharParse','emgCharCatKey'].map(grab).join('\n')+';return{emgCharParse,emgCharCatKey}')();
const pasted=`Alte caracteristici
Scara: | 6385
Restrictiv
Functii: | 7235
Restrictiv
Abilitati dezvoltate: | 7731

Numar roti: | 7337
Continut pachet: | 6556
Lungime: | 6862
Latime: | 6780
Inaltime: | 6779
Greutate: | 6878
Inapoi
Salveaza si continua`;
const r=A.emgCharParse(pasted);
eq('9 câmpuri, cu ID și „Restrictiv” doar la Scară și Funcții',r.map(x=>`${x.name}|${x.id}|${x.restrictiv?'R':''}`),['Scara|6385|R','Functii|7235|R','Abilitati dezvoltate|7731|','Numar roti|7337|','Continut pachet|6556|','Lungime|6862|','Latime|6780|','Inaltime|6779|','Greutate|6878|']);
eq('„Restrictiv” pe același rând + duplicate eliminate',A.emgCharParse('Scara: | 6385 Restrictiv\nScara: | 6385').map(x=>[x.id,x.restrictiv]),[['6385',true]]);
eq('fără câmpuri recunoscute → nimic',A.emgCharParse('text oarecare\n123').length,0);
eq('cheia categoriei: categoria eMAG, altfel tipul produsului',[A.emgCharCatKey({category_emag:'Masinute si vehicule'}),A.emgCharCatKey({specs:{'Tip produs':'Excavator de jucărie'}}),A.emgCharCatKey({})],['masinute si vehicule','excavator de jucărie','']);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

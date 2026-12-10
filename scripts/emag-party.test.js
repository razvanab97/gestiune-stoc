#!/usr/bin/env node
/* Test GPSR per furnizor (Update #847): emgSupplierKeys, emgListingPartyKey — REALE din index.html. Rulează: node scripts/emag-party.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const A=new Function("const EMG_BASE_SUPPLIERS=['jumbo','maxy','verk'];let emgSupplierPartyData={'alex store':{}};const listingProjectId=0,researchProjects=[];"+['emgSupplierKeys','emgListingPartyKey'].map(grab).join('\n')+';return{emgSupplierKeys,emgListingPartyKey}')();
eq('lista = cei de bază + cei adăugați',A.emgSupplierKeys(),['jumbo','maxy','verk','alex store']);
eq('alegerea manuală are prioritate față de furnizorul dosarului',A.emgListingPartyKey({gpsr_supplier:'maxy'},{supplier:'Alex Store'}),'maxy');
eq('fără alegere: după numele furnizorului dosarului (și furnizori adăugați)',[A.emgListingPartyKey({},{supplier:'Jumbo.ro'}),A.emgListingPartyKey({},{supplier:'Alex Store'}),A.emgListingPartyKey({},{supplier:'Necunoscut'})],['jumbo','alex store','']);
eq('alegere spre un furnizor șters → revine la potrivirea automată',A.emgListingPartyKey({gpsr_supplier:'sters'},{supplier:'Maxy'}),'maxy');
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

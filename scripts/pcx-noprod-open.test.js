#!/usr/bin/env node
/* Test Update #886: comanda cu o linie fără produs asociat pornește deschisă; neinclusă cu produs = restrânsă; alegerea manuală rămâne.
   Funcțiile REALE din index.html. Rulează: node scripts/pcx-noprod-open.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const T=new Function(`let pcImpParsed=[{platforma:'trendyol',comandaId:'1',produsId:5,include:true},{platforma:'trendyol',comandaId:'2',produsId:6},
  {platforma:'trendyol',comandaId:'3',produsId:null,awb:'X'},{platforma:'emag',comandaId:'4',produsId:null,newProduct:true},
  {platforma:'emag',comandaId:'5',produsId:7},{platforma:'emag',comandaId:'5',produsId:null}];let pcxExpandedOverride={};
  ${grab('pcxGroupKey')}\n${grab('pcxGroupDefaultOpen')}\n${grab('pcxGroupIsOpen')}
  return{open:g=>pcxGroupIsOpen(pcxGroupKey(g),g),set:(g,v)=>{pcxExpandedOverride[pcxGroupKey(g)]=v;}};`)();
eq('inclusă → deschisă; neinclusă cu produs → restrânsă',[T.open([0]),T.open([1])],[true,false]);
eq('fără produs → deschisă (cu sau fără AWB)',T.open([2]),true);
eq('„produs nou” ales → restrânsă (are deja decizie)',T.open([3]),false);
eq('comandă cu 2 produse, unul neasociat → deschisă',T.open([4,5]),true);
T.set([2],false);eq('închisă manual rămâne închisă',T.open([2]),false);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);

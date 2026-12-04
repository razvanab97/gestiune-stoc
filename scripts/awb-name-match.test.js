#!/usr/bin/env node
/* Test potrivire AWB după nume (Update #809) — funcțiile REALE din index.html.
   Cazul real (04.12.2026): o etichetă Cargus eMAG cu destinatara „Mirela” (prenume) se asocia (95%) cu o comandă eMAG
   BULGARIA a clientului „Мирел” — „mirel” e conținut în „mirela”, iar Cargus livrează doar în România.
   Rulează: node scripts/awb-name-match.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const grabConst=n=>{const i=src.indexOf('const '+n+'=');const j=src.indexOf(';\n',i);return src.slice(i,j+1);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const mk=(PCOM,pend)=>{
  const names=['nameTranslit','awbNameTok','safeNameScore','pcomIsRoOrder','awbNorm','pcomHasRealAwb','pendingEmagCandidates','resolveCargusEmagLabelMatch','resolveEmagHuLabelMatch'];
  const code=grabConst('NAME_TRANSLIT')+'\n'+grabConst('NAME_TRANSLIT_RE')+'\n'+names.map(grabFn).join('\n')+`;return{${names.join(',')}}`;
  return new Function('PCOM','pcImpParsed',code)(PCOM,pend||[]);
};
const api=mk([]);
console.log('\n— Scor nume —');
eq('„Мирел” vs „Dobrescu Mirela” → 0 (mirel ≠ mirela)',api.safeNameScore('Мирел','Dobrescu Mirela'),0);
eq('„Dobrescu Mirela” vs „Mirela Dobrescu” → 1 (ordine diferită)',api.safeNameScore('Dobrescu Mirela','Mirela Dobrescu'),1);
eq('diacritice ignorate: „Marinescu-Pătrașcu Ioana” vs „Ioana Marinescu-Patrascu” → 1',api.safeNameScore('Marinescu-Pătrașcu Ioana','Ioana Marinescu-Patrascu'),1);
eq('un singur prenume comun („Mirela Pop” vs „Mirela Ionescu”) → sub prag',api.safeNameScore('Mirela Pop','Mirela Ionescu')<0.5,true);
eq('nume parțial cu 2 cuvinte („Ana Popescu” vs „Popescu Ana Maria”) → ≥0.85',api.safeNameScore('Ana Popescu','Popescu Ana Maria')>=0.85,true);
eq('greacă ↔ latină („Βαρβάρα Αντωνιάδου” vs „Barvara Antoniadoy”) → 1',api.safeNameScore('Βαρβάρα Αντωνιάδου','Barvara Antoniadoy'),1);
eq('chirilic ↔ latină („Иван Петров” vs „Ivan Petrov”) → 1',api.safeNameScore('Иван Петров','Ivan Petrov'),1);
eq('gol → 0',api.safeNameScore('','Ion'),0);
console.log('\n— Cargus doar România —');
const label={cargusEmagLabel:true,courier:'Cargus',destinatar:'Dobrescu Mirela',awb:'1200000001'};
{
  const r=mk([],[{platforma:'emag',comandaId:'9000001',clientNume:'Мирел',tara:'BG',moneda:'EUR'}]).resolveCargusEmagLabelMatch(label);
  eq('comanda BG „Мирел” NU mai primește eticheta Cargus',r.comandaId,undefined);
}
{
  const r=mk([],[{platforma:'emag',comandaId:'111',clientNume:'Mirela Dobrescu',tara:'BG',moneda:'EUR'}]).resolveCargusEmagLabelMatch(label);
  eq('nici chiar cu nume identic, dacă e BG',r.comandaId,undefined);
}
{
  const r=mk([{platforma:'emag',comandaId:'222',clientNume:'Dobrescu Mirela',tara:'RO',moneda:'RON',awb:''}],[{platforma:'emag',comandaId:'9000001',clientNume:'Мирел',tara:'BG',moneda:'EUR'}]).resolveCargusEmagLabelMatch(label);
  eq('comanda RO cu numele real câștigă',r.comandaId,'222');
}
{
  const r=mk([{platforma:'emag',comandaId:'9000002',clientNume:'Ioana Marinescu-Pătrașcu',tara:'RO',moneda:'RON',awb:'1200000001'}]).resolveCargusEmagLabelMatch(label);
  eq('AWB deja salvat pe comandă → potrivire exactă după AWB',r.comandaId,'9000002');
}
{
  const r=mk([{platforma:'emag',comandaId:'333',clientNume:'Mirela Ionescu',tara:'RO',awb:''}]).resolveCargusEmagLabelMatch(label);
  eq('doar prenumele comun → rămâne neasociată (nu ghicește)',r.comandaId,undefined);
}
eq('fără țară, monedă RON → RO',api.pcomIsRoOrder({moneda:'RON'}),true);
eq('fără țară, EUR → nu RO',api.pcomIsRoOrder({moneda:'EUR'}),false);
console.log('\n— Ordinea în listă —');
eq('negăsitele sunt randate primele (awbOrder)',/const awbOrder=awbParsed\.map\(\(_,k\)=>k\)\.sort\(/.test(src)&&/awbTagRows\(box,awbOrder\)/.test(src),true);
console.log(failed?`\n${failed} EȘUATE`:'\nToate OK');process.exit(failed?1:0);

#!/usr/bin/env node
/* Staff #467: stocul afișat scade împachetatele încă nescăzute (staffPendingPackedLocal). Rulează: node scripts/staff-pending-stock.test.js */
const fs=require('fs');const src=fs.readFileSync(require('path').join(__dirname,'..','staff.html'),'utf8');
const g=n=>{let i=src.indexOf('function '+n+'(');let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(!d)return src.slice(i,k+1);}}};
let COMENZI=[{produs_id:5,impachetat:true,efecte_aplicate:false,anulata:false,staff_finalizat_at:'x',cantitate:2},{produs_id:5,impachetat:true,efecte_aplicate:true,staff_finalizat_at:'x',cantitate:9},{produs_id:5,impachetat:false,efecte_aplicate:false,cantitate:4},{produs_id:5,impachetat:true,efecte_aplicate:false,anulata:true,staff_finalizat_at:'x',cantitate:7},{produs_id:6,impachetat:true,efecte_aplicate:false,staff_finalizat_at:'x',cantitate:1}];
const f=new Function('COMENZI',g('staffPendingPackedLocal')+';return staffPendingPackedLocal')(COMENZI);
const ok=(n,a,b)=>{if(a!==b){console.log('FAIL',n,a,b);process.exitCode=1}else console.log('OK',n)};
ok('doar impachetat+finalizat+neaplicat+neanulat',f(5),2);ok('alt produs',f(6),1);ok('fara',f(7),0);
ok('null COMENZI',new Function('COMENZI',g('staffPendingPackedLocal')+';return staffPendingPackedLocal')(null)(5),0);
if(!/\.line-season\{/.test(src)||!/staffPendingPackedLocal\(p\.id\)/.test(src)){console.log('FAIL legături');process.exitCode=1}else console.log('OK legături');

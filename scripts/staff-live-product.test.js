#!/usr/bin/env node
/* Test „Produsul schimbat în Admin apare imediat în Staff" (Staff #460 / Update #817) — funcțiile REALE din staff.html
   (liveLineDiff, syncLiveLineFields), cu baza simulată. Rulează: node scripts/staff-live-product.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','staff.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const grabConst=n=>{const i=src.indexOf('const '+n+'=');if(i<0)throw new Error('lipsește '+n);return src.slice(i,src.indexOf(';\n',i)+2);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};

const world=({comenzi,db,produse,typing=false})=>{
  const log={gets:[],renders:0,computes:0,toasts:[]};
  const env={
    COMENZI:comenzi,PRODUSE:produse,refreshInFlight:false,
    sb:async(m,p)=>{log.gets.push(p);if(p.startsWith('platforma_comenzi'))return db.filter(r=>p.includes(String(r.id)));if(p.startsWith('produse'))return[{id:77,name:'Brăduț 90CM înzăpezit',internal_code:'X'}];return[];},
    computeOrders:()=>{log.computes++;},renderMain:()=>{log.renders++;},showToast:t=>log.toasts.push(t),
    document:{activeElement:{tagName:typing?'INPUT':'BODY'}},console
  };
  const names=Object.keys(env).filter(n=>!['COMENZI','PRODUSE','refreshInFlight'].includes(n));
  const code=`let COMENZI=__c,PRODUSE=__p,refreshInFlight=false,liveSyncBusy=false;${grabConst('LIVE_LINE_FIELDS')}${grabFn('liveLineDiff')}\n${grabFn('syncLiveLineFields')};return{run:syncLiveLineFields,get P(){return PRODUSE;}}`;
  const api=new Function('__c','__p',...names,code)(comenzi,produse,...names.map(n=>env[n]));
  return{api,log};
};

(async()=>{
  console.log('\n— Produsul schimbat pe o comandă deja în Staff —');
  {
    const row={id:2893,comanda_id:'583950448',produs_id:12,produs_nume:'Brăduț 60CM',cantitate:1,impachetat:false};
    const packed={id:5,comanda_id:'1',produs_id:3,produs_nume:'Vechi',cantitate:1,impachetat:true};
    const {api,log}=world({comenzi:[row,packed],produse:[{id:12,name:'Brăduț 60CM'}],db:[{id:2893,produs_id:77,produs_nume:'Brăduț 90CM înzăpezit',cantitate:1,titlu_extern:null},{id:5,produs_id:99,produs_nume:'Alt',cantitate:1}]});
    const n=await api.run();
    eq('rândul se actualizează pe loc (produs + nume)',[n,row.produs_id,row.produs_nume],[1,77,'Brăduț 90CM înzăpezit']);
    eq('comenzile împachetate nu se citesc și nu se ating',[packed.produs_id,log.gets[0].includes('5,')||/\(5\)/.test(log.gets[0])],[3,false]);
    eq('produsul nou, lipsă în listă, se aduce din bază',api.P.map(p=>p.id),[12,77]);
    eq('se recalculează și se redesenează o singură dată',[log.computes,log.renders],[1,1]);
    eq('toast cu numărul comenzii',log.toasts,['🔄 Produs actualizat din Admin · #583950448']);
  }
  console.log('\n— Nimic schimbat → nicio redesenare —');
  {
    const row={id:1,comanda_id:'9',produs_id:12,produs_nume:'A',cantitate:2,impachetat:false,titlu_extern:'T'};
    const {api,log}=world({comenzi:[row],produse:[{id:12}],db:[{id:1,produs_id:12,produs_nume:'A',cantitate:'2',titlu_extern:'T'}]});
    eq('cantitate „2” vs 2 nu e schimbare',[await api.run(),log.renders,log.toasts.length],[0,0,0]);
  }
  console.log('\n— Operatorul tastează → datele se actualizează, ecranul nu se rescrie sub el —');
  {
    const row={id:1,comanda_id:'9',produs_id:12,produs_nume:'A',cantitate:1,impachetat:false};
    const {api,log}=world({comenzi:[row],produse:[{id:12},{id:13}],typing:true,db:[{id:1,produs_id:13,produs_nume:'B',cantitate:3}]});
    eq('rând actualizat, fără renderMain',[await api.run(),row.produs_id,row.cantitate,log.renders,log.computes],[1,13,3,0,1]);
  }
  console.log('\n— Multe comenzi → citire pe bucăți de 150 —');
  {
    const rows=Array.from({length:320},(_,i)=>({id:i+1,produs_id:1,produs_nume:'A',cantitate:1,impachetat:false}));
    const {api,log}=world({comenzi:rows,produse:[{id:1}],db:[]});
    await api.run();
    eq('3 citiri',log.gets.length,3);
  }
  console.log('\n— Semnalul din Admin pornește sincronizarea —');
  eq('checkPushSignal cheamă syncLiveLineFields',/lastPushSignal=v;\s*syncLiveLineFields\(\)/.test(grabFn('checkPushSignal')),true);
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
  process.exit(failed?1:0);
})();

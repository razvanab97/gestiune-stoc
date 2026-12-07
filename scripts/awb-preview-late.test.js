#!/usr/bin/env node
/* Test „Poza AWB pierdută când comanda se scrie în bază după citirea etichetei" (Update #818) — funcțiile REALE din index.html
   (generateAwbPreviewInBackground, awbPreviewBackfillSoon, backfillMissingAwbPreviews cu skipFailed). Rulează: node scripts/awb-preview-late.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const world=({patchRows,dbRows=[],archive=[]})=>{
  const log={patches:0,timers:[],archiveReads:0,toasts:[]};
  const env={sbReady:true,Date,
    renderPdfPageToImageDataUrl:async()=>'data:x',uploadAwbPreviewToStorage:async()=>'https://u/p.png',
    patchAwbWithSource:async()=>{log.patches++;return patchRows;},
    setTimeout:(f,ms)=>{log.timers.push({f,ms});return log.timers.length;},clearTimeout:()=>{},
    dbGet:async()=>dbRows.slice(),localEmagJson:async()=>{log.archiveReads++;return{files:archive};},
    base64ToBlob:()=>({}),romaniaDayOf:()=>'2026-12-07',toast:t=>log.toasts.push(t),document:{getElementById:()=>null},console:{warn(){}}};
  const names=Object.keys(env);
  const code=`let awbPreviewSoonTimer=null,awbPreviewLastRun=0;const AWB_PREVIEW_FAILED=new Set();${['awbPreviewBackfillSoon','generateAwbPreviewInBackground','backfillMissingAwbPreviews'].map(grabFn).join('\n')};return{gen:generateAwbPreviewInBackground,soon:awbPreviewBackfillSoon,bf:backfillMissingAwbPreviews,F:AWB_PREVIEW_FAILED}`;
  return{api:new Function(...names,code)(...names.map(n=>env[n])),log};
};
(async()=>{
  {const {api,log}=world({patchRows:[]});
   eq('rând încă inexistent → false + completare programată (≥20 s)',[await api.gen({},1,'7000189853622','11909007905','trendyol'),log.patches,log.timers.length,log.timers[0]&&log.timers[0].ms>=20000],[false,1,1,true]);}
  {const {api,log}=world({patchRows:[{id:1}]});
   eq('rând existent → true, nimic programat',[await api.gen({},1,'A','1','emag'),log.timers.length],[true,0]);}
  {const row={id:2928,comanda_id:'11909007905',awb:'7000189853622',awb_source_file:'038_Unknown-112.pdf',awb_source_page:1,created_at:'2026-12-07T12:45:31Z'};
   const {api,log}=world({patchRows:[{id:2928}],dbRows:[row],archive:[{name:'038_Unknown-112.pdf',data:'AA=='}]});
   const r=await api.bf({silent:true,skipFailed:true});
   eq('completarea găsește fișierul în arhiva zilei și scrie poza',[r.done,r.failed,log.patches],[1,0,1]);}
  {const row={id:7,comanda_id:'1',awb:'X',awb_source_file:'lipsa.pdf',created_at:'2026-12-07T10:00:00Z'};
   const {api,log}=world({patchRows:[],dbRows:[row],archive:[]});
   await api.bf({silent:true,skipFailed:true});const reads1=log.archiveReads;
   await api.bf({silent:true,skipFailed:true});
   eq('fișier lipsă din arhivă: a doua rulare automată nu mai recitește arhiva',[reads1,log.archiveReads],[1,1]);
   await api.bf({silent:true});
   eq('butonul manual (fără skipFailed) încearcă din nou',log.archiveReads,2);}
  eq('semnalul Staff programează și completarea pozelor',/pushStaffRefresh\(true\);\}catch\(e\)\{\}try\{awbPreviewBackfillSoon\(\);/.test(grabFn('staffSignalSoon')),true);
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
})();

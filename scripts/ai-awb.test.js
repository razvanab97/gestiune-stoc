#!/usr/bin/env node
/* Test „Asistent AI → AWB-uri din PDF” (Update #819) — funcțiile REALE din index.html (aiAwbParseCommand, aiAwbFindInSystem,
   aiAwbFindOrder, aiAwbDescribeLabel, aiAwbAssocBtnHtml), cu baza simulată. Rulează: node scripts/ai-awb.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const grabConst=n=>{const i=src.indexOf('const '+n+'=');if(i<0)throw new Error('lipsește '+n);return src.slice(i,src.indexOf(';\n',i)+2);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const stripDiacritics=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'');
const world=({db=[],pcom=[],draft=[]})=>{
  const env={stripDiacritics,esc:s=>String(s),P:[{id:1,name:'Tava bambus'}],PCOM:pcom,pcImpParsed:draft,
    awbNorm:v=>String(v||'').replace(/\s+/g,'').toUpperCase(),
    aiOrdersTok:(pl,id)=>`[[ord:${pl}|${id}]]`,
    dbGet:async q=>{const m=decodeURIComponent(q);
      if(/comanda_id=eq\./.test(m)){const id=m.match(/comanda_id=eq\.([^&]+)/)[1];return db.filter(r=>r.comanda_id===id);}
      if(/awb_extra=cs\./.test(m)){const a=JSON.parse(m.match(/awb_extra=cs\.(\[.*\])/)[1])[0];return db.filter(r=>(r.awb_extra||[]).includes(a));}
      const a=m.match(/awb=eq\.([^&]+)/)[1];return db.filter(r=>r.awb===a);}};
  const names=Object.keys(env);
  const code=`const AI_AWB_ACT={};let aiAwbActSeq=0;${grabConst('AI_AWB_COLS')}${['aiAwbParseCommand','aiAwbOrdersFromRows','aiAwbPendingOrder','aiAwbFindInSystem','aiAwbFindOrder','aiAwbStatusText','aiAwbDay','aiAwbOrderLine','aiAwbAddAction','aiAwbAssocBtnHtml','aiAwbDescribeLabel','aiAwbLooksLikeQuery'].map(grabFn).join('\n')};return{parse:aiAwbParseCommand,find:aiAwbFindInSystem,order:aiAwbFindOrder,desc:aiAwbDescribeLabel,btn:aiAwbAssocBtnHtml,ACT:AI_AWB_ACT,looks:aiAwbLooksLikeQuery}`;
  return new Function(...names,code)(...names.map(n=>env[n]));
};
const row=(o)=>({platforma:'trendyol',client_nume:'C',produs_nume:'Tava bambus',awb_extra:[],awb_lot:'',impachetat:false,impachetat_at:null,staff_trimis_at:'2026-12-07T12:45:00Z',anulata:false,...o});
(async()=>{
  console.log('\n— Ce a cerut omul —');
  {const a=world({});
   eq('verificare simplă',a.parse('avem acest awb in sistem?'),{asociaza:false,target:null,awbs:[]});
   eq('asociază la comanda X (fără AWB scris)',a.parse('asociază acest awb la comanda 583950448'),{asociaza:true,target:'583950448',awbs:[]});
   eq('asociază AWB scris la comanda nr. X',a.parse('asociaza AWB 7000189853622 la comanda nr. 11909007905'),{asociaza:true,target:'11909007905',awbs:['7000189853622']});
   eq('AWB eMAG alfanumeric',a.parse('e in sistem awb 4EMGLN201299787001?').awbs,['4EMGLN201299787001']);
   eq('„comanda e …” nu devine țintă',a.parse('pe ce comanda e awb 7000189853622').target,null);
   eq('declanșare doar cu „awb”',[a.looks('avem AWB-ul ăsta?'),a.looks('câte comenzi avem')],[true,false]);}
  console.log('\n— Unde e AWB-ul —');
  {const db=[row({id:1,comanda_id:'11909007905',awb:'7000189853622',awb_lot:'38/49'}),row({id:2,comanda_id:'583117971',platforma:'emag',awb:'1214486657',awb_extra:['1214218568'],impachetat:true,impachetat_at:'2026-11-26T14:04:45Z'})];
   const a=world({db,pcom:[{platforma:'emag',comandaId:'1137645523',awb:'67833 5140040 00001 36 02220',awbExtra:[],produsNume:'Bol',impachetat:false,staffTrimisAt:'x',anulata:false}],draft:[{platforma:'trendyol',comandaId:'T1',awb:'AWBDRAFT123456',produsId:null,titluExtern:'Umerase'}]});
   eq('AWB principal → comanda din bază',(await a.find('7000189853622')).map(o=>[o.platforma,o.comandaId,o.lot]),[['trendyol','11909007905','38/49']]);
   eq('AWB suplimentar găsit în awb_extra',(await a.find('1214218568')).map(o=>o.comandaId),['583117971']);
   eq('AWB cu spații (Pactic) găsit din memorie',(await a.find('678335140040000013602220')).map(o=>o.comandaId),['1137645523']);
   eq('…dar nu cu dbOnly',(await a.find('678335140040000013602220',true)).length,0);
   eq('AWB doar în ciornă (neinclusă)',(await a.find('AWBDRAFT123456')).map(o=>[o.comandaId,o.pending]),[['T1',true]]);
   eq('AWB necunoscut',(await a.find('7000000000000')).length,0);}
  console.log('\n— Răspuns + buton de asociere —');
  {const db=[row({id:1,comanda_id:'11909007905',awb:'7000189853622'})];
   const a=world({db});
   let L=await a.desc({awb:'7000189853622',courier:'FAN',comandaId:'11909007905',file:'f.pdf',page:1,lot:'38/49'},{target:null});
   eq('deja pe comanda de pe etichetă → fără buton',[L.some(x=>x.startsWith('✓ **Da')),L.some(x=>x.includes('[[awbasoc:'))],[true,false]);
   L=await a.desc({awb:'7000999999991',courier:'FAN',comandaId:'',file:'',page:null},{target:'11909007905'});
   const k=(L.join('\n').match(/\[\[awbasoc:(a\d+)\]\]/)||[])[1];
   eq('AWB nou + comandă cerută → buton, cu AWB-ul vechi menționat',[!!k,a.btn(k).includes('înlocuiește 7000189853622')],[true,true]);
   eq('acțiunea ține comanda și platforma',[a.ACT[k].comandaId,a.ACT[k].platforma,a.ACT[k].pending],['11909007905','trendyol',false]);
   L=await a.desc({awb:'7000999999991'},{target:'123456789'});
   eq('comandă inexistentă → mesaj, fără buton',[L.some(x=>x.includes('nu există în sistem')),L.some(x=>x.includes('[[awbasoc:'))],[true,false]);
   L=await a.desc({awb:'',comandaId:'11911488396',file:'x.pdf',page:3},{target:null});
   eq('etichetă necitită → cere AWB-ul',L[0].includes('nu am putut citi AWB-ul'),true);
   eq('buton expirat (după reîncărcare)',a.btn('a999').includes('expirat'),true);}
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
})();

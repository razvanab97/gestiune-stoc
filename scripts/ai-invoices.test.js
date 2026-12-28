#!/usr/bin/env node
/* Test Asistent AI — facturi de achiziție (Update #896): funcțiile REALE din index.html (aiInvParseCommand, aiInvFind,
   aiInvAmountHit, aiInvBuildMessage, aiInvChatRun), fără AI și fără bază (date fictive, structura reală a comenzi_stoc).
   Rulează: node scripts/ai-invoices.test.js   (opțional --real cs.json = rânduri comenzi_stoc exportate, doar citire) */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const grabConst=n=>{const i=src.indexOf('const '+n+'=');if(i<0)throw new Error('lipsește '+n);return src.slice(i,src.indexOf(';\n',i)+1);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const FN=['stripDiacritics','dbToStockOrder','stockOrderKey','mergeStockOrders','aiInvIsInvoice','aiInvLooksLikeQuery','aiInvIsDoc','aiInvNum','aiInvSupplierOf','aiInvNorm','aiInvParseCommand','aiInvTotals','aiInvAmountHit','aiInvMatchNumber','aiInvFind','aiInvLocalDay','aiInvMoney','aiInvLine','aiInvViaText','aiInvBuildMessage','aiInvLoadRows','aiInvSuppliers','aiInvChatRun'];
const world=(dbRows,OI=[])=>{
  const log={msgs:[],opened:0,routed:[],shots:0,gets:[]};
  const env={EUR_RON:5.07,sbReady:true,OI,fmtQty:v=>String(v),
    dbGet:async q=>{log.gets.push(q);return dbRows;},aiChatSetStep:()=>{},aiChatPersist:async(r,c,t)=>{log.msgs.push([c,t]);},
    openInvoice:()=>{log.opened++;},routeInvFile:f=>log.routed.push(f.name),parseOrderScreenshots:b=>{log.shots+=b.length;},base64ToBlob:()=>({}),
    console:{warn:()=>{}}};
  const names=Object.keys(env);
  const api=new Function(...names,`let invSourceName='';${grabConst('AI_INV_MANUAL_SRC')}${grabConst('AI_INV_COLS')}${FN.map(grabFn).join('\n')};return{${FN.join(',')},get src(){return invSourceName}}`)(...names.map(n=>env[n]));
  return{api,log};
};
const row=(id,at,source,inv,sup,items,qty,val,ship,det)=>({id,created_at:at,source,invoice_number:inv,supplier:sup,total_items:items,total_qty:qty,total_value:val,shipping_cost:ship,details:det});
const eurDet=(n,sum)=>Array.from({length:n},(_,i)=>({currency:'EUR',eurRate:5.07,priceOriginal:i===0?sum-(n-1):1,qty:1}));
const ROWS=[
  row(683,'2026-12-23T08:34:00Z','FS 93825_M_2026.pdf','93825/M/2026',null,29,129,5172.53,611.39,eurDet(29,899.63)),
  row(682,'2026-12-23T08:32:00Z','FS 86371_M_2026.pdf','86371/M/2026','Maxy',11,56,2720.08,416.2,eurDet(11,454.44)),
  row(681,'2026-12-21T13:04:00Z','(15) JUMBO IASI--20261221-FE 51820.pdf','15LTFE51820',null,9,13,882.87,0,[{currency:'RON',priceOriginal:10,qty:1}]),
  row(675,'2026-12-17T09:18:00Z','Verificare stoc Staff',null,null,1,9,261.9,0,[]),
  row(670,'2026-12-16T09:17:00Z','Raport stoc Staff',null,null,1,1,1020.22,0,[]),
  row(665,'2026-12-15T09:12:00Z','FS 588_1HU_12_2026.pdf','168452/verk.store','Verk',18,126,1905.29,216.74,eurDet(18,333.02)),
];
(async()=>{
  const {api}=world(ROWS);
  console.log('\n— Recunoaștere —');
  eq('„factura” e întrebare de facturi; AWB/stoc nu',['avem incarcata factura de 1020.22 euro?','ultimele facturi','proforma 650520','câte s-au vândut azi','avem AWB 123?'].map(api.aiInvLooksLikeQuery),[true,true,true,false,false]);
  const S=['Jumbo','Maxy','Verk'];
  const c1=api.aiInvParseCommand('avem incarcata factura de 1020.22 euro?',false,S);
  eq('întrebarea din captură → verificare 1020,22 EUR',[c1.mode,c1.amount,c1.currency,c1.number],['check',1020.22,'EUR','']);
  eq('„1.020,22 lei” → 1020,22 RON',(c=>[c.amount,c.currency])(api.aiInvParseCommand('e incarcata factura de 1.020,22 lei?',false,S)),[1020.22,'RON']);
  eq('„5172,53 ron”',(c=>[c.amount,c.currency])(api.aiInvParseCommand('factura 5172,53 ron e in sistem',false,S)),[5172.53,'RON']);
  eq('număr cu „/” → caută după număr',(c=>[c.mode,c.number,c.amount])(api.aiInvParseCommand('avem factura 93825/M/2026?',false,S)),['check','93825/M/2026',null]);
  eq('„nr 15LTFE51820”',api.aiInvParseCommand('factura nr 15LTFE51820 e incarcata?',false,S).number,'15LTFE51820');
  eq('„ultimele 3 facturi de la Maxy”',(c=>[c.mode,c.count,c.supplier])(api.aiInvParseCommand('ultimele 3 facturi de la Maxy',false,S)),['check',3,'Maxy']);
  eq('„adaugă factura” fără fișier → add',api.aiInvParseCommand('adauga factura de la jumbo',false,S).mode,'add');
  eq('cu fișier atașat → add mereu',api.aiInvParseCommand('avem factura asta?',true,S).mode,'add');
  eq('„facturile de azi”',api.aiInvParseCommand('ce facturi am incarcat azi',false,S).day.length,10);
  eq('Excel/CSV = document de factură; PDF/poză nu',[{name:'a.xlsx'},{name:'b.csv'},{name:'c.pdf'},{name:'d.png'}].map(api.aiInvIsDoc),[true,true,false,false]);
  console.log('\n— Potrivire —');
  const rows=ROWS.map(api.dbToStockOrder);
  const r1=api.aiInvFind(rows,c1);
  eq('1020,22 EUR → factura Maxy 93825 (5172,53 RON / 5,07)',r1.hits.map(o=>[o.id,o._hit.via]),[[683,'eur']]);
  eq('ajustările Staff/Raport NU sunt facturi (deși 1020,22)',r1.pool.some(o=>o.id===670||o.id===675),false);
  eq('899,63 EUR = doar produsele, fără transport',api.aiInvFind(rows,{amount:899.63,currency:'EUR'}).hits.map(o=>[o.id,o._hit.via]),[[683,'eurProd']]);
  eq('4561,14 RON = fără transport',api.aiInvFind(rows,{amount:4561.14,currency:'RON'}).hits.map(o=>[o.id,o._hit.via]),[[683,'ronNoShip']]);
  eq('fără monedă: 882,87 → Jumbo',api.aiInvFind(rows,{amount:882.87,currency:''}).hits.map(o=>o.id),[681]);
  const rn=api.aiInvFind(rows,{amount:1000,currency:'EUR'});
  eq('1000 EUR → nicio potrivire exactă, 1020,22 „aproape” (2%)',[rn.hits.length,rn.near.map(o=>o.id)],[0,[683]]);
  eq('500 EUR → nimic',(r=>[r.hits.length,r.near.length])(api.aiInvFind(rows,{amount:500,currency:'EUR'})),[0,0]);
  eq('după număr, fără „/”',api.aiInvFind(rows,{number:'93825'}).hits.map(o=>o.id),[683]);
  eq('după număr din numele fișierului (51820)',api.aiInvFind(rows,{number:'FE 51820'.replace(' ','')}).hits.map(o=>o.id),[681]);
  eq('furnizor ghicit din fișier: FS …_M_ → Maxy',[api.aiInvSupplierOf(rows[0]),api.aiInvSupplierOf(rows[2])],['Maxy','Jumbo']);
  eq('„ultimele facturi de la Maxy” → cele 2 Maxy',api.aiInvFind(rows,{supplier:'Maxy'}).hits.map(o=>o.id),[683,682]);
  eq('listă implicită = 5, fără ajustări',api.aiInvFind(rows,{}).hits.map(o=>o.id),[683,682,681,665]);
  console.log('\n— Mesaje —');
  const m1=api.aiInvBuildMessage(c1,r1);
  eq('„Da” + numărul + RON + EUR + buton',[/✓ \*\*Da\*\*/.test(m1),m1.includes('93825/M/2026'),m1.includes('5.172,53 RON'),m1.includes('1.020,22 EUR'),m1.includes('[[factura:683]]'),m1.includes('Maxy (după numele fișierului)')],[true,true,true,true,true,true]);
  const m2=api.aiInvBuildMessage({amount:500,currency:'EUR'},api.aiInvFind(rows,{amount:500,currency:'EUR'}));
  eq('„Nu” + propune adăugarea',[m2.startsWith('✗ **Nu**'),/adaugă factura/.test(m2)],[true,true]);
  const m3=api.aiInvBuildMessage({supplier:'Maxy'},api.aiInvFind(rows,{supplier:'Maxy'}));
  eq('listă: fără numere de ordine rătăcite sub facturi',m3.split('\n').filter(l=>/^\d+$/.test(l)).length,0);
  const m4=api.aiInvBuildMessage({amount:174.14,currency:'EUR'},api.aiInvFind(rows,{amount:174.14,currency:'EUR'}));
  eq('factură în RON potrivită pe EUR arată și echivalentul EUR',[m4.includes('15LTFE51820'),m4.includes('≈ 174,14 EUR')],[true,true]);
  console.log('\n— Flux în chat —');
  {const {api,log}=world(ROWS);await api.aiInvChatRun('avem incarcata factura de 1020.22 euro?');
   eq('verificare: citește comenzi_stoc din bază, nu deschide importul',[log.gets.length,/comenzi_stoc\?select=/.test(log.gets[0]),log.opened,/✓ \*\*Da\*\*/.test(log.msgs[0][0]),log.msgs[0][1]],[1,true,0,true,'factura']);}
  {const {api,log}=world(ROWS);await api.aiInvChatRun('adauga factura',{pdfs:[{name:'FS 99999_M_2026.pdf'}]});
   eq('PDF atașat → „Importă factură” cu fișierul, fără scriere',[log.opened,log.routed,api.src,/Aplică/.test(log.msgs[0][0]),/deja încărcat/.test(log.msgs[0][0])],[1,['FS 99999_M_2026.pdf'],'FS 99999_M_2026.pdf',true,false]);}
  {const {api,log}=world(ROWS);await api.aiInvChatRun('adauga factura',{pdfs:[{name:'FS 93825_M_2026.pdf'},{name:'alta.pdf'}]});
   eq('același fișier deja încărcat → avertisment; al doilea fișier așteaptă',[log.routed,/deja încărcat/.test(log.msgs[0][0]),log.msgs[0][0].includes('[[factura:683]]'),/celelalte 1/.test(log.msgs[0][0])],[['FS 93825_M_2026.pdf'],true,true,true]);}
  {const {api,log}=world(ROWS);await api.aiInvChatRun('adauga factura',{docs:[{name:'comanda_jumbo.xlsx'}]});
   eq('Excel atașat → import',log.routed,['comanda_jumbo.xlsx']);}
  {const {api,log}=world(ROWS);await api.aiInvChatRun('am primit factura asta',{imageDataUrl:'data:image/png;base64,AAAA'});
   eq('poză cu factura → citire poze în import',[log.opened,log.shots],[1,1]);}
  {const {api,log}=world(ROWS);await api.aiInvChatRun('vreau sa adaug o factura noua');
   eq('fără fișier → deschide importul și cere fișierul',[log.opened,/Atașează/.test(log.msgs[0][0])],[1,true]);}
  {const {api,log}=world(null,ROWS.map(r=>({...r,createdAt:r.created_at,totalValue:r.total_value,invoiceNumber:r.invoice_number,totalItems:r.total_items,totalQty:r.total_qty,shippingCost:r.shipping_cost})));
   await api.aiInvChatRun('avem factura 86371?');eq('bază indisponibilă → din memorie (OI)',/✓ \*\*Da\*\*/.test(log.msgs[0][0]),true);}
  // Legătura în aiChatSend: facturile au prioritate, AWB-ul rămâne la AWB
  eq('aiChatSend trimite facturile spre aiInvChatRun înaintea fluxului AWB',src.indexOf('await aiInvChatRun(text,{pdfs,docs,imageDataUrl})')>0&&src.indexOf('await aiInvChatRun(text,{pdfs,docs,imageDataUrl})')<src.indexOf('await aiAwbChatRun({text,pdfs})'),true);
  const ri=process.argv.indexOf('--real');
  if(ri>0){const real=JSON.parse(fs.readFileSync(process.argv[ri+1],'utf8')).map(api.dbToStockOrder);
    const inv=real.filter(api.aiInvIsInvoice);console.log(`\n— Real: ${real.length} rânduri, ${inv.length} facturi —`);
    inv.slice(0,8).forEach(o=>{const T=api.aiInvTotals(o);const self=api.aiInvFind(real,{amount:T.isEur?T.eur:T.ron,currency:T.isEur?'EUR':'RON'}).hits.map(x=>x.id);eq(`${o.invoiceNumber||o.source}: suma proprie o găsește`,self.includes(o.id),true);});}
  console.log(failed?`\n${failed} FAIL`:'\nToate testele au trecut.');process.exit(failed?1:0);
})();

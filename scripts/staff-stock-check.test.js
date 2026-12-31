#!/usr/bin/env node
/* Test „Verificare stoc mic” din Staff (Update #787-#788 Admin / #451-#452 Staff) — funcțiile REALE din staff.html, bază simulată în memorie.
   Cerut direct: „pop-up pe Staff: avem produsul acesta? (cu poza) — Nu → 0; Da → 1/2/3 bucăți”, pentru „produsele setate de noi” din Admin. Rulează: node scripts/staff-stock-check.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','staff.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const grabConst=n=>{const i=src.indexOf('const '+n+'=');if(i<0)throw new Error('lipsește '+n);return src.slice(i,src.indexOf(';\n',i)+2);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};

const fns=['platformLabel','stockqReservedFor','staffStockQty','staffPendingPackedQty','staffSetStock','stockqParse','stockqBusyProductIds','stockqCandidates','loadStockCheck','saveStockCheck','stockqSnoozeRead','stockqSnoozed','stockqList','stockqClose','maybeShowStockQ','pollStockQ','renderStockQ','stockqAnswerOther','stockqAnswer','stockqLater','findProdus'];
const code=grabConst('STOCKQ_KEY')+grabConst('STOCKQ_LATER_OPTS')+'let STOCKQ={ask:{},p:{},log:[]},stockqBusy=false,stockqStep="ask",stockqId=null;\n'+fns.map(grabFn).join('\n')+
  ';return{stockqBusyProductIds,stockqCandidates,maybeShowStockQ,pollStockQ,renderStockQ,stockqAnswer,stockqAnswerOther,stockqLater,stockqSnoozed,stockqSnoozeRead,get stockqStep(){return stockqStep},set stockqStep(v){stockqStep=v},get stockqId(){return stockqId}}';
// partea din Admin (index.html)
const isrc=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const igrab=n=>{let i=isrc.indexOf('async function '+n+'(');if(i<0)i=isrc.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește în index '+n);let d=0,j=isrc.indexOf('{',isrc.indexOf(')',i));for(let k=j;k<isrc.length;k++){if(isrc[k]==='{')d++;else if(isrc[k]==='}'){d--;if(d===0)return isrc.slice(i,k+1);}}};
const acode="const PRODUCT_IMAGE_PLACEHOLDER='ph.svg',productImageUrls=new Map(),productImageVersion=p=>p.updatedAt||'';const SSQ_KEY='staff_stock_check';let SSQ={ask:{},p:{},log:[]},SSQ_LOADED=true,SMSG_HIST=[],SMSG_ERR='',smxFilter='all',editId=null;\n"+['productImageTag','ssqParse','ssqLoad','ssqSave','ssqAnswers','ssqThumb','ssqSearch','ssqAsk','ssqCancel','ssqWhen','ssqRender','smxSetFilter','smxHistItems','smxItemHtml','smxRenderHist','ssqProductLine'].map(igrab).join('\n')+';return{ssqAsk,ssqCancel,ssqRender,ssqSearch,smxSetFilter,ssqProductLine,set editId(v){editId=v},set SMSG_HIST(v){SMSG_HIST=v},get SSQ(){return SSQ}}';

async function main(){
  const db={produse:[],setari:{},act:[],cs:[]};
  const sb=async(m,url,body)=>{
    if(url.startsWith('produse?id=eq.')){const id=+url.match(/eq\.(\d+)/)[1],p=db.produse.find(x=>x.id===id);if(m==='GET')return p?[{...p}]:[];Object.assign(p,body);return[{...p}];}
    if(url.startsWith('setari_app?key=eq.')){const k=url.match(/eq\.([a-z_]+)/)[1];if(m==='GET')return k in db.setari?[{value:db.setari[k]}]:[];if(m==='PATCH'){if(!(k in db.setari))return[];db.setari[k]=body.value;return[{}];}}
    if(url==='setari_app'){db.setari[body.key]=body.value;return[body];}
    if(url.startsWith('platforma_comenzi?produs_id=eq.')){const id=+url.match(/eq\.(\d+)/)[1];return (db.pending||[]).filter(r=>r.produs_id===id);}
    if(url==='activitate_stoc'){db.act.push(body);return[body];}
    if(url==='comenzi_stoc'){db.cs.push(body);return[body];}
    throw new Error('url neașteptat '+m+' '+url);
  };
  const els={};const el=id=>els[id]||(els[id]={innerHTML:'',value:'',classList:{s:new Set(),add(c){this.s.add(c)},remove(c){this.s.delete(c)},contains(c){return this.s.has(c)}}});
  const store={};const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}};
  const document={getElementById:el,activeElement:null,hidden:false};
  const toasts=[];const ctx={sb,document,localStorage,showToast:t=>toasts.push(t),logActivity:()=>{},esc:s=>String(s),productCarouselHtml:p=>'<img data-p="'+p.id+'">',renderMain:()=>{},staffName:'Test',activeTab:'pack',PRODUSE:[],ORDERS:[]};
  const api=new Function(...Object.keys(ctx),code)(...Object.values(ctx));
  const P=(id,b,s,o={})=>({id,name:'Produs '+id,bought:b,sold:s,archived:false,...o});
  db.produse=[P(1,10,9),P(2,5,3),P(3,20,8),P(4,2,2),P(5,6,5,{archived:true}),P(7,8,7)];
  ctx.PRODUSE.push(...db.produse.map(p=>({...p})));
  ctx.ORDERS.push({finalized:false,platforma:'emag',comandaId:'1028087264',lines:[{produs_id:7,cantitate:1}]},{finalized:true,lines:[{produs_id:2}]});
  // Admin (aceeași bază)
  const actx={dbGet:p=>sb('GET',p),dbPatch:(p,b)=>sb('PATCH',p,b),dbPost:(t,b)=>sb('POST',t,b),P:ctx.PRODUSE,esc:s=>String(s),imgSrc:u=>u,qty:p=>Math.max(0,p.bought-p.sold),toast:()=>{},document};
  const adm=new Function(...Object.keys(actx),acode)(...Object.values(actx));

  console.log('\n— Admin alege produsele —');
  await new Promise(r=>setTimeout(r,2));await adm.ssqAsk(3);
  await new Promise(r=>setTimeout(r,2));await adm.ssqAsk(1);
  await new Promise(r=>setTimeout(r,2));await adm.ssqAsk(7);
  await new Promise(r=>setTimeout(r,2));await adm.ssqAsk(5);
  eq('întrebările sunt în setari_app.staff_stock_check.ask',Object.keys(JSON.parse(db.setari.staff_stock_check).ask).sort(),['1','3','5','7']);
  adm.ssqRender();eq('Admin: istoricul arată 4 întrebări în așteptare',[(el('smx-hist').innerHTML.match(/Așteaptă răspuns/g)||[]).length,el('smx-chips').innerHTML.includes('În așteptare <span>4</span>')],[4,true]);
  el('ssq-res').innerHTML='';adm.ssqSearch('produs 3');eq('căutarea arată „deja întrebat” pentru un produs cerut',el('ssq-res').innerHTML.includes('deja întrebat'),true);
  adm.ssqSearch('produs 2');eq('… și „Întreabă” pentru unul necerut',el('ssq-res').innerHTML.includes('📦 Întreabă'),true);
  eq('căutarea folosește poza lazy a produsului (data-product-image), nu un <img> cu lazy-product://',/data-product-image="\d+"/.test(el('ssq-res').innerHTML)&&!el('ssq-res').innerHTML.includes('lazy-product://'),true);

  console.log('\n— Cine e întrebat pe Staff —');
  const busy=api.stockqBusyProductIds(ctx.ORDERS);
  const st=JSON.parse(db.setari.staff_stock_check);
  eq('doar produsele cerute, în ordinea cererii, fără arhivate; 7 (în comandă neîmpachetată) e întrebat și el',api.stockqCandidates(ctx.PRODUSE,st).map(p=>p.id),[3,1,7]);
  eq('un produs necerut cu stoc 1-2 (2) NU e întrebat',api.stockqCandidates(ctx.PRODUSE,{ask:{},p:{}},busy).length,0);

  console.log('\n— Pop-up (apare singur, fără reîncărcare) —');
  await api.pollStockQ();
  eq('se deschide pe primul produs cerut (3)',[el('stockq-overlay').classList.contains('on'),api.stockqId],[true,3]);
  eq('poza, întrebarea, Nu/Da',['data-p="3"','Avem produsul acesta?','✗ Nu','✓ Da','Mai sunt 2 produse'].map(t=>el('stockq-body').innerHTML.includes(t)),[true,true,true,true,true]);

  console.log('\n— „Da” → alt număr —');
  api.stockqStep='qty';api.renderStockQ();
  eq('pasul 2: 1/2/3 + Alt număr',['>1<','>2<','>3<','Alt număr'].map(t=>el('stockq-body').innerHTML.includes(t)),[true,true,true,true]);
  el('stockq-other').value='0';api.stockqAnswerOther();
  eq('„Alt număr” 0 respins (pentru 0 e „Nu”)',[toasts.at(-1).includes('1 sau mai mare'),db.act.length],[true,0]);
  el('stockq-other').value='7';api.stockqAnswerOther();await new Promise(r=>setTimeout(r,20));
  const p3=db.produse.find(p=>p.id===3);
  eq('produs 3: 12 → 7 (sold +5)',[p3.bought-p3.sold,db.act.at(-1).tip,db.act.at(-1).qty,db.act.at(-1).sursa],[7,'out',5,'Verificare stoc Staff']);
  let s2=JSON.parse(db.setari.staff_stock_check);
  eq('răspunsul trece din ask în p, cu stocul de dinainte',[!!s2.ask[3],s2.p[3].q,s2.p[3].before,s2.p[3].asked],[false,7,12,true]);
  eq('trece singur la produsul 1',api.stockqId,1);

  console.log('\n— „Nu” → 0 —');
  await api.stockqAnswer(0);
  const p1=db.produse.find(p=>p.id===1);
  eq('produs 1: stoc 0',p1.bought-p1.sold,0);
  eq('urmează 7, cu avertismentul comenzii neîmpachetate',[api.stockqId,el('stockq-body').innerHTML.includes('eMAG #1028087264'),el('stockq-body').innerHTML.includes('Numără FĂRĂ ea')],[7,true,true]);
  await api.stockqAnswer(0);
  eq('nu mai e nimic de întrebat → închis',el('stockq-overlay').classList.contains('on'),false);
  await adm.ssqCancel(5);
  adm.ssqRender();const h=el('smx-hist').innerHTML;
  eq('Admin: nimic în așteptare; răspunsurile Da 7 buc. (12 → 7) și Nu rămân în istoric',[h.includes('Așteaptă răspuns'),h.includes('✓ Da · 7 buc.'),h.includes('stoc 12 → <b>7</b> în fișă'),h.includes('✗ Nu · stoc 0')],[false,true,true,true]);
  eq('răspunsurile sunt păstrate în log, cu momentul întrebării',[adm.SSQ.log.length,adm.SSQ.log.every(x=>x.askedAt)],[3,true]);
  eq('Staff marchează mișcarea la 0 cu „· stoc 0” (rând roșu în notificări)',db.act.some(a=>a.tip==='out'&&/· stoc 0$/.test(a.sursa)),true);
  adm.smxSetFilter('msg');eq('filtrul „Mesaje” ascunde verificările',el('smx-hist').innerHTML.includes('Verificare stoc'),false);
  adm.SMSG_HIST=[{tip:'task',text:'Mută cutiile',created_at:new Date().toISOString(),rezolvat:false}];adm.smxSetFilter('all');
  eq('mesajele și verificările stau în același istoric',[el('smx-hist').innerHTML.includes('Mută cutiile'),el('smx-hist').innerHTML.includes('Verificare stoc')],[true,true]);
  adm.editId=1;adm.ssqProductLine(1);await new Promise(r=>setTimeout(r,5));
  eq('fișa produsului arată ultima verificare',el('ssq-last').innerHTML.includes('Ultima verificare Staff: <b>Nu, stoc 0</b>'),true);

  console.log('\n— „Da, 1/2/3” + vânzare între timp —');
  await adm.ssqAsk(2);db.produse.find(p=>p.id===2).sold=4;   // ERP local 2, real 1
  await api.pollStockQ();eq('produs 2 întrebat',api.stockqId,2);
  const n=db.act.length;await api.stockqAnswer(1);
  eq('„Da, 1” pe stocul real 1 → nimic scris, copia locală actualizată',[db.act.length-n,ctx.PRODUSE.find(p=>p.id===2).sold],[0,4]);

  console.log('\n— Mai târziu —');
  await adm.ssqAsk(4);ctx.PRODUSE.find(p=>p.id===4).bought=3;
  el('msg-overlay').classList.add('on');await api.pollStockQ();
  eq('nu se deschide peste mesajele de la Admin',el('stockq-overlay').classList.contains('on'),false);
  el('msg-overlay').classList.remove('on');await api.pollStockQ();
  eq('se deschide când ecranul e liber',api.stockqId,4);
  api.stockqLater();await api.pollStockQ();
  eq('„Mai târziu” → nu se redeschide în 3 ore',el('stockq-overlay').classList.contains('on'),false);
  await new Promise(r=>setTimeout(r,5));await adm.ssqAsk(2);await api.pollStockQ();
  eq('… dar o întrebare NOUĂ de la Admin se arată oricum',[el('stockq-overlay').classList.contains('on'),api.stockqId],[true,4]);
  console.log('\n— #461: „Mai târziu” cu durată la alegere —');
  eq('4 butoane: 10 min · 30 min · 1 oră · 3 ore',(el('stockq-body').innerHTML.match(/stockqLater\((\d+)\)/g)||[]),['stockqLater(10)','stockqLater(30)','stockqLater(60)','stockqLater(180)']);
  {const t0=Date.now();api.stockqLater(10);const [u,f]=String(ctx.localStorage.getItem('sm6_staff_stockq_snooze')).split('|').map(Number);
   eq('10 min → amânat ~10 minute, cu mesajul potrivit',[Math.round((u-t0)/60000),f>=t0,toasts[toasts.length-1]],[10,true,'Te întreb din nou peste 10 min']);
   eq('în cele 10 min nu se redeschide',api.stockqSnoozed(),true);
   ctx.localStorage.setItem('sm6_staff_stockq_snooze',String(Date.now()-1));eq('după expirare se poate redeschide',api.stockqSnoozed(),false);
   {const u=Date.now()+3600000;ctx.localStorage.setItem('sm6_staff_stockq_snooze',String(u));const r=api.stockqSnoozeRead();eq('formatul vechi (doar „până”): începutul = până − 3 ore',[r.until,r.from],[u,u-3*3600000]);}
   api.stockqLater();eq('fără durată → 3 ore, ca înainte',toasts[toasts.length-1],'Te întreb din nou peste 3 ore');}

  console.log('\n— Notificări: stoc 0 diferit —');
  {const P2=[{id:1,bought:5,sold:5},{id:2,bought:5,sold:2},{id:3,bought:4,sold:4}],now=Date.now(),t=m=>new Date(now-m*60000).toISOString();
   const ACT=[{ts:t(1),tip:'out',name:'A',qty:2,sursa:'Editare',productId:1,seen:true},{ts:t(2),tip:'out',name:'B',qty:1,sursa:'Vânzare',productId:2,seen:true},
     {ts:t(3),tip:'out',name:'C',qty:1,sursa:'Verificare stoc Staff · stoc 0',productId:3,seen:false},{ts:t(4),tip:'out',name:'A',qty:1,sursa:'Vânzare',productId:1,seen:true},{ts:t(5),tip:'in',name:'B',qty:3,sursa:'Factură',productId:2,seen:true}];
   const nctx={ACT,P:P2,qty:p=>Math.max(0,p.bought-p.sold),esc:s=>String(s),fmtQty:q=>String(q),REORDER:[],STAFF_ISSUES:[],AWB_ISSUES:[],FURNIZOR_ISSUES:[],currentMonthKey:()=>'x',document,notifIssueRowHtml:()=>'',notifAwbErrorRowHtml:()=>'',notifFurnizorRowHtml:()=>'',notifReorderRowHtml:()=>''};
   const n=new Function(...Object.keys(nctx),['notifLatestByProduct','notifIsZero','notifTime','notifDayLabel','notifSursa','notifRowHtml','notifSectionHtml','renderNotif'].map(igrab).join('\n')+';return{notifIsZero,renderNotif}')(...Object.values(nctx));
   eq('ultima ieșire care lasă produsul la 0 = stoc 0; ieșirea veche a aceluiași produs nu; vânzarea cu stoc rămas nu; „· stoc 0” de la Staff da',ACT.map(a=>n.notifIsZero(a)),[true,false,true,false,false]);
   el('notif-badge').style={};n.renderNotif();const h=el('notif-list').innerHTML;
   eq('banda „Ajunse la stoc 0” cu 2 produse, rânduri roșii, sursa fără marcaj, mișcări pe zile',[h.includes('Ajunse la stoc 0'),(h.match(/class="notif-row nf-mv notif-zero/g)||[]).length,h.includes('Verificare stoc Staff · stoc 0'),h.includes('nf-day first">Azi')],[true,2,false,true]);
   eq('cifra „la stoc 0” sus + badge-ul numără doar ce e nou',[h.includes('<b>2</b>la stoc 0'),el('notif-badge').textContent],[true,1]);}

  console.log('\n— #466: împachetate încă nescăzute —');
  {const d2={p:{id:9,name:'X',bought:10,sold:4},pend:[{produs_id:9,cantitate:1}],cs:[]};
   const sb2=async(m,url,body)=>{if(url.startsWith('produse?id=eq.9')){if(m==='GET')return[{...d2.p}];Object.assign(d2.p,body);return[{...d2.p}];}
     if(url.startsWith('platforma_comenzi?produs_id=eq.9')){if(!/impachetat=eq\.true&efecte_aplicate=eq\.false&anulata=eq\.false/.test(url))throw new Error('filtru');return d2.pend;}
     if(url==='comenzi_stoc'){d2.cs.push(body);return[body];}if(url==='activitate_stoc')return[body];throw new Error('url '+url);};
   const f=new Function('sb','logActivity','staffName',grabFn('staffPendingPackedQty')+grabFn('staffSetStock')+';return staffSetStock;')(sb2,()=>{},'T');
   const p={id:9,name:'X'};await f(p,3,'Verificare stoc Staff');
   eq('raft 3 + 1 împachetat nescăzut → ERP 4',d2.p.bought-d2.p.sold,4);
   eq('istoricul păstrează numărat + în așteptare',[d2.cs[0].details[0].counted,d2.cs[0].details[0].pendingPacked,d2.cs[0].details[0].stockAfter],[3,1,4]);
   d2.pend=[];await f(p,4,'Verificare stoc Staff');eq('fără comenzi în așteptare → ERP = numărat',d2.p.bought-d2.p.sold,4);
   const g=new Function('sb',grabFn('staffPendingPackedQty')+';return staffPendingPackedQty;')(async()=>{throw new Error('net')});
   eq('citire eșuată → 0 (comportamentul vechi)',await g(9),0);}

  console.log('\n— Legături —');
  eq('saveStaffStock folosește aceeași scriere',/staffSetStock\(p,target,'Raport stoc Staff'\)/.test(grabFn('saveStaffStock')),true);
  eq('overlay-ul Staff + secțiunea Admin + butonul din fișă există',[/id="stockq-overlay"/.test(src),/id="smx-hist"/.test(isrc),/onclick="ssqAskFromProduct\(\)"/.test(isrc),/\n  ssqOpen\(\);/.test(isrc)],[true,true,true,true]);

  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
}
main().catch(e=>{console.error(e);process.exit(1);});

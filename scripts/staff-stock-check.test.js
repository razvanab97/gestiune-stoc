#!/usr/bin/env node
/* Test „Verificare stoc mic” din Staff (Update #787 Admin / #451 Staff) — funcțiile REALE din staff.html, bază simulată în memorie.
   Cerut direct: „pop-up pe Staff: avem produsul acesta? (cu poza) — Nu și stoc 1-2 → 0; Da → 1/2/3 bucăți”. Rulează: node scripts/staff-stock-check.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','staff.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const grabConst=n=>{const i=src.indexOf('const '+n+'=');if(i<0)throw new Error('lipsește '+n);return src.slice(i,src.indexOf(';\n',i)+2);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};

const fns=['staffStockQty','staffSetStock','stockqBusyProductIds','stockqCandidates','loadStockCheck','saveStockCheck','stockqSnoozed','stockqList','stockqClose','maybeShowStockQ','renderStockQ','stockqAnswer','stockqLater','findProdus'];
const code=grabConst('STOCKQ_KEY')+'let STOCKQ={},stockqBusy=false,stockqStep="ask",stockqId=null;\n'+fns.map(grabFn).join('\n')+
  ';return{staffStockQty,staffSetStock,stockqBusyProductIds,stockqCandidates,loadStockCheck,maybeShowStockQ,renderStockQ,stockqAnswer,stockqLater,get stockqStep(){return stockqStep},set stockqStep(v){stockqStep=v},get stockqId(){return stockqId},get STOCKQ(){return STOCKQ}}';

async function main(){
  // bază simulată
  const db={produse:[],setari:{},act:[],cs:[]};
  const sb=async(m,url,body)=>{
    let r;
    if(url.startsWith('produse?id=eq.')){const id=+url.match(/eq\.(\d+)/)[1],p=db.produse.find(x=>x.id===id);if(m==='GET')return p?[{...p}]:[];Object.assign(p,body);return[{...p}];}
    if(url.startsWith('setari_app?key=eq.')){const k=url.match(/eq\.([a-z_]+)/)[1];if(m==='GET')return k in db.setari?[{value:db.setari[k]}]:[];if(m==='PATCH'){if(!(k in db.setari))return[];db.setari[k]=body.value;return[{}];}}
    if(url==='setari_app'){db.setari[body.key]=body.value;return[body];}
    if(url==='activitate_stoc'){db.act.push(body);return[body];}
    if(url==='comenzi_stoc'){db.cs.push(body);return[body];}
    throw new Error('url neașteptat '+m+' '+url);
  };
  const els={};const el=id=>els[id]||(els[id]={innerHTML:'',classList:{s:new Set(),add(c){this.s.add(c)},remove(c){this.s.delete(c)},contains(c){return this.s.has(c)}}});
  const store={};const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}};
  const document={getElementById:el,activeElement:null};
  const toasts=[];const ctx={sb,document,localStorage,showToast:t=>toasts.push(t),logActivity:()=>{},esc:s=>String(s),productCarouselHtml:p=>'<img data-p="'+p.id+'">',renderMain:()=>{},staffName:'Test',activeTab:'pack',PRODUSE:[],ORDERS:[]};
  const api=new Function(...Object.keys(ctx),code)(...Object.values(ctx));
  const P=(id,b,s,o={})=>({id,name:'Produs '+id,bought:b,sold:s,archived:false,...o});
  db.produse=[P(1,10,9),P(2,5,3),P(3,4,1),P(4,2,2),P(5,6,5,{archived:true}),P(6,3,1),P(7,8,7)];
  ctx.PRODUSE.push(...db.produse.map(p=>({...p})));
  // produsul 7 e într-o comandă neîmpachetată; produsul 6 doar într-una finalizată
  ctx.ORDERS.push({finalized:false,lines:[{produs_id:7}]},{finalized:true,lines:[{produs_id:6}]});

  console.log('\n— Cine e întrebat —');
  const busy=api.stockqBusyProductIds(ctx.ORDERS);
  eq('produsele din comenzi neîmpachetate sunt ocupate (doar 7)',[...busy],[7]);
  eq('stoc 1-2, activ, nu în coadă; sortat după stoc apoi nume',api.stockqCandidates(ctx.PRODUSE,{},busy).map(p=>p.id),[1,2,6]);
  const now=Date.now();
  eq('confirmat recent cu același stoc → nu mai e întrebat',api.stockqCandidates(ctx.PRODUSE,{1:{q:1,at:new Date(now-86400000).toISOString()}},busy,now).map(p=>p.id),[2,6]);
  eq('confirmat dar stocul s-a schimbat → întrebat iar',api.stockqCandidates(ctx.PRODUSE,{1:{q:2,at:new Date(now).toISOString()}},busy,now).map(p=>p.id),[1,2,6]);
  eq('confirmat acum peste 30 de zile → întrebat iar',api.stockqCandidates(ctx.PRODUSE,{1:{q:1,at:new Date(now-31*86400000).toISOString()}},busy,now).map(p=>p.id),[1,2,6]);

  console.log('\n— Pop-up —');
  api.maybeShowStockQ();
  eq('se deschide singur pe primul produs',[el('stockq-overlay').classList.contains('on'),api.stockqId],[true,1]);
  eq('afișează poza, întrebarea și „Nu/Da”',['data-p="1"','Avem produsul acesta?','✗ Nu','✓ Da','Mai sunt 2 produse'].map(t=>el('stockq-body').innerHTML.includes(t)),[true,true,true,true,true]);

  console.log('\n— „Nu” → stoc 0 —');
  await api.stockqAnswer(0);
  const p1=db.produse.find(p=>p.id===1);
  eq('produs 1: stoc 0 (sold 9 → 10, bought neatins)',[p1.bought,p1.sold],[10,10]);
  eq('mișcare „out” 1 buc. cu sursa Verificare stoc Staff',db.act.at(-1),{tip:'out',product_id:1,product_name:'Produs 1',qty:1,sursa:'Verificare stoc Staff'});
  eq('răspuns salvat în setari_app.staff_stock_check',JSON.parse(db.setari.staff_stock_check).p[1].q,0);
  eq('trece singur la următorul produs (2)',[api.stockqId,el('stockq-overlay').classList.contains('on')],[2,true]);

  console.log('\n— „Da” → 1/2/3 —');
  api.stockqStep='qty';api.renderStockQ();
  eq('pasul 2 arată 1/2/3',['Câte bucăți avem?','>1<','>2<','>3<','← Înapoi'].map(t=>el('stockq-body').innerHTML.includes(t)),[true,true,true,true,true]);
  await api.stockqAnswer(3);
  const p2=db.produse.find(p=>p.id===2);
  eq('produs 2: stoc 2 → 3 (bought +1, sold neatins)',[p2.bought,p2.sold,p2.bought-p2.sold],[6,3,3]);
  eq('mișcare „in” 1 buc.',[db.act.at(-1).tip,db.act.at(-1).qty],['in',1]);
  eq('după răspuns, pasul revine la „Avem produsul?” pe produsul 6',[api.stockqStep,api.stockqId],['ask',6]);
  const before=db.act.length;
  await api.stockqAnswer(2);
  eq('„Da, 2” când ERP arată deja 2 → nimic scris în stoc, doar confirmarea',[db.act.length-before,JSON.parse(db.setari.staff_stock_check).p[6].q],[0,2]);
  eq('nu mai e nimic de întrebat → pop-up închis',el('stockq-overlay').classList.contains('on'),false);

  console.log('\n— Vânzare între timp (recitire înainte de scriere) —');
  ctx.PRODUSE.find(p=>p.id===3).sold=2; db.produse.find(p=>p.id===3).sold=2;   // ERP 2
  db.produse.find(p=>p.id===3).sold=3;                                         // altcineva a vândut 1 între timp (ERP real 1)
  api.maybeShowStockQ();eq('produs 3 întrebat',api.stockqId,3);
  await api.stockqAnswer(1);
  const p3=db.produse.find(p=>p.id===3);
  eq('„Da, 1” pe stocul real 1 → nimic de scris (vânzarea nu e anulată)',[p3.bought,p3.sold],[4,3]);

  console.log('\n— Mai târziu / alte ferestre —');
  ctx.PRODUSE.find(p=>p.id===4).bought=3;   // apare un produs nou cu stoc 1
  el('msg-overlay').classList.add('on');api.maybeShowStockQ();
  eq('nu se deschide peste mesajele de la Admin',el('stockq-overlay').classList.contains('on'),false);
  el('msg-overlay').classList.remove('on');api.maybeShowStockQ();
  eq('se deschide când ecranul e liber',[el('stockq-overlay').classList.contains('on'),api.stockqId],[true,4]);
  api.stockqLater();
  eq('„Mai târziu” închide și amână 3 ore',[el('stockq-overlay').classList.contains('on'),Math.round((+store.sm6_staff_stockq_snooze-Date.now())/3600000)],[false,3]);
  api.maybeShowStockQ();
  eq('în timpul amânării nu se redeschide',el('stockq-overlay').classList.contains('on'),false);

  console.log('\n— Raport stoc folosește aceeași scriere —');
  eq('saveStaffStock apelează staffSetStock cu sursa „Raport stoc Staff”',/staffSetStock\(p,target,'Raport stoc Staff'\)/.test(grabFn('saveStaffStock')),true);
  eq('overlay-ul există în HTML',/id="stockq-overlay"/.test(src)&&/id="stockq-body"/.test(src),true);

  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
}
main().catch(e=>{console.error(e);process.exit(1);});

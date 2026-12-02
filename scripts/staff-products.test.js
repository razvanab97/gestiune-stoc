#!/usr/bin/env node
/* Test „🧮 Produse” din Staff (Update #790 Admin / #454 Staff) — funcțiile REALE din staff.html.
   Cerut direct: centralizator pe produsele din Staff, „când a fost împachetat unul, să se facă −1, −2, −3… și să rămână câte mai trebuiesc”.
   Rulează: node scripts/staff-products.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','staff.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const ctx={ORDERS:[],PRODUSE:[{id:1,name:'Rola haine',bought:10,sold:4,img:''},{id:2,name:'Covor',bought:3,sold:3,img:''}],prodTabFilter:'todo',prodTabOpen:null,prodTabLastAt:0,esc:s=>String(s),imgSrc:u=>u};
const els={};const document={getElementById:id=>els[id]||(els[id]={textContent:'',style:{}})};
const code='let prodTabFilter="todo",prodTabOpen=null,prodTabLastAt=0;'+['platformLabel','staffStockQty','findProdus','productsCentral','renderProductsTab','renderProductsBadge'].map(grabFn).join('\n')+';return{productsCentral,renderProductsTab,renderProductsBadge,setF:f=>prodTabFilter=f}';
const api=new Function('ORDERS','PRODUSE','esc','imgSrc','document',code)(ctx.ORDERS,ctx.PRODUSE,ctx.esc,ctx.imgSrc,document);
const O=(key,lines,o={})=>({key,platforma:'emag',comandaId:key,clientNume:'Client '+key,awb:'A'+key,finalized:false,waiting:false,oldDone:false,lines,...o});
const L=(pid,n,o={})=>({produs_id:pid,produs_nume:pid?'X':o.nume,cantitate:n,...o});
ctx.ORDERS.push(
  O('1',[L(1,1)]),O('2',[L(1,2)]),O('3',[L(1,1),L(2,1)]),O('4',[L(1,1)]),
  O('5',[L(null,1,{nume:'Labubu'})]),
  O('6',[L(1,5)],{waiting:true}),        // În așteptare → nu se numără
  O('7',[L(1,9)],{oldDone:true,finalized:true}),  // finalizată în altă zi → nu se numără
  O('8',[L(2,1)],{awb:''}),               // fără AWB → se numără
);
let r=api.productsCentral(ctx.ORDERS);
const rola=()=>api.productsCentral(ctx.ORDERS).list.find(x=>x.produsId===1);
eq('Rola: 5 buc. în 4 comenzi, 0 gata',[rola().n,rola().ready,rola().orders.length],[5,0,4]);
eq('produs neasociat numărat după denumire',r.list.some(x=>x.name==='Labubu'&&x.n===1),true);
eq('Covor: include comanda fără AWB',r.list.find(x=>x.produsId===2).n,2);
eq('„În așteptare” doar ca total separat, cele vechi deloc',[r.waitingN,r.tot.n],[5,8]);
console.log('\n— Împachetare: −1, −2, −3 —');
ctx.ORDERS[0].finalized=true;eq('după o comandă de 1 buc.: mai trebuie 4',rola().n-rola().ready,4);
ctx.ORDERS[1].finalized=true;eq('după comanda de 2 buc.: mai trebuie 2',rola().n-rola().ready,2);
ctx.ORDERS[2].lines[0].impachetat=true;eq('linie bifată individual într-o comandă cu 2 produse: mai trebuie 1',rola().n-rola().ready,1);
const host={innerHTML:''};api.renderProductsTab(host);
eq('cardul arată „1 mai trebuie · din 5” și „−4 împachetate”',[host.innerHTML.includes('<b>1</b><small>mai trebuie · din 5</small>'),host.innerHTML.includes('−4 împachetate')],[true,true]);
ctx.ORDERS[3].finalized=true;eq('ultima: 0',rola().n-rola().ready,0);
api.renderProductsTab(host);eq('Rola iese din „Mai trebuie” (rămân Covor, Labubu)',host.innerHTML.includes('Rola haine'),false);
api.setF('done');api.renderProductsTab(host);eq('… și apare la „Gata” cu ✓ toate 5 gata',host.innerHTML.includes('toate 5 gata'),true);
api.renderProductsBadge();eq('bulina tab-ului = produse rămase (2)',els['products-badge'].textContent,2);
api.setF('all');api.renderProductsTab(host);
{const h=host.innerHTML,iR=h.indexOf('Rola haine'),iC=h.indexOf('>Covor<');
eq('„Toate”: cifra mare = bucăți azi (Rola 5, Covor 2), antet total',[h.includes('<b class="tot">5</b><small>buc. azi</small>'),h.includes('<b class="tot">2</b>'),h.includes('8 buc. în 3 produse')],[true,true,true]);
eq('„Toate”: ordonat după bucăți — Rola (5) înaintea Covorului (2), chiar dacă Rola e gata',iR>=0&&iC>iR,true);
eq('„Toate”: produsul gata nu e estompat și arată „✓ toate gata”; Covor arată „2 mai trebuie”',[h.includes('pc-item done'),h.includes('✓ toate gata'),h.includes('2 mai trebuie')],[false,true,true]);}
eq('tab-ul e legat în HTML și în renderMain',[/data-tab="products"/.test(src),/activeTab==='products'\)renderProductsTab\(host\)/.test(src)],[true,true]);
console.log('\n— #456 Căutare după codul din numele fișierului etichetei (FAN) —');
{const cp=src.slice(src.indexOf('const COURIER_PICKUP='),src.indexOf(';\n',src.indexOf('const COURIER_PICKUP='))+2);
 const S=new Function('findProdus',cp+['sFold','sDigits','platformLabel','awbsOfLines','orderSearchIndex','searchTokens','tokenScore','matchDetailOrder','courierCounts','courierGroupOf'].map(grabFn).join('\n')+';return{matchDetailOrder,courierCounts}')(()=>null);
 const mk=()=>({comandaId:'584187419',clientNume:'oana balan',awb:'7000188833090',awbCourier:'FAN Courier',platforma:'emag',finalized:false,lines:[{awb:'7000188833090',awb_extra:[],awb_source_file:'039_584187419_eMAG_Courier_7000188833090001B8123.pdf'}]});
 eq('găsit după ultimele 4 cifre de pe etichetă (8123)',S.matchDetailOrder(mk(),'8123').score>0,true);
 eq('găsit după codul complet scanat',S.matchDetailOrder(mk(),'7000188833090001B8123').score>0,true);
 eq('găsit în continuare după AWB-ul de bază',S.matchDetailOrder(mk(),'7000188833090').score>=95,true);
 eq('Sameday cu spații: găsit după cifrele fără spații',S.matchDetailOrder({comandaId:'1137684774',awb:'67833 5131736 00001 36 03752',lines:[{awb:'67833 5131736 00001 36 03752',awb_source_file:'066_1137684774_Sameday_678335131736000013603752.pdf'}]},'678335131736000013603752').score>0,true);
 eq('codul din fișier NU se numără ca colet în plus la curieri',S.courierCounts([mk()])['FAN Courier'].n,1);}
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);

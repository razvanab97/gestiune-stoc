#!/usr/bin/env node
/* Test Staff #462 / Admin #883: „🗑 Comandă încărcată greșit — scoate-o din împachetare”. Funcțiile REALE din staff.html
   (computeOrders, removeWrongOrder, wrongOrderChanges, wrongOrderBtnHtml, undoAction, patchLine), bază simulată în memorie.
   Rulează: node scripts/staff-wrong-order.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','staff.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);if(src.slice(i-6,i)==='async ')i-=6;let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const T0='2026-12-17T08:00:00.000Z';
function world(opts={}){
  const env=new Function('__opts',`
    const DB=[];let confirmAns=__opts.confirm!==false,confirms=[],toasts=[],acts=[],failAt=__opts.failAt||0,nPatch=0;
    let COMENZI=[
      {id:1,platforma:'emag',comanda_id:'A1',produs_id:10,produs_nume:'Cutie',cantitate:1,staff_trimis_at:'${T0}',created_at:'${T0}',data:'2026-12-17',impachetat:false},
      {id:2,platforma:'emag',comanda_id:'A1',produs_id:11,produs_nume:'Raft',cantitate:2,staff_trimis_at:'${T0}',created_at:'${T0}',data:'2026-12-17',impachetat:false},
      {id:3,platforma:'trendyol',comanda_id:'B2',produs_id:12,produs_nume:'Cană',cantitate:1,staff_trimis_at:'${T0}',created_at:'${T0}',data:'2026-12-17',impachetat:false}];
    let JURNAL=[{id:50,data:'2026-12-16',product_id:99,product_name:'Lampă',qty:1,staff_trimis_at:'${T0}',created_at:'${T0}',impachetat:false}];
    let ORDERS=[],curKey=null,activeTab='pack',lineBusy={},sheetCtx=null,pendingUndo=null,lastWaitingIdx=-1;
    async function sb(m,p,b){nPatch++;if(failAt&&nPatch===failAt)throw new Error('rețea');DB.push([m,p,JSON.stringify(b)]);return[];}
    function confirm(m){confirms.push(m);return confirmAns;} function showToast(m){toasts.push(m);} function hideToast(){}
    function logActivity(a,l,d){acts.push(a);} function renderMain(){} function closeSheet(){sheetCtx=null;}
    function esc(s){return String(s??'');}
    function setTimeout(){return 0;} function clearTimeout(){}
    const window={scrollY:0,scrollTo(){}};const document={getElementById(){return null}};function requestAnimationFrame(f){f();}
    function finishOrders(){ORDERS.forEach(o=>{o.finalized=o.lines.every(l=>l.impachetat);o.waiting=false;o.awaitingAwb=false;o.awb='';});}
    function packQueue(){return ORDERS.filter(o=>!o.finalized&&!o.waiting&&!o.awaitingAwb);}
    function waitingQueue(){return ORDERS.filter(o=>o.waiting);}
    function advanceAfterAction(){}
    function lineKey(l){return l._table+'_'+l.id;}
    function findLineByKey(lk){return ORDERS.flatMap(o=>o.lines).find(l=>lineKey(l)===lk)||null;}
    ${(()=>{let c=grab('computeOrders');const i=c.indexOf('  const coveredByPlatform');const j=c.indexOf('\n  });',c.indexOf('JURNAL.forEach'))+6;   // doar gruparea (restul — sortare/stări — nu contează aici)
      return c.slice(0,j)+'\n  ORDERS=Object.values(groups);finishOrders();\n}';})()}
    ${['patchLine','scheduleUndo','undoAction','wrongOrderChanges','removeWrongOrder','wrongOrderBtnHtml'].map(grab).join('\n')}
    computeOrders();
    return{computeOrders,removeWrongOrder,wrongOrderBtnHtml,undoAction,get ORDERS(){return ORDERS},get COMENZI(){return COMENZI},get JURNAL(){return JURNAL},DB,confirms,toasts,acts,
      get pendingUndo(){return pendingUndo},set sheetCtx(v){sheetCtx=v},set curKey(v){curKey=v},get curKey(){return curKey}};`);
  return env(opts);
}
(async()=>{
  const keyA='platforma:emag:A1',keyB='platforma:trendyol:B2';
  {const W=world();
   eq('la început: 3 comenzi în coadă (A1 cu 2 produse, B2, vânzarea directă)',W.ORDERS.map(o=>o.key).sort(),['j50',keyA,keyB].sort());
   W.sheetCtx={orderKey:keyA};
   eq('butonul apare în fereastra de probleme, cu numărul de produse',/Comandă încărcată greșit — scoate-o din împachetare \(toate cele 2 produse\)/.test(W.wrongOrderBtnHtml()),true);
   W.curKey=keyA;await W.removeWrongOrder(keyA);
   eq('cere confirmare, cu produsele comenzii',[W.confirms.length,/Cutie — 1 buc\.[\s\S]*Raft — 2 buc\./.test(W.confirms[0]||'')],[1,true]);
   eq('A1 iese din coadă pe loc; B2 și vânzarea directă rămân',W.ORDERS.map(o=>o.key).sort(),['j50',keyB].sort());
   eq('în bază: DOAR staff_trimis_at=null pe ambele linii (fără DELETE, fără impachetat, fără stoc)',W.DB.map(d=>d.join(' ')),['PATCH platforma_comenzi?id=eq.1 {"staff_trimis_at":null}','PATCH platforma_comenzi?id=eq.2 {"staff_trimis_at":null}']);
   eq('jurnal de activitate + „Anulează” 10s',[W.acts.includes('comanda_scoasa_incarcata_gresit'),/Scoasă din împachetare/.test(W.toasts.join('|')),!!W.pendingUndo],[true,true,true]);
   eq('pe card: trece pe comanda următoare',W.curKey,keyB);
   await W.undoAction();
   eq('„Anulează”: comanda revine în coadă fără reîncărcare (rândul sursă restaurat)',[W.ORDERS.some(o=>o.key===keyA),W.COMENZI.filter(o=>o.comanda_id==='A1').map(o=>o.staff_trimis_at)],[true,[T0,T0]]);
   eq('… și în bază data trimiterii e pusă la loc',W.DB.slice(-2).map(d=>d[2]),[JSON.stringify({staff_trimis_at:T0}),JSON.stringify({staff_trimis_at:T0})]);}
  {const W=world();await W.removeWrongOrder('j50');
   eq('vânzare directă (Jurnal): iese din coadă, PATCH pe jurnal',[W.ORDERS.some(o=>o.key==='j50'),W.DB.map(d=>d[1])],[false,['jurnal?id=eq.50']]);
   await W.undoAction();eq('… Anulează o readuce',W.ORDERS.some(o=>o.key==='j50'),true);}
  {const W=world({confirm:false});await W.removeWrongOrder(keyB);
   eq('confirmare refuzată → nimic nu se schimbă',[W.DB.length,W.ORDERS.length],[0,3]);}
  {const W=world({failAt:2});await W.removeWrongOrder(keyA);
   eq('eroare la a doua linie → prima e pusă la loc, comanda rămâne întreagă în coadă',[W.ORDERS.find(o=>o.key===keyA)?.lines.length,W.COMENZI.filter(o=>o.comanda_id==='A1').every(o=>o.staff_trimis_at===T0)],[2,true]);}
  {const W=world();W.ORDERS.find(o=>o.key===keyB).finalized=true;W.sheetCtx={orderKey:keyB};
   eq('comandă deja finalizată: fără buton și fără acțiune',[W.wrongOrderBtnHtml(),await W.removeWrongOrder(keyB).then(()=>W.DB.length)],['',0]);}
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
  process.exit(failed?1:0);
})();

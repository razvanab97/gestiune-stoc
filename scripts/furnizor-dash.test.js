// Test pentru „📥 Comenzi furnizor — pe drum” (Update #797): vederea „Pe produs” pune drumurile în paralel + total.
// Rulare: node scripts/furnizor-dash.test.js   (opțional --real furnizor.json produse.json — instantaneu din bază)
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}};
const fns=['esc','fmtQty','parseQtyVal','qty','furnizorDeadlineInfo','furnizorGroupKey','furnizorHasInvoice','productImageTag','fzdSetView','fzdKeyArg','fzdRest','fzdDateShort','fzdDeadline','fzdGroups','fzdThumb','fzdArrivalBtn','fzdToggleOrders','fzdDemandReady','fzdDemand','fzdCover','fzdCoverHtml','fzdProducts','fzdProductHtml','fzdOrderLabel','fzdFacturiBtns','fzdDelBtn','fzdSupplierHtml','fzdOrderHtml','renderFurnizorDashboardCard'];
let fails=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)fails++;console.log((ok?'OK  ':'FAIL')+' '+n+(ok?'':` — primit ${JSON.stringify(a)}, așteptat ${JSON.stringify(b)}`));};
function make(P,F,DEM){
  const host={innerHTML:'',set smoothHTML(v){this.innerHTML=String(v);},get smoothHTML(){return this.innerHTML;}};
  const code='const FURNIZOR_NOT_INVOICE_RE=/^(clipboard-|screenshot|screen shot|captur)/i,PRODUCT_IMAGE_PLACEHOLDER="ph.svg",productImageUrls=new Map(),productImageVersion=p=>"",FMTQTY_CACHE=new Map();let FZD_VIEW="prod";const FZD_STATE={liber:["◇","Fără comenzi deschise"],ok:["✓","Comenzile au stoc acum"],drum:["⏳","Acoperite după sosire"],lipsa:["⚠","Nu ajunge nici după sosire"]};let FZD_OPEN=new Set();\n'
    +fns.map(grab).join('\n')+';return{render:renderFurnizorDashboardCard,fzdProducts,fzdGroups,fzdDemand,toggle:fzdToggleOrders,setView:fzdSetView}';
  const localStorage={setItem(){},getItem(){return null}};
  const document={getElementById:id=>id==='dash-furnizor-list'?host:null};
  const sbReady=!!DEM,BACKLOG_SRC_LOADED=!!DEM,pcxDemandByProduct=()=>new Map(Object.entries(DEM||{}).map(([k,v])=>[+k,v])),pcomPlatLabel=x=>x==='trendyol'?'Trendyol':'eMAG',pclDateLabel=t=>{const m=String(t||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+'.'+m[2]:'';};
  const api=new Function('P','FURNIZOR_ADMIN','document','localStorage','sbReady','BACKLOG_SRC_LOADED','pcxDemandByProduct','pcomPlatLabel','pclDateLabel',code)(P,F,document,localStorage,sbReady,BACKLOG_SRC_LOADED,pcxDemandByProduct,pcomPlatLabel,pclDateLabel);
  return{api,host};
}
const now=Date.now(),iso=d=>new Date(now-d*86400000).toISOString();
const P=[{id:1,name:'Flexor antebrat',sku:'FX1',bought:15,sold:4},{id:2,name:'Rolă haine',sku:'',bought:0,sold:0}];
const F=[
  {id:10,furnizor:'Verk',comanda_ref:'A1',produs_id:1,titlu_extern:'Flexor',cantitate_comandata:20,cantitate_sosita:0,created_at:iso(2),facturi:[{url:'x.pdf',name:'f.pdf'}]},
  {id:11,furnizor:'Verk',comanda_ref:'A1',produs_id:2,titlu_extern:'Rola',cantitate_comandata:5,cantitate_sosita:0,created_at:iso(2),facturi:[{url:'x.pdf',name:'f.pdf'}]},
  {id:12,furnizor:'Temu',comanda_ref:'B7',produs_id:1,titlu_extern:'Flexor',cantitate_comandata:10,cantitate_sosita:3,created_at:iso(1),facturi:[]},
  {id:13,furnizor:'Ali',comanda_ref:"C'9",produs_id:null,titlu_extern:'Cutie necunoscută',cantitate_comandata:4,cantitate_sosita:0,created_at:iso(9),facturi:[]}
];
const {api,host}=make(P,F);
const prods=api.fzdProducts(api.fzdGroups(),null);
eq('3 produse (2 asociate + 1 neasociat)',prods.length,3);
eq('produsul cu 2 drumuri e primul',[prods[0].name,prods[0].ships.length],['Flexor antebrat',2]);
eq('total pe drum = 20 + (10−3)',prods[0].total,27);
eq('drumurile în ordinea adăugării (Verk, apoi Temu)',prods[0].ships.map(s=>s.g.furnizor),['Verk','Temu']);
api.render();const h=host.innerHTML;
eq('poza produsului (data-product-image) + placeholder la neasociat',[/data-product-image="1"/.test(h),/fzd-img[^"]* ph"/.test(h)],[true,true]);
eq('Drum 1 + Drum 2 în paralel, cu „+” între ele',['Drum 1','Drum 2','fzd-plus'].every(x=>h.includes(x)),true);
eq('total 27 și stoc după sosire 11+27=38',h.includes('27 <small>buc.</small>')&&h.includes('<b>38</b>'),true);
eq('termen depășit marcat la comanda de 9 zile',h.includes('termen depășit'),true);
eq('produsul cu un singur drum = rând compact, grupat separat',[(h.match(/fzd-prod one/g)||[]).length,h.includes('Pe mai multe drumuri'),h.includes('fzd-sup-h')],[2,true,true]);
eq('statistici: 3 comenzi, 3 produse, 36 buc.',['<b>3</b><span>comenzi','<b>3</b><span>produse','<b>36</b><span>buc. pe drum'].every(x=>h.includes(x)),true);
api.setView('order');const ho=host.innerHTML;
eq('vederea „Pe comandă”: 3 carduri cu miniaturi și butoanele vechi',[(ho.match(/class="fzd-order[ "]/g)||[]).length,ho.includes('fzd-chip-img'),ho.includes('deleteFurnizorOrderGroup'),ho.includes('Vezi factura')],[3,true,true,true]);
eq('ghilimeaua din cheie e escapată în onclick',ho.includes("C\\'9"),true);
const e2=make(P,[]);e2.api.render();eq('fără comenzi: mesajul de gol',e2.host.innerHTML.includes('Nicio comandă în așteptare'),true);

// ── #798: cererea din comenzile asociate + acoperirea ──
{
  const Pd=[{id:1,name:'A',bought:2,sold:0},{id:2,name:'B',bought:0,sold:0},{id:3,name:'C',bought:5,sold:0},{id:4,name:'D',bought:0,sold:0}];
  const Fd=[1,2,3,4].map(i=>({id:100+i,furnizor:'Maxi',comanda_ref:'',produs_id:i,titlu_extern:'x',cantitate_comandata:4,cantitate_sosita:0,created_at:iso(1),facturi:[]}));
  const o=(id,q,tip='cerut')=>({pl:'emag',id,ts:'2026-12-01T10:00',q,tip});
  // A: stoc 2, drum 4, cer 5 → acoperite după sosire, rămân 1 · B: stoc 0, drum 4, cer 6 (2 comenzi + stoc zero) → lipsesc 2 · C: stoc 5, cer 3 → ok · D: fără comenzi
  const DEM={1:{cerut:5,staff:0,orders:[o('11',5)]},2:{cerut:4,staff:2,orders:[o('21',3),o('22',1),o('23',2,'staff')]},3:{cerut:3,staff:0,orders:[o('31',3)]}};
  const w=make(Pd,Fd,DEM),dem=w.api.fzdDemand(),pr=w.api.fzdProducts(w.api.fzdGroups(),dem),by=Object.fromEntries(pr.map(x=>[x.name,x.cov]));
  eq('stări: A drum · B lipsă · C ok · D liber',[by.A.state,by.B.state,by.C.state,by.D.state],['drum','lipsa','ok','liber']);
  eq('B: cerut 6 (inclusiv stoc zero din Staff), lipsesc 2, 3 comenzi',[by.B.need,by.B.lipsa,by.B.nOrd],[6,2,3]);
  eq('A: rămân libere 1 după sosire',by.A.free,1);
  eq('ordinea: lipsa → drum → ok → liber',pr.map(x=>x.name),['B','A','C','D']);
  w.api.render();const h=w.host.innerHTML;
  eq('panou: 14 buc. cerute, 1 lipsește 2 buc.',[h.includes('<b>14</b><span>buc. cerute în comenzi'),h.includes('lipsesc 2 buc.')],[true,true]);
  eq('bara are marcajul cererii și segmentul de lipsă la B',[/class="need"/.test(h),/<i class="m"/.test(h)],[true,true]);
  eq('butonul comenzilor: „6 buc. în 3 comenzi”',h.includes('6 buc. în 3 comenzi'),true);
  w.api.toggle('p2');const h2=w.host.innerHTML;
  eq('deschis: comenzile cu link, inclusiv „stoc zero în Staff”',[h2.includes("goToPcomIssue('21')"),h2.includes('stoc zero în Staff')],[true,true]);
  w.api.setView('order');eq('Pe comandă: 3 produse cu comenzi deschise marcate',[(w.host.innerHTML.match(/fzd-chip dem/g)||[]).length,w.host.innerHTML.includes('3 cu comenzi deschise')],[3,true]);
  const wl=make(Pd,Fd,null);wl.api.render();eq('fără sursele încărcate: „se încarcă”, nu un număr greșit',[wl.host.innerHTML.includes('se încarcă'),/buc\. cerute/.test(wl.host.innerHTML)],[true,false]);
}
const ri=process.argv.indexOf('--real');
if(ri>0){
  const rf=JSON.parse(fs.readFileSync(process.argv[ri+1],'utf8')),rp=JSON.parse(fs.readFileSync(process.argv[ri+2],'utf8')).map(r=>({id:r.id,name:r.name,sku:r.sku||'',bought:r.bought||0,sold:r.sold||0}));
  const r=make(rp,rf);r.api.render();r.api.setView('prod');
  const pr=r.api.fzdProducts(r.api.fzdGroups(),null);
  console.log(`\nREAL: ${rf.length} linii, ${r.api.fzdGroups().length} comenzi, ${pr.length} produse, ${pr.filter(x=>x.ships.length>1).length} cu mai multe drumuri`);
  pr.filter(x=>x.ships.length>1).forEach(x=>console.log('  ·',x.name,'→',x.ships.map(s=>`${s.g.furnizor}#${s.g.comandaRef||'-'}: ${s.rest}`).join(' + '),'= total',x.total));
  eq('REAL: totalul = suma resturilor pe linii',pr.reduce((t,x)=>t+x.total,0),rf.reduce((t,x)=>t+Math.max(0,(+x.cantitate_comandata||0)-(+x.cantitate_sosita||0)),0));
  eq('REAL: randarea nu conține „undefined”/„NaN”',/undefined|NaN/.test(r.host.innerHTML),false);
}
console.log(fails?`\n${fails} teste au picat.`:'\nToate testele au trecut.');process.exit(fails?1:0);

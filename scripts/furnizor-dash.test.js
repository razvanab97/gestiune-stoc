// Test pentru „📥 Comenzi furnizor — pe drum” (Update #797): vederea „Pe produs” pune drumurile în paralel + total.
// Rulare: node scripts/furnizor-dash.test.js   (opțional --real furnizor.json produse.json — instantaneu din bază)
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}};
const fns=['esc','fmtQty','parseQtyVal','qty','furnizorDeadlineInfo','furnizorGroupKey','furnizorHasInvoice','productImageTag','fzdSetView','fzdKeyArg','fzdRest','fzdDateShort','fzdDeadline','fzdGroups','fzdThumb','fzdArrivalBtn','fzdProducts','fzdProductHtml','fzdOrderHtml','renderFurnizorDashboardCard'];
let fails=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)fails++;console.log((ok?'OK  ':'FAIL')+' '+n+(ok?'':` — primit ${JSON.stringify(a)}, așteptat ${JSON.stringify(b)}`));};
function make(P,F){
  const host={innerHTML:''};
  const code='const FURNIZOR_NOT_INVOICE_RE=/^(clipboard-|screenshot|screen shot|captur)/i,PRODUCT_IMAGE_PLACEHOLDER="ph.svg",productImageUrls=new Map(),productImageVersion=p=>"",FMTQTY_CACHE=new Map();let FZD_VIEW="prod";\n'
    +fns.map(grab).join('\n')+';return{render:renderFurnizorDashboardCard,fzdProducts,fzdGroups,setView:fzdSetView}';
  const localStorage={setItem(){},getItem(){return null}};
  const document={getElementById:id=>id==='dash-furnizor-list'?host:null};
  const api=new Function('P','FURNIZOR_ADMIN','document','localStorage',code)(P,F,document,localStorage);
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
const prods=api.fzdProducts(api.fzdGroups());
eq('3 produse (2 asociate + 1 neasociat)',prods.length,3);
eq('produsul cu 2 drumuri e primul',[prods[0].name,prods[0].ships.length],['Flexor antebrat',2]);
eq('total pe drum = 20 + (10−3)',prods[0].total,27);
eq('drumurile în ordinea adăugării (Verk, apoi Temu)',prods[0].ships.map(s=>s.g.furnizor),['Verk','Temu']);
api.render();const h=host.innerHTML;
eq('poza produsului (data-product-image) + placeholder la neasociat',[/data-product-image="1"/.test(h),/fzd-img[^"]* ph"/.test(h)],[true,true]);
eq('Drum 1 + Drum 2 în paralel, cu „+” între ele',['Drum 1','Drum 2','fzd-plus'].every(x=>h.includes(x)),true);
eq('total 27 și stoc după sosire 11+27=38',h.includes('27 <small>buc.</small>')&&h.includes('<b>38</b>'),true);
eq('termen depășit marcat la comanda de 9 zile',h.includes('termen depășit'),true);
eq('produsul cu un singur drum = rând compact, grupat separat',[(h.match(/fzd-prod one/g)||[]).length,h.includes('Pe mai multe drumuri'),h.includes('Pe un singur drum')],[2,true,true]);
eq('statistici: 3 comenzi, 3 produse, 36 buc.',['<b>3</b> comenzi','<b>3</b> produse','<b>36</b> buc. pe drum'].every(x=>h.includes(x)),true);
api.setView('order');const ho=host.innerHTML;
eq('vederea „Pe comandă”: 3 carduri cu miniaturi și butoanele vechi',[(ho.match(/class="fzd-order[ "]/g)||[]).length,ho.includes('fzd-chip-img'),ho.includes('deleteFurnizorOrderGroup'),ho.includes('Vezi factura')],[3,true,true,true]);
eq('ghilimeaua din cheie e escapată în onclick',ho.includes("C\\'9"),true);
const e2=make(P,[]);e2.api.render();eq('fără comenzi: mesajul de gol',e2.host.innerHTML.includes('Nicio comandă în așteptare'),true);
const ri=process.argv.indexOf('--real');
if(ri>0){
  const rf=JSON.parse(fs.readFileSync(process.argv[ri+1],'utf8')),rp=JSON.parse(fs.readFileSync(process.argv[ri+2],'utf8')).map(r=>({id:r.id,name:r.name,sku:r.sku||'',bought:r.bought||0,sold:r.sold||0}));
  const r=make(rp,rf);r.api.render();r.api.setView('prod');
  const pr=r.api.fzdProducts(r.api.fzdGroups());
  console.log(`\nREAL: ${rf.length} linii, ${r.api.fzdGroups().length} comenzi, ${pr.length} produse, ${pr.filter(x=>x.ships.length>1).length} cu mai multe drumuri`);
  pr.filter(x=>x.ships.length>1).forEach(x=>console.log('  ·',x.name,'→',x.ships.map(s=>`${s.g.furnizor}#${s.g.comandaRef||'-'}: ${s.rest}`).join(' + '),'= total',x.total));
  eq('REAL: totalul = suma resturilor pe linii',pr.reduce((t,x)=>t+x.total,0),rf.reduce((t,x)=>t+Math.max(0,(+x.cantitate_comandata||0)-(+x.cantitate_sosita||0)),0));
  eq('REAL: randarea nu conține „undefined”/„NaN”',/undefined|NaN/.test(r.host.innerHTML),false);
}
console.log(fails?`\n${fails} teste au picat.`:'\nToate testele au trecut.');process.exit(fails?1:0);

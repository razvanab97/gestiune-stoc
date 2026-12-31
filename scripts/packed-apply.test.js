#!/usr/bin/env node
/* Test „Aplicare după bază” (Update #795): comenzile împachetate și confirmate în Staff, dar neaplicate (efecte_aplicate=false),
   se aplică din baza de date, chiar dacă nu mai sunt în previzualizarea importului — o singură dată, oricâte click-uri.
   Funcțiile REALE din index.html, bază simulată în memorie. Rulează: node scripts/packed-apply.test.js [--real rows.json prods.json] */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const grabLine=pfx=>{const i=src.indexOf(pfx);if(i<0)throw new Error('lipsește '+pfx);return src.slice(i,src.indexOf('\n',i)+1);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const fns=['pcxMktOf','pcxMktOn','pcxInMkt','pcxLineInMkt','pcxMktLabel','pcxPackedSplitMkt','pcxRenderMkt','pcomPackedPendingFilter','pcomPackedSplit','pcomLoadPackedPending','pcomPackedMatchesLine','pcomPackedRowForLine','pcomApplyRowRpc','pcomApplyPackedRows','pcomPackedConfirmText','pcomApplyPackedPending','renderPcxPackedPending','applyPcomImport','stockClampSold'];
const code=grabLine('const PCX_MKTS=')+grabLine('let pcxMkt=')+grabLine('const PCOM_PACKED_RECENT_MS')+grabLine('let PCOM_PACKED=')+grabLine('let PCOM_RPC_OK=')+fns.map(grabFn).join('\n')+
  ';return{pcomPackedSplit,pcomApplyPackedPending,applyPcomImport,pcomPackedRowForLine,pcomLoadPackedPending,renderPcxPackedPending,get PCOM_PACKED(){return PCOM_PACKED},get pcImpParsed(){return pcImpParsed},set pcImpParsed(v){pcImpParsed=v}}';

function makeEnv(rows,prods){
  const db={rows:rows.map(r=>({...r})),prods:prods.map(p=>({...p})),moves:[],jurnal:[]};
  const P=db.prods.map(p=>({...p}));
  const els={};const el=id=>els[id]||(els[id]={innerHTML:'',set smoothHTML(v){this.innerHTML=String(v);},get smoothHTML(){return this.innerHTML;},style:{},dataset:{},disabled:true,classList:{contains:()=>false}});
  const ctx={
    USE_PCOM_REDESIGN:true,sbReady:true,P,TS:{},pcomRecentApplies:{},pcImpPlatforma:'emag',pcImpParsed:[],pcomApplyInFlight:false,
    document:{getElementById:el},confirmAnswers:[],
    dbGet:async url=>{const pm=url.match(/^produse\?id=eq\.(\d+)&select=bought,sold$/);if(pm){const p=db.prods.find(x=>x.id===+pm[1]);return p?[{bought:p.bought,sold:p.sold}]:[];}
      if(!url.startsWith('platforma_comenzi?impachetat=eq.true'))throw new Error('url '+url);return db.rows.filter(r=>r.impachetat===true&&r.staff_finalizat_at&&r.efecte_aplicate===false&&r.anulata===false&&r.staff_blocked===false&&r.produs_id!=null).map(r=>({...r}));},
    dbPatch:async(url,body)=>{
      let m=url.match(/^platforma_comenzi\?id=eq\.(\d+)&efecte_aplicate=eq\.false$/);
      if(m){const r=db.rows.find(x=>x.id===+m[1]);if(!r||r.efecte_aplicate!==false)return[];Object.assign(r,body);return[{...r}];}
      m=url.match(/^produse\?id=eq\.(\d+)$/);if(m){const p=db.prods.find(x=>x.id===+m[1]);Object.assign(p,body);return[{...p}];}
      throw new Error('patch '+url);
    },
    rpcMode:'missing',applyJurnalEntryLocal:(ds,p,q)=>{db.jurnalLocal=(db.jurnalLocal||0)+q;},
    sb:async(m,url,body)=>{
      if(url!=='rpc/stoc_aplica_rand')throw new Error('sb '+url);
      if(ctx.rpcMode==='missing')throw new Error('{"code":"PGRST202","message":"Could not find the function public.stoc_aplica_rand"}');
      const r=db.rows.find(x=>x.id===body.p_id);if(!r||r.efecte_aplicate!==false||r.impachetat!==true||r.anulata===true||r.produs_id==null)return false;
      r.efecte_aplicate=true;const p=db.prods.find(x=>x.id===r.produs_id);if(p){p.sold=Math.min(p.bought,p.sold+(Number(r.cantitate)||0));db.rpcMoves=(db.rpcMoves||0)+1;}return true;
    },
    logMove:async(tip,name,q,sursa,pid)=>{db.moves.push({tip,q,pid,sursa});},saveTodaySale:async()=>{},saveJurnalEntry:async(p,q)=>{db.jurnal.push({id:p.id,q});},
    pcomRowById:()=>null,pcomPlatLabel:p=>p==='trendyol'?'Trendyol':p==='vinted'?'Vinted':'eMAG',td:()=>'2026-12-02',fmtQty:q=>String(q),esc:s=>String(s),ssqWhen:t=>String(t||''),
    parseQtyVal:v=>Number(v)||0,toast:()=>{},showLoading:()=>{},hideLoading:()=>{},savePcomImportState:()=>{},
    renderPcomImportPreview:()=>{},renderPcomImportHistory:()=>{},renderTable:()=>{},renderToday:()=>{},renderDashboard:()=>{},renderRecentAppliesCard:()=>{},
    applyPcomImportPreview:async()=>{ctx.previewCalls++;},previewCalls:0,
  };
  ctx.confirm=()=>{ctx.confirms=(ctx.confirms||0)+1;return ctx.confirmAnswers.length?ctx.confirmAnswers.shift():true;};
  const api=new Function(...Object.keys(ctx),code)(...Object.values(ctx));
  return{db,ctx,api,el,P};
}
const stock=(db,id)=>{const p=db.prods.find(x=>x.id===id);return p.bought-p.sold;};

async function main(){
  const now=Date.parse('2026-12-02T15:00:00Z');const realNow=Date.now;Date.now=()=>now;
  const R=(id,o)=>({id,platforma:'emag',comanda_id:String(1000+id),pnk:'PNK'+id,produs_id:1,produs_nume:'Prod',cantitate:1,data:'2026-12-01',impachetat:true,impachetat_at:'2026-12-02T10:00:00Z',staff_finalizat_at:'2026-12-02T10:00:00Z',efecte_aplicate:false,anulata:false,staff_blocked:false,fara_stoc:false,...o});
  const prods=[{id:1,name:'Prod 1',bought:10,sold:2},{id:2,name:'Prod 2',bought:1,sold:1},{id:3,name:'Prod 3',bought:5,sold:0}];
  const rows=[R(1),R(2,{produs_id:3,cantitate:2}),R(3,{produs_id:2,fara_stoc:true}),R(4,{impachetat_at:'2026-11-20T12:00:00Z'}),R(5,{data:'2026-01-02'}),R(6,{produs_id:99}),
    R(7,{efecte_aplicate:true}),R(8,{anulata:true}),R(9,{staff_blocked:true}),R(10,{impachetat:false}),R(11,{staff_finalizat_at:null})];

  console.log('— Împărțirea —');
  {const {api,P}=makeEnv(rows,prods);const sp=api.pcomPackedSplit(rows,P,now);
   eq('ready = împachetate în ultimele 7 zile (inclusiv „fără stoc”)',sp.ready.map(x=>x.r.id),[1,2,3]);
   eq('old = împachetate mai demult',sp.old.map(x=>x.r.id),[4]);
   eq('review = comandă din ianuarie / produs lipsă',sp.review.map(x=>[x.r.id,/comanda e din 02\.01\.2026/.test(x.why)||x.why]),[[5,true],[6,'produsul nu mai e în listă']]);}

  console.log('\n— „Aplică import” fără nimic în previzualizare —');
  {const {db,ctx,api}=makeEnv(rows,prods);
   ctx.pcImpParsed;api.pcImpParsed=[{platforma:'emag',comandaId:'1001',pnk:'PNK1',produsId:1,_remoteGone:1},{platforma:'emag',comandaId:'5555',produsId:1}];
   eq('linia din import cu AWB emis e recunoscută ca „de aplicat” (după citirea bazei)',await api.pcomLoadPackedPending(true).then(()=>!!api.pcomPackedRowForLine(api.pcImpParsed[0])),true);
   await api.applyPcomImport();
   eq('se aplică doar cele 3 recente, fără să mai treacă prin previzualizare',[db.rows.filter(r=>r.efecte_aplicate===true&&r.id<7).map(r=>r.id),ctx.previewCalls],[[1,2,3],0]);
   eq('stoc: Prod1 8→7, Prod3 5→3, Prod2 (fără stoc) rămâne 0, nu -1',[stock(db,1),stock(db,3),stock(db,2)],[7,3,0]);
   eq('mișcare + Jurnal pentru fiecare',[db.moves.length,db.jurnal.length,db.moves.some(m=>/era marcată fără stoc/.test(m.sursa))],[3,3,true]);
   eq('linia din previzualizare a comenzii aplicate dispare, cealaltă rămâne',api.pcImpParsed.map(x=>x.comandaId),['5555']);
   const before=JSON.stringify(db.prods);await api.applyPcomImport();await api.pcomApplyPackedPending('ready');
   eq('al doilea și al treilea click nu schimbă nimic',[JSON.stringify(db.prods)===before,db.moves.length],[true,3]);
   eq('rămân doar cele vechi + de verificat, nimic „ready”',api.pcomPackedSplit(api.PCOM_PACKED.rows,ctx.P,now).ready.length,0);
   ctx.confirmAnswers.push(false);await api.pcomApplyPackedPending('old');
   eq('„Aplică și pe cele vechi” anulat → neatins',db.rows.find(r=>r.id===4).efecte_aplicate,false);
   await api.pcomApplyPackedPending('old');eq('… confirmat → aplicat',[db.rows.find(r=>r.id===4).efecte_aplicate,stock(db,1)],[true,6]);
   await api.pcomApplyPackedPending(5);eq('cea „de verificat” se aplică doar individual, la cerere',[db.rows.find(r=>r.id===5).efecte_aplicate,stock(db,1)],[true,5]);
   eq('produsul lipsă nu se atinge niciodată',db.rows.find(r=>r.id===6).efecte_aplicate,false);}

  console.log('\n— Două tab-uri în același timp —');
  {const A=makeEnv(rows,prods),B=makeEnv([],prods);B.db.rows=A.db.rows;B.db.prods=A.db.prods;
   await Promise.all([A.api.pcomApplyPackedPending('ready'),B.api.pcomApplyPackedPending('ready')]);
   eq('marcarea condiționată: fiecare linie scade stocul o singură dată',[A.db.moves.length+B.db.moves.length,stock(A.db,1),stock(A.db,3)],[3,7,3]);}

  console.log('\n— Fără fereastră de confirmare la „Aplică import” (#882) —');
  {const {db,ctx,api}=makeEnv(rows,prods);ctx.confirmAnswers.push(false);await api.applyPcomImport();
   eq('„Aplică import” nu mai întreabă: cele 3 recente se aplică direct (un „Nu” rămas în coadă nu e consumat)',[db.rows.filter(r=>r.efecte_aplicate===true&&r.id<7).map(r=>r.id),ctx.confirmAnswers.length],[[1,2,3],1]);
   ctx.confirmAnswers.length=0;ctx.confirmAnswers.push(false);await api.pcomApplyPackedPending('old');
   eq('… dar cele vechi (buton separat) cer în continuare confirmare',db.rows.find(r=>r.id===4).efecte_aplicate,false);}

  console.log('\n— Banda din pagină —');
  {const {api,el}=makeEnv(rows,prods);await api.pcomLoadPackedPending(true);const h=el('pcx-packed-pending').innerHTML;
   eq('arată 3 de aplicat, 1 veche, 2 de verificat',[h.includes('🧾 3 linii'),h.includes('Aplică acum (3)'),h.includes('⏳ 1 mai vechi'),h.includes('🔎 2 de verificat')],[true,true,true,true]);
   eq('butonul „Aplică import” devine activ chiar fără previzualizare',el('pcx-apply-btn').disabled,false);}

  console.log('\n— Marketplace ales (#815) —');
  {const mrows=[R(1),R(2,{platforma:'trendyol',comanda_id:'T2'}),R(3,{platforma:'vinted',comanda_id:'V3'})];
   const {db,api,el}=makeEnv(mrows,prods);
   await api.pcomApplyPackedPending('ready');
   eq('„Aplică acum” din bandă: DOAR marketplace-ul ales (eMAG)',db.rows.filter(r=>r.efecte_aplicate===true).map(r=>r.platforma),['emag']);
   const btns=el('pcx-mkt').innerHTML;
   eq('butoanele arată ce mai e de aplicat pe celelalte',[btns.includes('data-mkt="trendyol"'),/Trendyol[\s\S]*?🧾 1 de aplicat/.test(btns),/Vinted &amp; OLX|Vinted & OLX/.test(btns)],[true,true,true]);
   await api.applyPcomImport();
   eq('#882: „Aplică import” de pe eMAG aplică împachetatele de pe TOATE marketplace-urile',db.rows.filter(r=>r.efecte_aplicate===true).map(r=>r.platforma).sort(),['emag','trendyol','vinted']);}

  const ri=process.argv.indexOf('--real');
  if(ri>0){console.log('\n— Date reale —');
    const rr=JSON.parse(fs.readFileSync(process.argv[ri+1],'utf8')),pp=JSON.parse(fs.readFileSync(process.argv[ri+2],'utf8'));
    const {db,api,P}=makeEnv(rr,pp);const sp=api.pcomPackedSplit(rr,P,now);
    console.log(`     ready ${sp.ready.length} · old ${sp.old.length} · review ${sp.review.length}: ${sp.review.map(x=>x.r.comanda_id+' ('+x.why+')').join('; ')}`);
    const today=rr.filter(r=>String(r.impachetat_at).startsWith('2026-12-02')).length;
    await api.pcomApplyPackedPending('ready');
    const left=db.rows.filter(r=>r.efecte_aplicate===false&&String(r.impachetat_at).startsWith('2026-12-02')).map(r=>r.comanda_id);
    eq(`din ${today} de azi rămâne doar comanda din ianuarie`,left,['472248795']);
    const want={};sp.ready.forEach(({r})=>{want[r.produs_id]=(want[r.produs_id]||0)+Number(r.cantitate);});
    eq('stocul scade exact cu cantitățile (sau până la 0)',Object.entries(want).every(([id,q])=>{const a=pp.find(p=>p.id===+id),b=db.prods.find(p=>p.id===+id);return b.sold-a.sold===Math.min(q,Math.max(0,a.bought-a.sold));}),true);
    const n=db.moves.length;await api.pcomApplyPackedPending('ready');eq('a doua rulare nu schimbă nimic',db.moves.length,n);}
  console.log('\n— #898: funcția din bază (stoc_aplica_rand) —');
  {const rows=[{id:3001,platforma:'emag',comanda_id:'A1',produs_id:1,cantitate:2,impachetat:true,staff_finalizat_at:'2026-12-02T08:00:00Z',impachetat_at:'2026-12-02T08:00:00Z',efecte_aplicate:false,anulata:false,staff_blocked:false,data:'2026-12-01'}];
    const prods=[{id:1,name:'Mousepad',bought:30,sold:10}];
    const {db,ctx,api,P}=makeEnv(rows,prods);ctx.rpcMode='db';
    P[0].sold=0;   // copia din memorie e veche (Staff a numărat între timp) — nu trebuie să suprascrie baza
    await api.pcomApplyPackedPending('ready',false);
    eq('stoc scăzut o dată, calculat din bază',stock(db,1),18);
    eq('fără mișcare dublă din Admin (o scrie funcția)',db.moves.length,0);
    eq('copia locală recitită din bază',P[0].sold,12);
    await api.pcomApplyPackedPending('ready',false);
    eq('a doua rulare nu mai scade',stock(db,1),18);
    eq('funcția a scăzut o singură dată',db.rpcMoves,1);}
  {const rows=[{id:3002,platforma:'emag',comanda_id:'A2',produs_id:1,cantitate:1,impachetat:true,staff_finalizat_at:'2026-12-02T08:00:00Z',impachetat_at:'2026-12-02T08:00:00Z',efecte_aplicate:false,anulata:false,staff_blocked:false,data:'2026-12-01'}];
    const {db,api,P}=makeEnv(rows,[{id:1,name:'Mousepad',bought:30,sold:10}]);
    P[0].sold=0;await api.pcomApplyPackedPending('ready',false);
    eq('fără funcție (SQL nerulat): fluxul vechi, dar sold recitit din bază',stock(db,1),19);}
  Date.now=realNow;
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
}
main().catch(e=>{console.error(e);process.exit(1);});

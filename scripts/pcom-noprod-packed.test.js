#!/usr/bin/env node
/* Update #900: comenzi împachetate fără produs (bandă roșie) + întrebarea „produs principal al anunțului / doar pentru comanda asta”.
   Funcțiile REALE din index.html, bază simulată în memorie. Rulează: node scripts/pcom-noprod-packed.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(!d)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const grabLine=pfx=>{const i=src.indexOf(pfx);if(i<0)throw new Error('lipsește '+pfx);return src.slice(i,src.indexOf('\n',i)+1);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const fns=['pcomLoadPackedNoProd','renderPcxPackedNoProd','pcomNoProdSearch','pcomNoProdPick','pcomFixCodeMappingsAfterPick','syncMapIsSet'];
const code=grabLine('let PCOM_NOPROD=')+fns.map(grabFn).join('\n')+';return{pcomLoadPackedNoProd,renderPcxPackedNoProd,pcomNoProdPick,pcomFixCodeMappingsAfterPick,get PCOM_NOPROD(){return PCOM_NOPROD}}';

function env(o={}){
  const db={rows:(o.rows||[]).map(r=>({...r})),maps:(o.maps||[]).map(m=>({...m})),posts:[],patches:[],applied:[]};
  const els={};const el=id=>els[id]||(els[id]={id,innerHTML:'',style:{},contains:()=>false});
  const P=o.P||[{id:1,name:'Mousepad 88x30',sku:'M1',bought:10,sold:2},{id:2,name:'Mousepad 90x40',sku:'M2',bought:5,sold:1}];
  const SYNCM=db.maps;
  const ctx={sbReady:true,P,SYNCM,document:{getElementById:el,activeElement:null},confirmAnswers:o.confirm||[],confirms:[],toasts:[],
    dbGet:async url=>{if(!url.startsWith('platforma_comenzi?impachetat=eq.true')||!/produs_id=is\.null/.test(url))throw new Error('get '+url);return db.rows.filter(r=>!r.produs_id).map(r=>({...r}));},
    dbPatch:async(url,body)=>{db.patches.push(url);let m=url.match(/^platforma_comenzi\?id=eq\.(\d+)&produs_id=is\.null$/);
      if(m){const r=db.rows.find(x=>x.id===+m[1]);if(!r||r.produs_id)return[];Object.assign(r,body);return[{...r}];}
      m=url.match(/^platforma_mapari\?id=eq\.(\d+)$/);if(m){const x=db.maps.find(y=>y.id===+m[1]);Object.assign(x,{produsId:body.produs_id??x.produsId,confirmat:body.confirmat??x.confirmat});return[];}
      throw new Error('patch '+url);},
    dbPost:async(t,b)=>{db.posts.push({t,b});return[{...b,id:900+db.posts.length}];},
    syncMapToDb:m=>({platforma:m.platforma,titlu_extern:m.titluExtern,id_extern:m.idExtern,produs_id:m.produsId,confirmat:m.confirmat}),
    dbToSyncMap:r=>({id:r.id,platforma:r.platforma,titluExtern:r.titlu_extern,idExtern:r.id_extern,produsId:r.produs_id,confirmat:r.confirmat}),
    syncMapComps:m=>m.componente||[],syncMapIndexReset:()=>{},
    pcomApplyPackedRows:async items=>{items.forEach(({r,p})=>db.applied.push({id:r.id,pid:p.id,produs_id:r.produs_id}));return{ok:items.length,skipped:0,failed:0};},
    pcomPlatLabel:p=>p==='trendyol'?'Trendyol':p==='vinted'?'Vinted':'eMAG',pcImpParsed:o.parsed||[],renderPcomImportPreview:()=>{},
    renderTable:()=>{},renderToday:()=>{},renderDashboard:()=>{},esc:s=>String(s),fmtQty:q=>String(q),qty:p=>p.bought-p.sold,
    smartFilter:(list,q)=>list.filter(p=>p.name.toLowerCase().includes(q.toLowerCase())),smartProdText:p=>p.name,
  };
  ctx.confirm=msg=>{ctx.confirms.push(msg);return ctx.confirmAnswers.length?ctx.confirmAnswers.shift():true;};
  ctx.toast=(m,t)=>ctx.toasts.push([m,t]);
  const api=new Function(...Object.keys(ctx),code)(...Object.values(ctx));
  return{db,ctx,api,el};
}
const row=(id,o={})=>({id,platforma:'emag',comanda_id:'C'+id,titlu_extern:'Mouse pad harta lumii XXL',cantitate:1,pnk:'PNK'+id,cod_produs:null,impachetat:true,staff_finalizat_at:'2026-12-31T10:00:00Z',efecte_aplicate:false,anulata:false,produs_id:null,...o});

(async()=>{
  console.log('— Banda —');
  {const {api,el}=env({rows:[row(1),row(2,{platforma:'trendyol',cantitate:2})]});await api.pcomLoadPackedNoProd();const h=el('pcx-packed-noprod').innerHTML;
   eq('arată 2 comenzi cu câmp de căutare',[el('pcx-packed-noprod').style.display,/2 comenzi împachetate fără produs/.test(h),(h.match(/pcx-np-pick/g)||[]).length],['',true,2]);}
  {const {api,el}=env({rows:[]});await api.pcomLoadPackedNoProd();eq('fără rânduri → ascunsă',el('pcx-packed-noprod').style.display,'none');}

  console.log('\n— Alegerea produsului —');
  {const {db,ctx,api}=env({rows:[row(1)],confirm:[true,true]});await api.pcomLoadPackedNoProd();await api.pcomNoProdPick(1,1);
   eq('produsul scris pe rând (doar dacă e încă gol)',db.rows[0].produs_id,1);
   eq('stoc scăzut imediat (o dată), pe produsul ales',db.applied,[{id:1,pid:1,produs_id:1}]);
   eq('rândul iese din bandă',api.PCOM_NOPROD.rows.length,0);
   eq('apoi întrebarea „produs principal”',/PRINCIPAL al acestui anunț/.test(ctx.confirms[1]||''),true);
   eq('„da” → asociere confirmată salvată pe PNK',db.posts.map(x=>[x.t,x.b.id_extern,x.b.produs_id,x.b.confirmat]),[['platforma_mapari','PNK1',1,true]]);}
  {const {db,ctx,api}=env({rows:[row(1)],confirm:[true,false]});await api.pcomLoadPackedNoProd();await api.pcomNoProdPick(1,2);
   eq('„doar pentru comanda asta” → stoc scăzut, fără asociere',[db.applied.length,db.posts.length],[1,0]);}
  {const {db,api}=env({rows:[row(1)],confirm:[false]});await api.pcomLoadPackedNoProd();await api.pcomNoProdPick(1,1);
   eq('confirmarea refuzată → nimic scris',[db.rows[0].produs_id,db.applied.length],[null,0]);}
  {const {db,api,ctx}=env({rows:[row(1)],confirm:[true]});await api.pcomLoadPackedNoProd();db.rows[0].produs_id=2;await api.pcomNoProdPick(1,1);
   eq('alt tab a pus deja produsul → nu se scade stocul',[db.applied.length,/alt tab/.test(ctx.toasts[0][0])],[0,true]);}

  console.log('\n— Întrebarea „principal / doar comanda asta” la alegere —');
  {const {db,ctx,api}=env({maps:[{id:5,platforma:'emag',idExtern:'PNK9',produsId:1,confirmat:true}]});
   await api.pcomFixCodeMappingsAfterPick({platforma:'emag',pnk:'PNK9',titluExtern:'x'},1);
   eq('asocierea deja e pe produsul ales → nu întreabă',[ctx.confirms.length,db.posts.length],[0,0]);}
  {const {db,ctx,api}=env({maps:[{id:5,platforma:'emag',idExtern:'PNK9',produsId:1,confirmat:true}],confirm:[false]});
   await api.pcomFixCodeMappingsAfterPick({platforma:'emag',pnk:'PNK9',titluExtern:'x'},2);
   eq('asociere pe alt produs + „doar comanda asta” → neschimbată',[/doar pentru comanda asta/.test(ctx.confirms[0]),db.maps[0].produsId],[true,1]);}
  {const {db,ctx,api}=env({maps:[{id:5,platforma:'emag',idExtern:'PNK9',produsId:1,confirmat:true}],confirm:[true]});
   await api.pcomFixCodeMappingsAfterPick({platforma:'emag',pnk:'PNK9',titluExtern:'x'},2);eq('„principal” → asocierea mutată',db.maps[0].produsId,2);}
  {const {db,ctx,api}=env({maps:[{id:6,platforma:'emag',idExtern:'PNK8',produsId:1,confirmat:true,componente:[{produsId:1,cantitate:1},{produsId:2,cantitate:1}]}]});
   await api.pcomFixCodeMappingsAfterPick({platforma:'emag',pnk:'PNK8',titluExtern:'x'},1);eq('set → nu întreabă, nu scrie',[ctx.confirms.length,db.posts.length],[0,0]);}
  {const {db,ctx,api}=env();await api.pcomFixCodeMappingsAfterPick({platforma:'vinted',pnk:'',titluExtern:'x'},1);eq('Vinted (fără coduri) → nimic',[ctx.confirms.length,db.posts.length],[0,0]);}
  {const {db,ctx,api}=env({maps:[{id:7,platforma:'emag',idExtern:'PNK7',produsId:1,confirmat:false}],confirm:[true]});
   await api.pcomFixCodeMappingsAfterPick({platforma:'emag',pnk:'PNK7',titluExtern:'x'},1);eq('asociere neconfirmată pe același produs + „da” → confirmată, fără rând nou',[db.maps[0].confirmat,db.posts.length],[true,0]);}

  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});

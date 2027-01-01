// Update #901: Inventar — stoc fizic = stoc din bază minus comenzile împachetate încă nescăzute.
const fs=require('fs'),path=require('path'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function fn(name){const i=src.indexOf((src.includes('async function '+name+'(')?'async function ':'function ')+name+'(');if(i<0)throw new Error('lipsă '+name);let d=0,j=src.indexOf('{',i);for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'){d--;if(!d)break;}}return src.slice(i,j+1);}
let dbCalls=[],dbRows=[],sbReady=true;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmtQty=n=>String(Math.round(n*100)/100);
async function dbGet(q){dbCalls.push(q);if(dbRows instanceof Error)throw dbRows;return dbRows;}
const code=src.match(/let INV_PACKED=\{[^\n]*\n/)[0]+['invPackedMap','invPackedQty','invLoadPacked','invStockStatus','invStockCellHtml'].map(fn).join('\n');
eval(code.replace('let INV_PACKED','var INV_PACKED'));
let ok=0;const t=(n,f)=>{f();ok++;console.log('✓',n);};
(async()=>{
  t('map însumează pe produs, ignoră fără produs/cantitate 0',()=>{
    const m=invPackedMap([{produs_id:5,cantitate:2},{produs_id:5,cantitate:1},{produs_id:7,cantitate:'3'},{produs_id:null,cantitate:4},{produs_id:8,cantitate:0}]);
    assert.deepStrictEqual(m,{'5':3,'7':3});
  });
  dbRows=[{produs_id:5,cantitate:2},{produs_id:9,cantitate:1}];
  let ch=await invLoadPacked(true);
  t('citire: filtrele corecte, select ușor',()=>{
    const q=dbCalls[0];
    ['impachetat=eq.true','staff_finalizat_at=not.is.null','efecte_aplicate=eq.false','anulata=eq.false','produs_id=not.is.null','select=produs_id,cantitate'].forEach(f=>assert(q.includes(f),f));
    assert(!q.includes('select=*'));assert.strictEqual(ch,true);
  });
  t('a doua citire în sub 60 s nu mai cere nimic',()=>{});
  ch=await invLoadPacked();assert.strictEqual(dbCalls.length,1);assert.strictEqual(ch,false);
  dbRows=[{produs_id:5,cantitate:2},{produs_id:9,cantitate:1}];ch=await invLoadPacked(true);
  t('aceleași rânduri → fără schimbare (fără redesenare)',()=>assert.strictEqual(ch,false));
  t('celula: fără împachetate = doar numărul',()=>assert.strictEqual(invStockCellHtml({id:1},4),'4'));
  t('celula: 6 în bază, 2 împachetate → 4 + „📦 −2 împachetat”',()=>{
    const h=invStockCellHtml({id:5},6);assert(/>4<\/span>/.test(h));assert(h.includes('📦 −2<br>împachetat'));assert(h.includes('Stoc în bază 6'));
  });
  t('starea pe stocul fizic: 1 în bază − 1 împachetat = Epuizat',()=>{assert.strictEqual(invStockStatus({minQty:0},1-invPackedQty(9)),'out');assert.strictEqual(invStockStatus({minQty:2},2),'low');assert.strictEqual(invStockStatus({minQty:2},3),'ok');});
  dbRows=new Error('rețea');ch=await invLoadPacked(true);
  t('eroare la citire → păstrează harta veche, fără excepție',()=>{assert.strictEqual(ch,false);assert.strictEqual(invPackedQty(5),2);});
  sbReady=false;const n=dbCalls.length;await invLoadPacked(true);
  t('offline → nu citește',()=>assert.strictEqual(dbCalls.length,n));
  t('renderTable folosește celula și starea fizică',()=>{const r=fn('renderTable');assert(r.includes('invStockCellHtml(p,q2)'));assert(r.includes('invStockStatus(p,q2-invPackedQty(p.id))'));});
  t('live refresh + goPage încarcă doar cu Inventarul deschis',()=>{assert(/activeId==='stoc'&&await invLoadPacked\(\)/.test(fn('liveRefreshProducts')));assert(/id==='stoc'\)invLoadPacked\(\)/.test(fn('goPage')));});
  console.log(`\n${ok} verificări OK`);
})().catch(e=>{console.error('✗',e);process.exit(1);});

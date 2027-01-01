// Update #902 / Staff #468: zone, etichete QR pe bucată, Scanner.
const fs=require('fs'),path=require('path'),assert=require('assert');
const R=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const idx=R('index.html'),scn=R('scanner.html'),stf=R('staff.html'),vj=JSON.parse(R('vercel.json'));
function fn(src,name){const k=(src.includes('async function '+name+'(')?'async function ':'function ')+name+'(';const i=src.indexOf(k);if(i<0)throw new Error('lipsă '+name);let d=0,j=src.indexOf('{',i);for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'){d--;if(!d)break;}}return src.slice(i,j+1);}
const block=(src,start)=>{const i=src.indexOf(start);const j=src.indexOf('];',i);return src.slice(i,j+2);};
let ok=0;const t=(n,f)=>{f();ok++;console.log('✓',n);};
const zI=block(idx,'const STOC_ZONES=['),zS=block(scn,'const STOC_ZONES=[');
t('STOC_ZONES identic în index.html și scanner.html',()=>assert.strictEqual(zI,zS));
const STOC_ZONES=eval(zI.replace('const STOC_ZONES=','(').replace(/;$/,')'));
const STD=eval(idx.match(/const STD_CATS=(\[[^\]]*\])/)[1]);
t('fiecare categorie standard are exact o zonă',()=>{STD.forEach(c=>assert.strictEqual(STOC_ZONES.filter(z=>z.cats.includes(c)).length,1,c));assert.deepStrictEqual(STOC_ZONES.map(z=>z.z),['A','B','C','D','E','F','G','R','S']);});
eval(fn(idx,'zoneOfCategory')+fn(idx,'zoneOfProduct'));
t('zona: produse.zona > categorie; Crăciun → S; necunoscut → gol',()=>{assert.strictEqual(zoneOfProduct({category:'Mobilier'}),'E');assert.strictEqual(zoneOfProduct({category:'Mobilier',zona:'R'}),'R');assert.strictEqual(zoneOfProduct({category:'Crăciun'}),'S');assert.strictEqual(zoneOfProduct({category:'X'}),'');assert.strictEqual(zoneOfProduct(null),'');});
eval(fn(scn,'parseScanCode'));
t('cod scanat: normalizat, litere mici, URL, zerouri; altceva → null',()=>{
  assert.deepStrictEqual(parseScanCode('AB92-0001'),{cod:'AB92-0001',pid:92});
  assert.deepStrictEqual(parseScanCode(' ab092-0012 '),{cod:'AB92-0012',pid:92});
  assert.deepStrictEqual(parseScanCode('https://x.ro/c/AB1069-0003'),{cod:'AB1069-0003',pid:1069});
  assert.strictEqual(parseScanCode('AB060592'),null);assert.strictEqual(parseScanCode('5901234123457'),null);assert.strictEqual(parseScanCode(''),null);
});
eval(fn(scn,'newSession')+fn(scn,'sessAdd')+fn(scn,'sessSummary')+fn(scn,'reviewPlan'));
t('sesiune: dubluri ignorate, rezumat pe produs, mutate din altă zonă',()=>{
  const s=newSession('B');
  assert.strictEqual(sessAdd(s,{cod:'AB1-0001',produs_id:1,zona:'B'}),'new');
  assert.strictEqual(sessAdd(s,{cod:'AB1-0001',produs_id:1,zona:'B'}),'dup');
  sessAdd(s,{cod:'AB1-0002',produs_id:1,zona:'C'});sessAdd(s,{cod:'AB2-0001',produs_id:2,zona:null});
  const sum=sessSummary(s).sort((a,b)=>a.pid-b.pid);
  assert.deepStrictEqual(sum.map(g=>[g.pid,g.n,g.moved]),[[1,2,1],[2,1,0]]);
  assert.deepStrictEqual(sum[0].codes.sort(),['AB1-0001','AB1-0002']);
});
t('plan: scanate bifate; altă zonă nebifat; etichete nescanate din zonă nebifate cu 0; produs șters',()=>{
  const s=newSession('B');
  sessAdd(s,{cod:'AB1-0001',produs_id:1});sessAdd(s,{cod:'AB2-0001',produs_id:2});sessAdd(s,{cod:'AB9-0001',produs_id:9});
  const prods=[{id:1,category:'Birou & PC'},{id:2,category:'Jucării & jocuri'},{id:3,category:'Unelte & electrice'},{id:4,category:'Birou & PC'},{id:5,category:'Decor',zona:'B'}];
  const plan=reviewPlan(s,prods,{3:4,4:0,5:2,2:1});
  const m=Object.fromEntries(plan.map(x=>[x.pid,x]));
  assert.strictEqual(m[1].checked,true);assert.strictEqual(m[1].counted,1);
  assert.strictEqual(m[2].checked,false);assert.strictEqual(m[2].otherZone,'A');
  assert.strictEqual(m[9].missingProduct,true);assert.strictEqual(m[9].checked,false);
  assert.strictEqual(m[3].unscanned,true);assert.strictEqual(m[3].counted,0);assert.strictEqual(m[3].checked,false);assert.strictEqual(m[3].labels,4);
  assert.ok(!m[4],'fără etichete active → nu apare');assert.strictEqual(m[5].unscanned,true);
});
eval(fn(idx,'znNeedLabels')+fn(idx,'znParseCount')+'const LABELS_PER_SHEET=40;'+fn(idx,'stockLabelPages')+fn(idx,'znRpcCodes'));
t('etichete noi = numărat − active, niciodată negativ; zecimale rotunjite în sus',()=>{assert.strictEqual(znNeedLabels(5,2),3);assert.strictEqual(znNeedLabels(2,5),0);assert.strictEqual(znNeedLabels(0,0),0);assert.strictEqual(znNeedLabels(2.5,0),3);assert.strictEqual(znNeedLabels(NaN,0),0);});
t('numărat: gol → null, virgulă, negativ/text → NaN',()=>{assert.strictEqual(znParseCount(''),null);assert.strictEqual(znParseCount(' 3,5 '),3.5);assert.ok(Number.isNaN(znParseCount('-1')));assert.ok(Number.isNaN(znParseCount('abc')));assert.strictEqual(znParseCount('0'),0);});
t('pagini A4: 40/coală, început pe coală începută',()=>{
  const L=n=>Array.from({length:n},(_,i)=>({cod:'C'+i}));
  let p=stockLabelPages(L(41),1);assert.deepStrictEqual(p.map(x=>x.length),[40,1]);
  p=stockLabelPages(L(5),38);assert.deepStrictEqual(p.map(x=>x.length),[40,2]);assert.strictEqual(p[0][36],null);assert.strictEqual(p[0][37].cod,'C0');
  p=stockLabelPages(L(3),99);assert.strictEqual(p[0].filter(x=>!x).length,39);
  assert.deepStrictEqual(stockLabelPages([],1),[]);
});
t('rpc coduri: listă de texte sau de obiecte',()=>{assert.deepStrictEqual(znRpcCodes(['A','B']),['A','B']);assert.deepStrictEqual(znRpcCodes([{stoc_coduri_noi:'A'}]),['A']);assert.deepStrictEqual(znRpcCodes(null),[]);});
t('vercel: /scanner + fișierele statice înainte de rescrierea generală; fără funcții noi în api/',()=>{
  const src=vj.rewrites.map(r=>r.source),all=src.indexOf('/(.*)');
  const i1=src.indexOf('/scanner'),i2=src.findIndex(s=>s.includes('scanner\\.webmanifest'));
  assert.ok(i1>=0&&i1<all&&i2>=0&&i2<all);
  ['scanner.webmanifest','scanner-icon-192.png','scanner-icon-512.png','scanner-apple-icon.png'].forEach(f=>assert.ok(fs.existsSync(path.join(__dirname,'..',f)),f));
  const api=fs.readdirSync(path.join(__dirname,'..','api')).filter(f=>/\.(m?js|ts)$/.test(f)&&!f.startsWith('_'));
  assert.ok(api.length<=12,'api: '+api.length);
});
t('Admin: zona în PROD_COLS/dbToP, nu în pToDb; pagina în meniu; Staff are butonul Scanner',()=>{
  assert.ok(/const PROD_COLS='[^']*,zona'/.test(idx));assert.ok(fn(idx,'dbToP').includes("zona:r.zona||''"));assert.ok(!/zona/.test(fn(idx,'pToDb')));
  assert.ok(idx.includes(`goPage('zone',this)`)&&idx.includes('id="page-zone"'));
  assert.ok(stf.includes('onclick="openScannerQR()"')&&stf.includes('async function openScannerQR('));
  const rx=eval(idx.match(/const AI_INV_MANUAL_SRC=(\/[^\n]*\/i);/)[1]);assert.ok(rx.test('inventar initial zona a')&&rx.test('receptie: nu au sosit')&&!rx.test('import stoc'));
});
t('#903/#469: STOC_ZONES identic și în staff.html; Staff citește categoria+zona și arată zona pe card',()=>{
  assert.strictEqual(block(stf,'const STOC_ZONES=['),zI);
  assert.ok(/STAFF_PROD_URL='produse\?select=[^']*,category,zona&/.test(stf));
  assert.ok(!stf.includes("price_buy_ttc,archived&order=id.asc'"),'toate încărcările folosesc STAFF_PROD_URL');
  const li=fn(stf,'lineInfoHtml');assert.ok(li.includes('line-zone')&&li.includes('zoneOfProduct(p)'));
});
eval(fn(scn,'movePlan'));
t('#903 mutare: tot produsul în zona nouă; deja acolo → nimic',()=>{
  assert.deepStrictEqual(movePlan({produs_id:7,zona:'C'},{id:7,category:'Baie'},'A'),{pid:7,from:'C',to:'A'});
  assert.strictEqual(movePlan({produs_id:7,zona:'A'},{id:7,zona:'A'},'A'),null);
  assert.deepStrictEqual(movePlan({produs_id:7,zona:'C'},{id:7,zona:'A'},'A'),{pid:7,from:'A',to:'A'},'eticheta rămasă în zona veche se aliniază');
  assert.strictEqual(movePlan(null,{},'A'),null);assert.strictEqual(movePlan({produs_id:1},{},''),null);
});
eval('const RCP_OVERDUE_MS=48*3600000;'+fn(idx,'rcpGroups')+fn(idx,'rcpSursaLabel'));
t('#904 recepție: grupare pe factură, produse, 48 h',()=>{
  const now=Date.parse('2027-01-05T12:00:00Z');
  const rows=[{cod:'AB1-0003',produs_id:1,sursa:'F7',creat_at:'2027-01-02T10:00:00Z'},{cod:'AB1-0004',produs_id:1,sursa:'F7',creat_at:'2027-01-02T10:00:00Z'},{cod:'AB2-0001',produs_id:2,sursa:'F7',creat_at:'2027-01-02T10:00:00Z'},{cod:'AB3-0001',produs_id:3,sursa:'F8',creat_at:'2027-01-05T08:00:00Z'}];
  const g=rcpGroups(rows,now);
  assert.deepStrictEqual(g.map(x=>[x.sursa,x.n,x.overdue,x.items.length]),[['F7',3,true,2],['F8',1,false,1]]);
  assert.deepStrictEqual(g[0].items.find(i=>i.pid===1).codes,['AB1-0003','AB1-0004']);
  assert.deepStrictEqual(rcpGroups([],now),[]);
  assert.strictEqual(rcpSursaLabel('123','Verk',new Date('2027-01-02T10:00:00Z')),'Factură 123 · Verk · 02.01.2027');
  assert.ok(rcpSursaLabel('','',new Date()).startsWith('Factură fără număr · '));
});
eval(fn(scn,'rcpProgress'));
t('#904 Scanner: progres pe factură',()=>{
  const pr=rcpProgress([{sursa:'F7'},{sursa:'F7'},{sursa:'F8'}],[{sursa:'F7'},{sursa:'F9'}]);
  assert.deepStrictEqual(pr.map(x=>[x.sursa,x.left,x.done]),[['F7',2,1],['F8',1,0],['F9',0,1]]);
});
t('#904 legături: applyInvoice → etichete recepție; Scanner are Recepție activă; zone numără și receptie',()=>{
  assert.ok(fn(idx,'applyInvoice').includes('invMakeReceiptLabels(orderDetails,rcpNr,rcpSupplier)'));
  assert.ok(fn(idx,'invMakeReceiptLabels').includes("p_stare:'receptie'"));
  assert.ok(fn(idx,'znLoadCodes').includes('stare=in.(activ,receptie)'));
  assert.ok(scn.includes('onclick="startReceipt()"')&&!/disabled onclick="toast\('Recepția/.test(scn));
  assert.ok(fn(scn,'handleReceipt').includes('&stare=eq.receptie'));
});
eval(fn(scn,'awbNormS')+fn(scn,'awbVariants'));
t('#905 variante AWB: exact, fără spații, fără sufix de colet; scurt → nimic',()=>{
  assert.deepStrictEqual(awbVariants('4EMGLN123456789'),['4EMGLN123456789','4EMGLN123456789001']);
  assert.deepStrictEqual(awbVariants('6001234567'),['6001234567'],'doar cifre (FAN/Cargus) → fără sufix');
  assert.deepStrictEqual(awbVariants(' 67833 5140040 '),['67833 5140040','678335140040']);
  assert.deepStrictEqual(awbVariants('1ONB24123456789001'),['1ONB24123456789001','1ONB24123456789']);
  assert.deepStrictEqual(awbVariants('12345'),[]);
});
t('#905 legături: Retur activ, coduri de bare doar la Retur, rpc stoc_retur_rand',()=>{
  assert.ok(scn.includes('onclick="startReturn()"')&&!scn.includes("Returul de la AWB vine"));
  assert.ok(/if\(VIEW!=='ret'\)hints\.set\(ZXing\.DecodeHintType\.POSSIBLE_FORMATS/.test(scn));
  assert.ok(fn(scn,'applyReturn').includes("rpc/stoc_retur_rand"));
  assert.ok(fn(scn,'handleReturnAwb').includes('parseScanCode(text)'),'eticheta produsului e refuzată la retur');
});
console.log(`\n${ok} verificări OK`);

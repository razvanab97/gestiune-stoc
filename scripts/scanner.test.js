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
eval(fn(scn,'seasonBoxNorm')+fn(scn,'newSession')+fn(scn,'sessAdd')+fn(scn,'sessSummary')+fn(scn,'reviewPlan')+fn(scn,'sessBoxCounts'));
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
  assert.ok(/const PROD_COLS='[^']*,zona(,cutie)?'/.test(idx));assert.ok(fn(idx,'dbToP').includes("zona:r.zona||''"));assert.ok(!/zona/.test(fn(idx,'pToDb')));
  assert.ok(idx.includes(`goPage('zone',this)`)&&idx.includes('id="page-zone"'));
  assert.ok(stf.includes('onclick="openScannerQR()"')&&stf.includes('async function openScannerQR('));
  const rx=eval(idx.match(/const AI_INV_MANUAL_SRC=(\/[^\n]*\/i);/)[1]);assert.ok(rx.test('inventar initial zona a')&&rx.test('receptie: nu au sosit')&&!rx.test('import stoc'));
});
t('#903/#469: STOC_ZONES identic și în staff.html; Staff citește categoria+zona și arată zona pe card',()=>{
  assert.strictEqual(block(stf,'const STOC_ZONES=['),zI);
  assert.ok(/STAFF_PROD_URL='produse\?select=[^']*,category,zona(,cutie)?&/.test(stf));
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
const cyc=src=>{const i=src.indexOf('/* CICLU-START'),j=src.indexOf('/* CICLU-END */');assert.ok(i>=0&&j>i,'bloc CICLU lipsă');return src.slice(i,j);};
t('#906 blocul CICLU identic în index.html, staff.html, scanner.html',()=>{assert.strictEqual(cyc(idx),cyc(scn));assert.strictEqual(cyc(stf),cyc(scn));});
eval(cyc(scn).replace(/^const /m,'var '));
t('#906 zona zilei: nenumărate întâi (A→G), apoi cea mai veche scadentă, una pe zi; toate la zi → nimic',()=>{
  const now=Date.parse('2027-01-10T09:00:00Z'),d=n=>new Date(now-n*86400000).toISOString();
  assert.deepStrictEqual(cycleZoneOfDay({},now),{zone:'A',done:false});
  assert.deepStrictEqual(cycleZoneOfDay({A:{at:d(3)}},now),{zone:'B',done:false});
  const all={A:{at:d(40)},B:{at:d(29)},C:{at:d(10)},D:{at:d(5)},E:{at:d(6)},F:{at:d(7)},G:{at:d(8)}};
  assert.deepStrictEqual(cycleZoneOfDay(all,now),{zone:'A',done:false},'cea mai veche scadentă');
  assert.deepStrictEqual(cycleZoneOfDay({...all,C:{at:new Date(now-3600000).toISOString()}},now),{zone:'C',done:true},'azi deja numărată (chiar nescadentă) → gata, nu încă una');
  const fresh=Object.fromEntries(CYCLE_ZONES.map(z=>[z,{at:d(2)}]));
  assert.deepStrictEqual(cycleZoneOfDay(fresh,now),{zone:null,done:false});
  assert.deepStrictEqual(cycleParse('{"A":{"at":"x"}}'),{A:{at:'x'}});assert.deepStrictEqual(cycleParse('[1]'),{});assert.deepStrictEqual(cycleParse('nu-i json'),{});
  assert.strictEqual(cycleNextDue(null),null);assert.strictEqual(cycleNextDue({at:'2027-01-01T00:00:00Z'}).toISOString(),'2027-01-29T00:00:00.000Z');
  assert.strictEqual(cycleDayKey('2027-01-09T23:30:00Z'),'2027-01-10','ziua după ora României');
});
t('#906 legături: Scanner marchează zona după inventar; Staff banner; Admin ciclu + sănătate',()=>{
  assert.ok(fn(scn,'applyReview').includes('saveCycleDone(SESS.zona'));
  assert.ok(fn(scn,'renderHome').includes('renderCycleCard()'));
  assert.ok(stf.includes('id="cycle-banner"')&&fn(stf,'load').includes('loadCycleBanner'));
  assert.ok(fn(idx,'znSaveCounts').includes('cycSaveDone(ZN.zone,ok,moved'));
  const r=fn(idx,'renderZonePage');assert.ok(r.includes('cycHtml()')&&r.includes('hlHtml()'));
  assert.ok(fn(idx,'hlLoad').includes('source.ilike.inventar*'));
});
const stripDiacritics=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
eval(block(idx,'const HL_SOURCES=[')+';'+fn(idx,'hlIsCorrection')+fn(idx,'hlRowsFrom')+fn(idx,'hlTokens')+fn(idx,'hlSimilar')+fn(idx,'hlMixups')+fn(idx,'hlSummary'));
t('#906 sănătatea stocului: corecturi cu semn, cauze implicite, încurcate, rezumat',()=>{
  const cs=[
    {id:1,source:'Verificare stoc Staff',created_at:'2026-12-29T09:43:00Z',total_qty:12,total_value:120,details:[{qty:-12,name:'Mousepad Harta 88x30 | M',productId:119}]},
    {id:2,source:'Inventar zona B (Scanner)',created_at:'2026-12-30T10:00:00Z',total_qty:12,total_value:100,details:[{qty:12,name:'Mousepad Harta 90x40 | L',productId:120}]},
    {id:3,source:'Retur deteriorat',created_at:'2026-12-20T10:00:00Z',total_qty:1,total_value:30,details:[{qty:1,name:'Cana',productId:5}]},
    {id:4,source:'Recepție: nu au sosit',created_at:'2026-12-21T10:00:00Z',total_qty:2,total_value:20,details:[{qty:-2,name:'Lampa LED',productId:6,cauza:'alt'}]},
    {id:5,source:'Factura 77',created_at:'2026-12-21T10:00:00Z',details:[{qty:5,productId:6}]},
    {id:6,source:'inventar inițial',created_at:'2026-12-22T10:00:00Z',total_qty:0,total_value:0,details:[{qty:0,productId:7}]},
    {id:7,source:'Verificare stoc Staff',created_at:'2026-12-10T10:00:00Z',total_qty:1,total_value:10,details:[{qty:-1,name:'Cana',productId:5}]}];
  const L=hlRowsFrom(cs);
  assert.deepStrictEqual(L.map(c=>c.id),[2,1,4,3,7],'fără factură, fără qty 0, cele mai noi sus');
  assert.strictEqual(L.find(c=>c.id===3).q,-1);assert.strictEqual(L.find(c=>c.id===3).cauza,'deteriorat');
  assert.strictEqual(L.find(c=>c.id===4).cauza,'alt','cauza aleasă de om bate cauza implicită');
  assert.strictEqual(L.find(c=>c.id===1).value,120);
  const mx=hlMixups(L);assert.strictEqual(mx.get('1:0').id,2);assert.strictEqual(mx.get('2:0').id,1);assert.ok(!mx.has('3:0')&&!mx.has('7:0'));
  assert.ok(!hlSimilar('Mousepad mare','Cana Mousepad'),'primul cuvânt = tipul produsului');
  const s=hlSummary(L,[{id:119,category:'Birou & PC'},{id:120,category:'Birou & PC'},{id:5,category:'Casă & bucătărie'}]);
  assert.strictEqual(s.minus,16);assert.strictEqual(s.plus,12);
  assert.deepStrictEqual(s.zone.B,{minus:12,plus:12,n:2});assert.strictEqual(s.zone['?'].minus,2);
  assert.deepStrictEqual(s.repeat.map(x=>[x.pid,x.n,x.net]),[[5,2,-2]]);
  assert.strictEqual(s.cause.deteriorat,1);assert.strictEqual(s.cause.necunoscut,25);
});
t('#907 seasonBoxNorm identic în index.html și scanner.html; normalizare cutii',()=>{
  assert.strictEqual(fn(idx,'seasonBoxNorm'),fn(scn,'seasonBoxNorm'));
  assert.strictEqual(seasonBoxNorm('3'),'S3');assert.strictEqual(seasonBoxNorm(' s1, S3 3 ; 12'),'S1, S3, S12');
  assert.strictEqual(seasonBoxNorm('S03/s10'),'S3, S10');assert.strictEqual(seasonBoxNorm('cutie'),'');assert.strictEqual(seasonBoxNorm('0'),'');assert.strictEqual(seasonBoxNorm(null),'');
});
t('#907 inventar sezon: cutia pe fiecare cod, cutiile pe produs, numărătoare pe cutie; alte zone fără cutie',()=>{
  const s=newSession('S');assert.strictEqual(s.box,'S1');assert.ok(!('box' in newSession('A')));
  sessAdd(s,{cod:'AB1-0001',produs_id:1,zona:'S',box:'S2'});sessAdd(s,{cod:'AB1-0002',produs_id:1,zona:'S',box:'S10'});sessAdd(s,{cod:'AB1-0003',produs_id:1,zona:'S',box:'S2'});sessAdd(s,{cod:'AB2-0001',produs_id:2,zona:'S'});
  const sum=Object.fromEntries(sessSummary(s).map(g=>[g.pid,g]));
  assert.deepStrictEqual(sum[1].boxes,['S2','S10']);assert.deepStrictEqual(sum[2].boxes,[]);
  assert.deepStrictEqual(sessBoxCounts(s),{S2:2,S10:1});
  const plan=reviewPlan(s,[{id:1,category:'Crăciun'},{id:2,category:'Crăciun'}],{});assert.deepStrictEqual(plan.find(x=>x.pid===1).boxes,['S2','S10']);
});
const qty=p=>Math.max(0,(Number(p.bought)||0)-(Number(p.sold)||0));
eval(fn(idx,'seasonStats'));
t('#907 rezumat sezon: cutii, fără cutie, fără etichete, arhivate; doar zona S',()=>{
  const prods=[{id:1,category:'Crăciun',bought:5,sold:1,cutie:'S1, S2'},{id:2,category:'Crăciun',bought:3,sold:0,archived:true,cutie:'S2'},{id:3,category:'Crăciun',bought:2,sold:0},{id:4,category:'Crăciun',bought:1,sold:1},{id:5,category:'Decor',zona:'S',bought:1,sold:0,cutie:'s7'},{id:6,category:'Decor',bought:9,sold:0}];
  const st=seasonStats(prods,{1:4,2:3});
  assert.deepStrictEqual([st.n,st.active,st.arch,st.pcs,st.noBox,st.noLabel],[5,4,1,10,1,2]);
  assert.deepStrictEqual(st.boxes,{S1:{n:1,pcs:4},S2:{n:2,pcs:7},S7:{n:1,pcs:1}});
});
t('#907 legături: arhivare în bloc pe zona S, cutie în Admin/Scanner/Staff, fallback fără coloană',()=>{
  const a=fn(idx,'seasonArchive');assert.ok(a.includes("zoneOfProduct(p)==='S'")&&a.includes('archived:on,archived_at:on?stamp:null')&&a.includes('confirm(msg)'));
  assert.ok(fn(idx,'renderZonePage').includes("ZN.zone==='S'?seasonHtml()"));
  assert.ok(/brand_propriu,zona,cutie'/.test(idx)&&idx.includes("cutie:r.cutie||''"));
  assert.ok(fn(scn,'applyReview').includes("{cutie:x.boxes.join(', ')}"));
  assert.ok(fn(scn,'handleCode').includes("box:SESS.box||'S1'"));
  assert.ok(fn(stf,'staffProdsGet').includes("replace(',cutie','')")&&stf.includes("'cutia '+esc(p.cutie)"));
  assert.ok(!stf.includes("sb('GET',STAFF_PROD_URL)")||(stf.match(/sb\('GET',STAFF_PROD_URL\)/g)||[]).length===1);
});
console.log(`\n${ok} verificări OK`);

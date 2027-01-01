#!/usr/bin/env node
/* Fișa produsului (Update #806) — redesign doar de aspect: verifică că TOATE id-urile câmpurilor din formular există în continuare,
   o singură dată (funcțiile le citesc după id), că antetul live e conectat și că radio-urile de categorie se resetează la deschidere.
   Rulează: node scripts/product-modal.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const i=src.indexOf('<div class="ov" id="ov" onclick'),j=src.indexOf('<!-- ZOOM POZĂ',i);
const modal=src.slice(i,j);
const must=['m-title','f-img','f-prev','img-ph','f-imgurl','img-extra-list','f-img-extra-url','f-product-url','import-url-btn','import-url-status','f-product-shot','img-gallery-wrap','img-gallery','f-gallery-url','ai-img-btn','ai-result','f-name','f-title-options','merge-dup-wrap','merge-dup-box','merge-pickdrop','merge-pick-search','merge-pick-list','f-description','f-sku','f-sup','sku-conflict-suggest','f-ean','f-internal-code','supplier-sources-list-info','m-emag-countries','f-bought','f-incoming','f-sold','f-extra','sb-act','sb-future-row','sb-future','sb-azi','f-min','add-stock-order-btn','supplier-oos-box','f-colors','f-sizes','f-material','f-dims','f-eb-l','f-eb-w','f-eb-t','easybox-result','f-notes','f-pbuy-eur','f-pbuy-ttc','f-pbuy','f-tva-acq','pe-last-invoice-price','supplier-sources-list','f-alt-supplier','f-alt-sku','f-alt-price-eur','f-alt-price','f-alt-price-net','f-alt-url','f-psell','f-pemag','f-pemag-margin','f-ptrendyol','f-ptrendyol-margin','pe-pc-root','cat-suggest','new-cat-input','cat-s','cat-g','m-sales-history','m-stock-history','m-manual-history','m-price-history','pe-archive-btn','pe-meta','save-prod-btn','f-online','f-brand','pe-flags','pe-listings'];
const missing=must.filter(id=>(modal.match(new RegExp('id="'+id+'"','g'))||[]).length!==1);
eq('toate cele '+must.length+' id-uri ale formularului există exact o dată',missing,[]);
eq('filele păstrează data-pe-tab (info/prices/cats/history)',['info','prices','cats','history'].every(t=>modal.includes(`data-pe-tab="${t}"`)&&modal.includes(`data-pe-pane="${t}"`)),true);
eq('antet live: pe-hero-name / pe-hero-chips / pe-hero-kpis / pe-hero-thumb',['pe-hero-name','pe-hero-chips','pe-hero-kpis','pe-hero-thumb'].every(id=>modal.includes(`id="${id}"`)),true);
eq('„Completare automată” e o secțiune separată, pliabilă',/<details class="pe-section pe-autofill" id="pe-autofill">[\s\S]*id="f-product-url"[\s\S]*<\/details>/.test(modal),true);
eq('openModal desenează antetul și deschide completarea automată doar la produs nou',/af\.open=!p;\}\s*peHeroRender\(\);\s*peListingsRender\(\);\s*\}/.test(src),true);
eq('bug reparat: radio-urile de categorie se debifează înainte de buildCats (produsul B nu mai moștenește categoria lui A)',/document\.querySelectorAll\('\.cat-g input\[type=radio\]'\)\.forEach\(i=>\{i\.checked=false;\}\);\s*buildCats\(''\);calcStoc\(\);/.test(src),true);
eq('antetul se actualizează la tastare în formular',/document\.addEventListener\('input',e=>\{if\(e\.target\.closest&&e\.target\.closest\('#ov \.modal'\)\)peHeroSoon\(\);\}\);/.test(src),true);
// peHeroRender pe un DOM simulat
{
  const s=src.indexOf('function peHeroRender(){'),e=src.indexOf('\nlet peHeroT=0;',s);
  const els={};const el=(id,val)=>els[id]={id,value:val||'',style:{},dataset:{},innerHTML:'',textContent:'',getAttribute:()=>null};
  ['pe-hero-kpis','pe-hero-name','pe-hero-thumb','pe-hero-chips'].forEach(x=>el(x));
  el('f-name','Perdea <LED>');el('f-sku','26204');el('f-ean','');el('f-internal-code','AB1');el('f-sup','Maxi');
  el('f-bought','10');el('f-sold','12');el('f-incoming','5');el('f-min','3');el('f-pbuy-ttc','24');el('f-psell','40');
  els['f-prev']={style:{display:'none'}};
  const document={getElementById:id=>els[id]||null,querySelector:()=>({value:'Lampi si lumini'})};
  const esc=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  new Function('document','esc','parseQtyVal','fmtQty','editId',src.slice(s,e)+';peHeroRender();')(document,esc,v=>parseFloat(String(v).replace(',','.'))||0,v=>String(v),1165);
  const k=els['pe-hero-kpis'].innerHTML;
  eq('numele din antet vine din câmp (text, nu HTML)',els['pe-hero-name'].textContent,'Perdea <LED>');
  eq('stoc negativ → marcat „neg” (-2)',/pe-kpi neg[^>]*><span>Stoc<\/span><b>-2/.test(k),true);
  eq('pe drum +5 apare, cu „după sosire 3”',/Pe drum<\/span><b>\+5/.test(k)&&k.includes('După sosire: 3 buc'),true);
  eq('marjă (40−24)/40 = 40%',/Marjă<\/span><b>40%/.test(k),true);
  eq('etichete: SKU, cod intern, categorie, furnizor (fără EAN gol)',['SKU</b>26204','AB1','Lampi si lumini','Maxi'].every(x=>els['pe-hero-chips'].innerHTML.includes(x))&&!els['pe-hero-chips'].innerHTML.includes('EAN'),true);
}
// #807 — „Online la vânzare?” / „Online brand propriu?”
eq('#807: dbToP citește online_vanzare / brand_propriu (null = nesetat)',/onlineSale:r\.online_vanzare\?\?null,brandOwn:r\.brand_propriu\?\?null/.test(src),true);
eq('#807: pToDb le trimite doar dacă sunt cunoscute și coloana există',/if\(p\.onlineSale!==undefined&&!PROD_COLS_MISSING\.has\('online_vanzare'\)\)/.test(src)&&/if\(p\.brandOwn!==undefined&&!PROD_COLS_MISSING\.has\('brand_propriu'\)\)/.test(src),true);
eq('#807: încărcarea produselor le cere și le omite singură dacă migrarea n-a rulat',/img_extra,online_vanzare,brand_propriu(,zona)?(,cutie)?'/.test(src)&&/if\(missing\)PROD_COLS_MISSING\.add\(missing\);/.test(src),true);
eq('#807: readProdFormData le include (deci „modificări nesalvate” le vede)',/onlineSale:peFlagVal\('f-online'\),brandOwn:peFlagVal\('f-brand'\)/.test(src),true);
{
  const s=src.indexOf('function peFlagVal('),e=src.indexOf('\nlet peHeroT=0;',s);
  const els={'f-online':{value:'1'},'f-brand':{value:''}};let rendered=0;
  const api=new Function('document','PROD_COLS_MISSING','peHeroRender',src.slice(s,e)+';return{peFlagVal,peFlagsHtml,peSetFlag}')({getElementById:id=>els[id]||null},new Set(['brand_propriu']),()=>rendered++);
  eq('#807: valori da / nesetat',[api.peFlagVal('f-online'),api.peFlagVal('f-brand')],[true,null]);
  const h=api.peFlagsHtml();
  eq('#807: „Da” activ pe „Online la vânzare?”, avertisment de migrare doar pe coloana lipsă',[/Online la vânzare\?<\/span><span class="pe-flag-sw"><button type="button" class="pe-flag-o y on"/.test(h),(h.match(/rulează migrarea/g)||[]).length],[true,1]);
  api.peSetFlag('f-brand','0');eq('#807: click pe „Nu” → false',api.peFlagVal('f-brand'),false);
  api.peSetFlag('f-brand','0');eq('#807: click din nou pe aceeași opțiune → nesetat',api.peFlagVal('f-brand'),null);
}
// #808 — Listări eMAG & Trendyol din fișa produsului
{
  const s=src.indexOf('function peListingCodes('),e=src.indexOf('\nfunction peListingsRender(',s);
  const C=new Function(src.slice(s,e)+';return peListingCodes')();
  eq('#808: mai multe coduri lipite (virgulă / spațiu / rând nou), fără dubluri',C('DPCYW63BM, D1234ABCBM\nDPCYW63BM  5907451305669').codes,['DPCYW63BM','D1234ABCBM','5907451305669']);
  eq('#808: cod cu caractere nepermise → respins',C('bad code!').bad,['code!']);
  eq('#808: gol → nimic',C('   ').codes,[]);
}
eq('#808: un text cu o parte invalidă NU salvează nimic',/if\(bad\.length\)\{toast\([^;]*nu am salvat nimic[^;]*;return;\}/.test(src),true);
eq('#808: codul nou devine asociere CONFIRMATĂ în platforma_mapari (aceeași sursă ca importul de comenzi)',/dbPost\('platforma_mapari',syncMapToDb\(\{platforma:pl,titluExtern:`Cod \$\{code\} — adăugat din fișa produsului`,idExtern:code,produsId:id,confirmat:true\}\)\)/.test(src),true);
eq('#808: codul deja asociat cu alt produs se mută doar după confirmare, seturile nu se ating',/if\(other\.some\(syncMapIsSet\)\)/.test(src)&&/if\(!confirm\(`Codul \$\{code\}/.test(src),true);
eq('#808: importul de comenzi caută exact în idExtern (eMAG: PNK sau cod vânzător; Trendyol: barcode)',/s\.platforma==='emag'&&s\.confirmat&&s\.idExtern===raw\.pnkEmag/.test(src)&&/s\.platforma==='trendyol'&&s\.confirmat&&s\.idExtern===raw\.pnk/.test(src),true);
eq('#808: secțiunea se desenează la deschiderea fișei',/peHeroRender\(\);\s*peListingsRender\(\);/.test(src),true);
console.log(failed?`\n${failed} verificări EȘUATE`:'\nToate verificările au trecut.');
process.exit(failed?1:0);

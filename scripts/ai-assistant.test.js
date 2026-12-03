#!/usr/bin/env node
/* Test Asistent AI v2 (Update #804) — funcțiile REALE din index.html, fără AI și fără bază de date.
   Verifică: asemănarea de produse (IDF + tipul produsului: „Puzzle din lemn” NU mai găsește „Trenuleț din lemn”),
   categoria după produsele asemănătoare, scurtătura „poză + creează produs” (fără apel de clasificare),
   căutarea instant în stoc (cod exact, cuvinte în orice ordine, fără arhivate) și cardul de produs v2 (stări + escaping).
   Rulează: node scripts/ai-assistant.test.js   (opțional: --real produse.json — instantaneu din producție) */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const grabConst=n=>{const i=src.indexOf('const '+n+'=');if(i<0)throw new Error('lipsește '+n);const j=src.indexOf(';\n',i);return src.slice(i,j+1);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const stripDiacritics=s=>String(s==null?'':s).normalize('NFD').replace(/[̀-ͯ]/g,'');
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const catNorm=s=>stripDiacritics(String(s||'')).toLowerCase().trim();

function build(P,CATS){
  const env={P,CATS,stripDiacritics,esc,catNorm,
    findCatCI:n=>CATS.find(c=>catNorm(c)===catNorm(n))||null,
    qty:p=>(Number(p.bought)||0)-(Number(p.sold)||0),fmtQty:v=>String(v),
    productImageTag:(p,cls)=>`<img class="${cls}" data-id="${p.id}">`,PRODUCT_IMAGE_PLACEHOLDER:'ph',
    aiChatParsePriceText:null,performance:{now:()=>0},toast:()=>{}};
  const names=['aiSimTokens','aiSimIdf','aiSimScore','aiFindSimilarProductCandidates','aiCategoryFromNeighbors','aiChatParsePriceText','aiChatLooksLikeCreate','aiQuickSearchHits','aiChatSimRowHtml','aiChatDraftCatOpts','aiChatDraftHtml'];
  const code=['AI_SIM_STOP','AI_SIM_SYN','AIC_DRAFT_STATUS'].map(grabConst).join('\n')+'\nlet AI_SIM_IDF=null;\n'+names.map(grabFn).join('\n')+';return{'+names.join(',')+'}';
  const keys=Object.keys(env).filter(k=>!names.includes(k));
  return new Function(...keys,code)(...keys.map(k=>env[k]));
}

const P=[
  {id:1,name:'Puzzle logic din lemn cu piese negre si natur, 8 cm',category:'Jucarii',sku:'00024742',ean:'5900779953826',bought:5,sold:0},
  {id:2,name:'Trenulet din lemn cu circuit Kruzzel, 8 piese',category:'Jucarii',sku:'K-1',bought:3,sold:1},
  {id:3,name:'Ceas de perete metalic cu margine din lemn Ø60 cm',category:'Articole CASA',bought:2,sold:0},
  {id:4,name:'Set de accesorii pentru baie, 6 piese, GRI',category:'Baie',bought:4,sold:0},
  {id:5,name:'Instalatie luminoasa tip perdea cu 100 LED-uri pentru exterior, alb cald, 1 x 2 m',category:'Lampi si lumini',sku:'26204',ean:'5907451366660',bought:0,sold:0},
  {id:6,name:'Instalatie tip PERDEA 500 LED-uri, Alb Rece, Ghirlanda Decorativa',category:'Lampi si lumini',bought:2,sold:0},
  {id:7,name:'Cort copii roz dreptunghi Kruzzel 23869',category:'Jucarii',sku:'23869',bought:185,sold:170},
  {id:8,name:'Cort pentru copii ROTUND roz 23475',category:'Jucarii',bought:3,sold:3},
  {id:9,name:'Covoras Puzzle educativ - traseu 24851',category:'Jucarii',bought:1,sold:0},
  {id:10,name:'Cort vechi arhivat',category:'Jucarii',archived:true,sku:'ARH-1',bought:1,sold:0},
  {id:11,name:'Umeras catifea negru',category:'Umerase',supplierSources:[{sku:'FURN-77'}],bought:50,sold:0}
];
const CATS=['Jucarii','Articole CASA','Baie','Lampi si lumini','Umerase','Decoratiuni Craciun'];
const A=build(P,CATS);

console.log('— Asemănare de produse (IDF + tipul produsului) —');
{
  const ids=n=>A.aiFindSimilarProductCandidates(n,'',6).map(c=>c.id);
  eq('„Puzzle logic din lemn” → puzzle-ul, NU trenulețul/ceasul/setul de baie (cazul din captură)',ids('Puzzle logic din lemn cu piese negre si natur, 8 cm').filter(i=>[2,3,4].includes(i)),[]);
  eq('…și puzzle-ul identic e primul',ids('Puzzle logic din lemn cu piese negre si natur, 8 cm')[0],1);
  eq('„Perdea luminoasă 100 LED alb cald 1x2m” → perdeaua de 100 LED întâi',ids('Perdea luminoasa 100 LED exterior alb cald 1x2m')[0],5);
  eq('„Trenuleț din lemn” → trenulețul, nu puzzle-ul sau ceasul',ids('Trenulet din lemn cu circuit'),[2]);
  eq('„Cort copii roz” → cele 2 corturi active, fără cel arhivat',ids('Cort copii roz').sort(),[7,8]);
  eq('tokenii: cuvintele comune (lemn, piese, culori, cm) sunt ignorate, tipul e primul',A.aiSimTokens('Puzzle logic din lemn cu piese negre si natur, 8 cm'),['puzzl','logic']);
  eq('sinonime: perdea/cortină și luminoasă/lumini → aceiași termeni',A.aiSimTokens('Cortina lumini'),A.aiSimTokens('Perdea luminoasa'));
  eq('nume gol → nimic',A.aiFindSimilarProductCandidates('','',5),[]);
}
console.log('\n— Categorie după produsele asemănătoare —');
{
  eq('vot ponderat (doar scor ≥ 0,55)',A.aiCategoryFromNeighbors([{categorie:'Jucarii',score:.9},{categorie:'Baie',score:.6},{categorie:'Baie',score:.5}]),'Jucarii');
  eq('fără vecini siguri → gol',A.aiCategoryFromNeighbors([{categorie:'Baie',score:.4}]),'');
}
console.log('\n— Scurtătura „poză + creează produs” (fără apelul AI de clasificare) —');
{
  const L=A.aiChatLooksLikeCreate;
  eq('„creeaza produs 1,96 euro”',L('creeaza produs 1,96 euro'),true);
  eq('„creaza produs” (greșit scris)',L('creaza produs'),true);
  eq('doar un preț „4,72 euro”',L('4,72 euro'),true);
  eq('fără text',L(''),true);
  eq('„produs nou”',L('fa-mi un produs nou'),true);
  eq('„adaugă stoc la produsul ăsta” → NU (e adăugare de stoc)',L('adauga stoc la produsul asta'),false);
  eq('„câte comenzi are produsul” → NU',L('cate comenzi are produsul asta'),false);
  eq('„ce produs e acesta?” → NU',L('ce produs e acesta?'),false);
}
console.log('\n— Căutare instant în stoc —');
{
  const S=(q,n)=>A.aiQuickSearchHits(q,n||8).map(h=>h.p.id);
  eq('EAN exact → produsul',S('5907451366660')[0],5);
  eq('cod furnizor exact → produsul',S('FURN-77')[0],11);
  eq('SKU al unui produs arhivat → nu apare',S('ARH-1').includes(10),false);
  eq('cuvinte în orice ordine, fără diacritice: „roz cort”',S('roz cort').sort(),[7,8]);
  eq('„perdea” → ambele perdele',S('perdea').sort(),[5,6]);
  eq('greșeală de tastare → cade pe asemănare („cortul copii roz”)',S('cortul copii roz').slice(0,2).sort(),[7,8]);
  eq('gol → nimic',S('   '),[]);
}
console.log('\n— Cardul de produs v2 —');
{
  const base={_id:7,nume:'Perdea <b>x</b>',categorie:'Decoratiuni Craciun',categorieAI:'Decoratiuni Craciun',categorieVecini:'Lampi si lumini',categorieNoua:'',titluri:[{title:'A',label:'✓ Recomandat'},{title:'B',label:'Variantă scurtă'}],asemanatori:[],status:'nou',ms:5800,sku:'26204',ean:'',furnizor:'',stoc:'',pretAchizitie:4.72,moneda:'EUR',tipPret:'cu_tva',imageDataUrl:''};
  const h=A.aiChatDraftHtml(base);
  eq('numele e escapat (fără HTML injectat)',h.includes('Perdea <b>')||!h.includes('Perdea &lt;b&gt;'),false);
  eq('produs nou → buton „Confirmă și creează”',h.includes('aiChatConfirmCreate(7,this)')&&h.includes('✓ Confirmă și creează'),true);
  eq('timp afișat „5,8 s”',h.includes('analizat în 5,8 s'),true);
  eq('categorii propuse: AI + produse asemănătoare',A.aiChatDraftCatOpts(base).map(x=>x.ic+x.cat),['🤖Decoratiuni Craciun','🧩Lampi si lumini']);
  const ex=A.aiChatDraftHtml({...base,status:'exista',asemanatori:[{id:5,nume:'Instalatie',motiv:'EAN identic',confirmatCod:true,confirmatVizual:true,score:1}]});
  eq('există deja (cod identic) → acțiunea principală e „E același produs”, crearea devine „Creează oricum”',[ex.includes('↪ E același produs'),ex.includes('Creează oricum'),ex.includes('✓ Confirmă și creează')],[true,true,false]);
  const nc=A.aiChatDraftHtml({...base,categorie:'Arta si pictura',categorieAI:'',categorieVecini:'',categorieNoua:'Arta si pictura'});
  eq('categorie nouă recomandată → marcată „se creează când confirmi”',nc.includes('categorie nouă — se creează când confirmi')&&nc.includes('＋ Arta si pictura'),true);
  const done=A.aiChatDraftHtml({...base,created:{id:5,name:'Instalatie'}});
  eq('după creare → card „✓ Produs creat” cu link spre fișă',done.includes('✓ Produs creat')&&done.includes('openModal(5)'),true);
}
console.log('\n— Legături în cod —');
eq('crearea trece prin saveProd (verificare SKU duplicat, poză, istoric stoc)',/async function aiChatConfirmCreate[\s\S]{0,900}await saveProd\(\)/.test(src),true);
eq('fluxul de chat sare peste clasificare pe scurtătură',/const intent=fastCreate\?\{tip:'creeaza_produs'/.test(src),true);
eq('codul identic oprește comparația vizuală (un apel AI mai puțin)',/if\(pozaProdus&&!codMatch\)/.test(src),true);
eq('#805: pop-up-ul are aceeași căutare instant + acțiuni (id-uri separate de tab)',/id="aiq-search-popup"[\s\S]{0,300}aiQuickSearchDebounced\('popup'\)/.test(src)&&/id="aiq-results-popup"/.test(src)&&/aiChatCreateFromScreenshot\('popup'\)" title="Creează produs nou/.test(src),true);
eq('#805: căutarea alege caseta după sursă (tab / pop-up)',/function aiQuickSearch\(source\)\{\s*const sfx=source==='popup'\?'-popup':''/.test(src),true);
eq('schema extragerii cere categorieNoua + motivCategorie',/categorieNoua:\{type:\['string','null'\]\},motivCategorie/.test(src),true);

const ri=process.argv.indexOf('--real');
if(ri>0){
  const R=JSON.parse(fs.readFileSync(process.argv[ri+1],'utf8')).map(r=>({...r,supplierSources:r.supplier_sources||[]}));
  const B=build(R,[...new Set(R.map(r=>r.category).filter(Boolean))]);
  console.log('\n— Pe date reale ('+R.length+' produse) —');
  ['Puzzle logic din lemn cu piese negre si natur, 8 cm','Perdea luminoasa 100 LED exterior alb cald 1x2m','Suport de baie cu perie WC si suport pentru hartie igienica','Organizator portbagaj auto'].forEach(q=>{
    console.log('  „'+q+'”');B.aiFindSimilarProductCandidates(q,'',4).forEach(c=>console.log('     '+c.score.toFixed(2)+'  '+c.nume.slice(0,70)));
  });
}
console.log(failed?`\n${failed} verificări EȘUATE`:'\nToate verificările au trecut.');
process.exit(failed?1:0);

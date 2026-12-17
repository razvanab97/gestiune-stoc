#!/usr/bin/env node
/* Test Update #885: titlurile Trendyol în engleză/germană sunt recunoscute ca străine (→ traduse în română), cele românești nu.
   Funcțiile REALE din index.html. Rulează: node scripts/pcom-translate-en.test.js [--real titles.json produse.json] */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);if(src.slice(i-6,i)==='async ')i-=6;let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const words=src.slice(src.indexOf('const PCOM_EN_WORDS='),src.indexOf(".split(' '));",src.indexOf('const PCOM_EN_WORDS='))+13);
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const W=new Function(`${words}\n${grab('pcomLooksEnglish')}\n${grab('pcomDetectScript')}\nreturn{pcomDetectScript};`)();
const foreign=t=>W.pcomDetectScript(t)!=='latin';
const EN=['decorative stool, cylindrical, white faux fur, 36x43 cm, AB221056,','Set 40 velvet coat hangers, 23 x 43.5 cm, Black/Silver, ABTD0736,',
  'Plastic Storage Box with Lid, Transparent, 20L AB060993, one size','Artificial Christmas Tree 1.8 m White with 870 Warm White LEDs, AB041166,',
  'Self-Adhesive Toilet Paper Holder, Roffie, Stainless Steel, 14 cm, Black, ABTD0741,','Set of Baofeng BF-888S Radios, 16 Channels, 4 Units, ABTD0705,',
  'Jewelry box, 2 tiers, AB HOMES®, multiple compartments, key lock, leather, ABH140504,','Heavy Duty Black Plastic Box 30L, ZONOJB-1225586,'];
const RO=['Set 4 statii radio portabile Baofeng BF-888S, 10200101,','Cutie de depozitare cu capac, durabilitate ridicată, 20 L, neagră, 39x30x28 cm, AB090912,',
  'Mousepad Mare pentru Gaming, Profesional si Compatibil Universal, 30 x 80 cm, ABTD0730,','Masa Auxiliara, AB HOMES Triunghiulara, Alba, 48 x 48 x 46 cm, ABH1805012,',
  'Set 6 huse organizare bagaj, AB HOMES, poliester, albastru, ABTD0718, Medium +Large','Organizator portbagaj auto, AB HOMES, pliabil, 60L, negru, 57x33.5x29cm, ABH210502,',
  'Pamatuf cu Microfibra, Calitate Premium, 3 Capete Interchangeable, AB060969,','Set 30 de umerașe din catifea, cârlig rotativ, negru ABTD0733, one size','Mousepad Mare Cosmos, ABTD0728,'];
eq('titluri în engleză → de tradus (inclusiv cel din captură)',EN.filter(t=>!foreign(t)),[]);
eq('titluri românești (și cele fără diacritice) → NU se traduc',RO.filter(foreign),[]);
eq('germană → de tradus',W.pcomDetectScript('Set zwei tragbare Funkgeräte Baofeng BF-888S, programmiert in 16 PMR-Kanälen'),'german');
eq('alfabetele de dinainte neschimbate',['Комплект','Σετ','karácsonyfa gömbökkel','Set of 6 Solar Lamps for Outdoor'].map(W.pcomDetectScript),['cyrillic','greek','hungarian','english']);
// traducerea în lot: rezultatul ajunge pe linia corectă chiar dacă lista s-a mutat în timpul apelului AI; produsul găsit nu se șterge
(async()=>{
  const T=new Function(`let pcImpParsed=[{titluExtern:'Wooden shelf with drawers, white',produsId:7},{titluExtern:'Cutie de depozitare'},{titluExtern:'Plush bear toy, cream, large'}];
    ${words}\n${grab('pcomLooksEnglish')}\n${grab('pcomDetectScript')}\nconst AI_PCOM_TRANSLATE_SCHEMA={};let saved=0;
    function savePcomImportState(){saved++;} function renderPcomImportPreview(){} function findExistingProduct(){return null;}
    async function callAI(){pcImpParsed.unshift({titluExtern:'linie nouă adăugată între timp'});return JSON.stringify({translations:[{index:0,ro:'Raft din lemn cu sertare, alb'},{index:2,ro:'Urs de pluș, crem, mare'}]});}
    ${grab('pcomRematchAfterTranslate')}\n${grab('pcomTranslateForeignTitles')}
    return{run:pcomTranslateForeignTitles,get L(){return pcImpParsed},get saved(){return saved}};`)();
  await T.run();
  eq('traducere pe linia corectă după mutarea listei',T.L.map(x=>x.titluRo||''),['','Raft din lemn cu sertare, alb','','Urs de pluș, crem, mare']);
  eq('produsul deja găsit rămâne (fără potrivire nouă) + ciorna salvată',[T.L[1].produsId,T.saved],[7,1]);
  const ri=process.argv.indexOf('--real');
  if(ri>0){const rows=JSON.parse(fs.readFileSync(process.argv[ri+1])),prods=JSON.parse(fs.readFileSync(process.argv[ri+2]));
    const ty=[...new Set(rows.filter(r=>r.platforma==='trendyol').map(r=>r.titlu_extern).filter(Boolean))];
    const emRo=[...new Set(rows.filter(r=>r.platforma==='emag'&&r.moneda==='RON').map(r=>r.titlu_extern).filter(Boolean))];
    console.log(`real: Trendyol străine ${ty.filter(foreign).length}/${ty.length}; produse marcate ${prods.map(p=>p.name).filter(foreign).length}/${prods.length}; eMAG RO marcate ${emRo.filter(foreign).length}/${emRo.length}`);
    prods.map(p=>p.name).concat(emRo).filter(foreign).forEach(t=>console.log('   ? '+t.slice(0,90)));}
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
})();

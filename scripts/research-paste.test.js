#!/usr/bin/env node
/* Test „Import produs fără AI” (Update #827): rsxPastePrice, rsxUrlKey, rsxParsePasted (REALE din index.html) +
   modul „paste” din set_link_data (api/research-projects.js, cu fetch simulat — nicio scriere reală).
   Bookmarkletul însuși se testează în browser: scripts/research-paste.browser.py. Rulează: node scripts/research-paste.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const A=new Function(['rsxUrlKey','rsxPastePrice','rsxParsePasted'].map(grab).join('\n')+';return{rsxUrlKey,rsxPastePrice,rsxParsePasted}')();
(async()=>{
console.log('\n— Preț: doar numere clare, nimic ghicit —');
eq('49.99 / "49.99" / "49,99" / "1299"',[A.rsxPastePrice(49.99),A.rsxPastePrice('49.99'),A.rsxPastePrice('49,99'),A.rsxPastePrice('1299')],['49.99','49.99','49.99','1299']);
eq('„1.299,00” / „49.99 lei” / „de la 20” / 0 / gol → gol',[A.rsxPastePrice('1.299,00'),A.rsxPastePrice('49.99 lei'),A.rsxPastePrice('de la 20'),A.rsxPastePrice(0),A.rsxPastePrice('')],['','','','','']);
console.log('\n— URL —');
eq('www, / final, query, hash ignorate',A.rsxUrlKey('https://www.Jumbo.ro/p/abc/?utm=1#x'),A.rsxUrlKey('https://jumbo.ro/p/abc'));
eq('pdf-import:// nu e pagină reală',A.rsxUrlKey('pdf-import://emag/1-2'),'');
console.log('\n— Verificarea JSON-ului lipit —');
const link={url:'https://www.emag.ro/buldozer/pd/DABC123/'};
const J=(o={})=>JSON.stringify({format:'abhomes-product/1',url:'https://www.emag.ro/buldozer/pd/DABC123/?ref=x',canonical:'',jsonLdProducts:1,fields:{name:'Buldozer',price:'98.99',currency:'ron',images:['https://s/1.jpg','javascript:alert(1)','data:x'],...o},sources:{name:'json-ld'}});
const r=A.rsxParsePasted(J(),link);
eq('valid: URL corespunde, moneda normalizată, doar poze http(s)',[r.ok,r.urlMatch,r.data.fields.currency,r.data.fields.images],[true,'ok','RON',['https://s/1.jpg']]);
eq('câmpurile lipsă rămân goale (brand, sku, gtin, descriere, disponibilitate)',['brand','sku','gtin','description','availability'].map(k=>r.data.fields[k]),['','','','','']);
eq('text cu HTML rămâne text (nu se interpretează)',A.rsxParsePasted(J({name:'<img src=x onerror=alert(1)>Buldozer'}),link).data.fields.name,'<img src=x onerror=alert(1)>Buldozer');
eq('altă pagină → „diff”',A.rsxParsePasted(J(),{url:'https://www.emag.ro/alt-produs/pd/DZZZ/'}).urlMatch,'diff');
eq('canonical corespunde → ok',A.rsxParsePasted(JSON.stringify({format:'abhomes-product/1',url:'https://m.site.ro/x?y',canonical:'https://site.ro/produs-1',fields:{name:'A'}}),{url:'https://www.site.ro/produs-1/'}).urlMatch,'ok');
eq('rând din PDF → „none” (nu se poate verifica)',A.rsxParsePasted(J(),{url:'pdf-import://emag/1'}).urlMatch,'none');
const bad=A.rsxParsePasted(J({price:'1.299,00'}),link);
eq('preț neclar → gol + valoarea brută păstrată pentru avertisment',[bad.data.fields.price,bad.data.priceRaw],['','1.299,00']);
eq('text care nu e JSON / alt JSON → refuzat',[A.rsxParsePasted('Buldozer 98 lei',link).ok,A.rsxParsePasted('{"name":"x"}',link).ok],[false,false]);
eq('valori-obiect în câmpuri nu trec ca text',A.rsxParsePasted(J({brand:{name:'X'},sku:['a']}),link).data.fields.brand+'|'+A.rsxParsePasted(J({sku:['a']}),link).data.fields.sku,'|');

console.log('\n— Server: set_link_data mode=paste (fetch simulat) —');
const calls=[];
global.fetch=async(url,opt)=>{const m=opt&&opt.method||'GET';calls.push([m,String(url).split('/rest/v1/')[1],opt&&opt.body?JSON.parse(opt.body):null]);
  let body='[]';
  if(m==='GET'&&/research_links\?id=eq\.7&select=id,title,specs/.test(url))body=JSON.stringify([{id:7,title:'Vechi',specs:{Material:'metal'}}]);
  else if(m==='PATCH'&&/research_links\?id=eq\.7/.test(url))body=JSON.stringify([{id:7,project_id:39,...JSON.parse(opt.body)}]);
  else if(m==='GET'&&/research_projects\?id=eq\.39/.test(url))body=JSON.stringify([{id:39,acquisition_price:11.21}]);
  else if(m==='PATCH'&&/research_projects\?id=eq\.39/.test(url))body=JSON.stringify([{id:39}]);
  else if(m==='GET'&&/research_links\?id=eq\.8&select/.test(url))body=JSON.stringify([{id:8,title:'',specs:{}}]);
  return{ok:true,status:200,text:async()=>body};};
const handler=require(path.join(__dirname,'..','api','research-projects.js'));
const run=async b=>{let out;const res={status(c){this.c=c;return this;},json(o){out={c:this.c,o};return this;},setHeader(){},end(){}};await handler({method:'POST',body:b,headers:{}},res);return out;};
calls.length=0;
const o1=await run({action:'set_link_data',mode:'paste',link_id:7,title:'Buldozer metalic',price:'',currency:'',brand:'',ean:'',availability:'InStock',description:'<b>Robust</b>',images:['https://s/1.jpg','javascript:x'],productCode:''});
const patch=calls.find(c=>c[0]==='PATCH'&&/research_links/.test(c[1]))[2];
eq('răspuns 200',o1&&o1.c,200);
eq('doar câmpurile completate se scriu (fără preț 0, fără brand gol)',Object.keys(patch).filter(k=>!['updated_at'].includes(k)).sort(),['description','error','images','source','specs','status','title']);
eq('sursă „jsonld”, descriere fără HTML, poze doar http(s), disponibilitatea adăugată la specs existente',[patch.source,patch.description,patch.images,patch.specs],['jsonld','Robust',['https://s/1.jpg'],{Material:'metal',Disponibilitate:'InStock'}]);
calls.length=0;
await run({action:'set_link_data',mode:'paste',link_id:7,title:'',price:'98.99',currency:'eur'});
const p2=calls.find(c=>c[0]==='PATCH'&&/research_links/.test(c[1]))[2];
eq('preț + monedă, titlul gol nu șterge titlul existent',[p2.price,p2.currency,'title' in p2],[98.99,'EUR',false]);
calls.length=0;
await run({action:'set_link_data',mode:'paste',source:'manual',link_id:7,title:'Buldozer',price:'11.21',seller:'Alex Store'});
const p3=calls.find(c=>c[0]==='PATCH'&&/research_links/.test(c[1]))[2];
eq('editare manuală: sursă „manual”, preț corectat, vândut de',[p3.source,p3.price,p3.seller],['manual',11.21,'Alex Store']);
calls.length=0;
const pi=await run({action:'set_project_image',project_id:39,image:'https://cdn.test/1.jpg'});
eq('poză de profil din URL-ul furnizorului acceptată',[pi.c,calls.find(c=>c[0]==='PATCH')[2].cover_image],[200,'https://cdn.test/1.jpg']);
const pj=await run({action:'set_project_image',project_id:39,image:'javascript:alert(1)'});
eq('poză de profil invalidă → 400',pj.c,400);
const o3=await run({action:'set_link_data',mode:'paste',link_id:8,title:''});
eq('rând fără titlu + nume gol → refuzat (400)',o3.c,400);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);
})();

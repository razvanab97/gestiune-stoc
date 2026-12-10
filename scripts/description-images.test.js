#!/usr/bin/env node
/* Test „poze printre secțiunile descrierii” (Update #836): interleaveDescImages (index.html + copia din api/listing-builder.js, identice)
   și richDescAssemble. Rulează: node scripts/description-images.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),api=fs.readFileSync(path.join(__dirname,'..','api','listing-builder.js'),'utf8');
const grabFrom=(s,n)=>{let i=s.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=s.indexOf('{',s.indexOf(')',i));for(let k=j;k<s.length;k++){if(s[k]==='{')d++;else if(s[k]==='}'){d--;if(d===0)return s.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
eq('copia din server e identică cu cea din aplicație',grabFrom(api,'interleaveDescImages'),grabFrom(src,'interleaveDescImages'));
const cstFrom=(s,n)=>{const i=s.indexOf('const '+n+'=');return s.slice(i,s.indexOf(';\n',i)+2);};
eq('nota #848: aceeași în server și în aplicație',[cstFrom(api,'LISTING_DISCLAIMER'),grabFrom(api,'withDisclaimer')],[cstFrom(src,'LISTING_DISCLAIMER'),grabFrom(src,'withDisclaimer')]);
const W=new Function(cstFrom(src,'LISTING_DISCLAIMER')+grabFrom(src,'withDisclaimer')+';return withDisclaimer')();
const w1=W('<p>a</p><img src="x">');
eq('nota: la final (după poze), o singură dată, chiar dacă se aplică de mai multe ori',[w1.endsWith('</em></p>'),w1.indexOf('<img')<w1.indexOf('Notă:'),(W(W(w1)+'<p>b</p>').match(/Notă: Descrierea/g)||[]).length,W(W(w1)+'<p>b</p>').endsWith('</em></p>')],[true,true,1,true]);
eq('descriere goală rămâne goală',W(''),'');
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const A=new Function('esc',cstFrom(src,'LISTING_DISCLAIMER')+['withDisclaimer','interleaveDescImages','richDescMd','richDescAssemble'].map(n=>grabFrom(src,n)).join('\n')+';return{interleaveDescImages,richDescAssemble}')(esc);
const shape=h=>[...h.matchAll(/<(h3|p|ul|img)\b/gi)].map(m=>m[1].toLowerCase()==='img'?'I':m[1][0].toUpperCase()).join('');
const I=u=>`<img src="https://x/${u}.jpg">`;
const r1=shape(A.interleaveDescImages('<p>a</p><p>b</p><p>c</p><p>d</p><p>e</p>'+I(1)+I(2)+I(3)));
eq('caz real (5 paragrafe + 3 poze grupate la final): poze printre paragrafe, prima după introducere, niciuna la final',[r1.endsWith('I'),r1.startsWith('PI'),(r1.match(/I/g)||[]).length],[false,true,3]);
const r2=shape(A.interleaveDescImages('<h3>A</h3><p>a</p><h3>B</h3><p>b</p><ul><li>x</li></ul><h3>C</h3><p>c</p>'+I(1)+I(2)));
eq('cu titluri: poza la finalul secțiunii, niciodată imediat după un titlu',[/HI/.test(r2),(r2.match(/I/g)||[]).length],[false,2]);
eq('duplicatele de poză dispar; <p><img></p> e recunoscut',(shape(A.interleaveDescImages('<p>a</p><p>'+I(1)+'</p><p>b</p>'+I(1)+I(2)+'<p>c</p>')).match(/I/g)||[]).length,2);
eq('mai multe poze decât locuri → restul la final, toate păstrate',(A.interleaveDescImages('<p>a</p><p>b</p>'+I(1)+I(2)+I(3)+I(4)).match(/<img/g)||[]).length,4);
eq('fără poze → textul rămâne',A.interleaveDescImages('<p>a</p><ul><li>x</li></ul>'),'<p>a</p><ul><li>x</li></ul>');
eq('idempotent: a doua rulare nu mai schimbă nimic',(x=>A.interleaveDescImages(x)===x)(A.interleaveDescImages('<p>a</p><p>b</p><p>c</p>'+I(1)+I(2))),true);
const h=A.richDescAssemble([{heading:'Ce este',paragraphs:['Un **excavator** <b>x</b>']},{heading:'Funcții',paragraphs:['Braț mobil'],bullets:['Lumini','Sunete']},{heading:'Detalii',paragraphs:['21 cm']}],['https://x/1.jpg','https://x/2.jpg']);
eq('asamblare: titluri, bold din **, HTML-ul din AI escapat, poze printre secțiuni, nota la final',[h.includes('<h3>Ce este</h3>'),h.includes('<strong>excavator</strong>'),h.includes('&lt;b&gt;x&lt;/b&gt;'),/HI/.test(shape(h)),(h.match(/<img/g)||[]).length,h.endsWith('</em></p>')&&h.includes('Notă: Descrierea')],[true,true,true,false,2,true]);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

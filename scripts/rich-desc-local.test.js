#!/usr/bin/env node
/* Test Update #890: „Descriere amplă cu poze” folosește și pozele de pe SSD (local:…) din „Poze selectate”; la potrivirea cu AI
   ele pleacă drept miniatură atașată (base64), nu ca link. Funcțiile REALE din index.html, restul simulat.
   Rulează: node scripts/rich-desc-local.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);if(src.slice(i-6,i)==='async ')i-=6;let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const L=h=>'local:'+h;
const T=new Function('__thumbs',`
  const RSX_LOCAL_PREFIX='local:';const location={origin:'https://app.test'};const sent=[];
  function rsxIsLocal(u){return typeof u==='string'&&u.startsWith(RSX_LOCAL_PREFIX);}
  function rsxLocalHash(u){return rsxIsLocal(u)?u.slice(RSX_LOCAL_PREFIX.length):'';}
  async function idbGet(st,h){return __thumbs[h]||null;} function idbSet(){}
  async function rsxLocalBlob(u){return null;} async function rsxMakeThumb(){return{blob:null};}
  class FileReader{readAsDataURL(b){this.result='data:image/jpeg;base64,'+Buffer.from(b.bytes).toString('base64');this.onload();}}
  function esc(s){return String(s??'').replace(/"/g,'&quot;');} function withDisclaimer(h){return h+'<p>NOTA</p>';}
  async function callAI(msgs){sent.push(msgs[0].content);return JSON.stringify({poze:[{index:0,subiect:'copil colorează',sectiune:1},{index:1,subiect:'dimensiuni',sectiune:2}]});}
  const RICH_DESC_MATCH_SCHEMA={};function proxyImg(u){return '/api/img-proxy?url='+encodeURIComponent(u);}
  ${['aiSafeImageUrl','richDescMd','richDescImagePool','richDescAiImageSource','richDescMatchImages','richDescPlace','richDescAssemble'].map(grab).join('\n')}
  return{richDescImagePool,richDescAiImageSource,richDescMatchImages,richDescAssemble,sent};`);
(async()=>{
  const W=T({aa11:{bytes:[1,2,3]},bb22:{bytes:[4,5,6]}});
  // 1) cazul din captură: 8 poze locale, descriere fără poze
  const l={images:['aa11','bb22','cc33','dd44','ee55','ff66','a1b2','c3d4'].map(L),description_html:'<h3>Creativitate</h3><p>x</p>'};
  eq('pozele locale din „Poze selectate” intră în descriere (max. 7)',W.richDescImagePool(l),['aa11','bb22','cc33','dd44','ee55','ff66','a1b2'].map(L));
  eq('… amestecate cu linkuri și cu poze deja în descriere, fără dubluri',W.richDescImagePool({images:['https://x.ro/1.jpg',L('aa11')],description_html:`<img src="${L('aa11')}"><img src="https://x.ro/2.jpg">`}),[L('aa11'),'https://x.ro/2.jpg','https://x.ro/1.jpg']);
  eq('… referințe ciudate (blob:, data:, gol) rămân pe dinafară, ca înainte',W.richDescImagePool({images:['blob:abc','',null,'data:image/png;base64,AA']}),[]);
  // 2) AI: locală → miniatură base64; link → URL; locală fără miniatură → doar text
  eq('poză locală → miniatura atașată (base64)',await W.richDescAiImageSource(L('aa11')),{type:'base64',media_type:'image/jpeg',data:Buffer.from([1,2,3]).toString('base64')});
  eq('link → URL ca înainte (prin proxy-ul aplicației, aiSafeImageUrl)',(await W.richDescAiImageSource('https://x.ro/1.jpg')).type,'url');
  eq('locală fără miniatură și fără folder → null',await W.richDescAiImageSource(L('zz99')),null);
  const imgs=[L('aa11'),L('zz99')];
  const m=await W.richDescMatchImages([{heading:'A'},{heading:'B'},{heading:'C'}],imgs,['','']);
  const c=W.sent[0];
  eq('potrivire AI: o singură poză atașată (base64), niciun „local:” trimis ca link',[c.filter(x=>x.type==='image').map(x=>x.source.type),JSON.stringify(c).includes('"url":"local:')],[['base64'],false]);
  eq('… poza fără miniatură e anunțată în text, indexurile rămân corecte',[c.filter(x=>x.type==='text').slice(0,2).map(x=>x.text)],[['Poza 0','Poza 1 (imaginea nu e disponibilă — decide după descriere)']]);
  eq('… rezultat: poza 0 → secțiunea 1, poza 1 → secțiunea 2',m.assign,[1,2]);
  // 3) HTML final: <img src="local:…"> (urcarea pentru eMAG le înlocuiește cu linkurile — rsxApplyUploaded)
  const html=W.richDescAssemble([{heading:'A',paragraphs:['p']},{heading:'B',paragraphs:['q']},{heading:'C',paragraphs:['r']}],imgs,m.assign,m.alts);
  eq('descrierea are pozele locale printre secțiuni',[...html.matchAll(/<img src="(local:[a-z0-9]+)"/g)].map(x=>x[1]),imgs);
  const up=src.slice(src.indexOf('function rsxLocalRefsFor('),src.indexOf('function rsxLocalRefsFor(')+400);
  eq('„Urcă pentru eMAG” găsește și pozele locale din descriere',/description_html[\s\S]*local:/.test(up),true);
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
  process.exit(failed?1:0);
})();

#!/usr/bin/env node
/* Research — poze locale + trafic Supabase minim (Update #877/#878): funcțiile REALE din index.html (partea pură) + verificări pe serverul api/.
   Rulează: node scripts/research-local-images.test.js   (în browser: python3 scripts/research-local-images.browser.py) */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const api=n=>fs.readFileSync(path.join(__dirname,'..','api',n),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const cstLine=n=>{const i=src.indexOf('const '+n+'=');if(i<0)throw new Error('lipsește '+n);return src.slice(i,src.indexOf(';\n',i)+2);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const fuzzy=(a,b)=>{const t=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').split(/[^a-z0-9]+/).filter(w=>w.length>2);const A=t(a),B=new Set(t(b));if(!A.length)return 0;return A.filter(w=>B.has(w)).length/Math.max(A.length,B.size);};
const X=new Function('fuzzyMatch',[cstLine('RSX_LOCAL_PREFIX'),cstLine('RSX_FOLDER_STOP'),cstLine('RSX_FOLDER_COLORS'),...['rsxFolderTok','rsxMergeFull','trafficCat','trafficFmt','rsxIsLocal','rsxLocalHash','rsxLocalRefsFor','rsxApplyUploaded','rsxFolderScore','rsxNextBzName'].map(grab)].join('\n')
  +';return{rsxMergeFull,trafficCat,trafficFmt,rsxIsLocal,rsxLocalHash,rsxLocalRefsFor,rsxApplyUploaded,rsxFolderScore,rsxNextBzName,RSX_EMAG_MAX}')(fuzzy);

console.log('\n— #877 Lista de dosare ușoară + cache după updated_at —');
const lite=[{id:1,_lite:true,updated_at:'A',title:'a'},{id:2,_lite:true,updated_at:'B2',title:'b'},{id:3,_lite:true,updated_at:'C'}];
const cache={1:{u:'A',listing:{title:'L1'},cover:'c1'},2:{u:'B1',listing:{title:'vechi'},cover:'c2'}};
const r=X.rsxMergeFull(lite,cache);
eq('doar dosarele schimbate (updated_at diferit) sau noi se cer de la server',r.missing,[2,3]);
eq('cele neschimbate primesc anunțul + coperta din cache',[r.merged[0].listing.title,r.merged[0].cover_image],['L1','c1']);
eq('cel schimbat arată temporar varianta veche, nu gol',r.merged[1].listing.title,'vechi');
eq('răspuns vechi de server (fără _lite) → neatins',X.rsxMergeFull([{id:9,listing:{title:'x'}}],{}).missing,[]);
const srv=api('research-projects.js');
eq('server: ?lite=1 fără listing/cover_image, cu rezumat; acțiunea get_full (max. 20)',[/lite\?'l_title:listing->>title/.test(srv),/'listing,cover_image'/.test(srv),/action==='get_full'/.test(srv),/slice\(0,20\)/.test(srv)],[true,true,true,true]);
eq('aplicația cere lista ușoară',/fetch\('\/api\/research-projects\?lite=1'/.test(src),true);
eq('dosarele NU se mai încarcă la pornirea aplicației',/\nloadResearchProjects\(\);\n<\/script>/.test(src),false);
eq('cache Vercel: ai-image s-maxage, img-proxy s-maxage (+ immutable pentru Storage), pagina publică s-maxage',[/s-maxage=31536000, immutable/.test(api('ai-image.js')),/s-maxage=2592000/.test(api('img-proxy.js')),/immutable\?'public, max-age=31536000, s-maxage=31536000, immutable'/.test(api('img-proxy.js')),/s-maxage=120/.test(api('product-page.js'))],[true,true,true,true]);
eq('contor: categorii',['/api/research-projects?lite=1','https://x.supabase.co/rest/v1/produse','https://x.supabase.co/storage/v1/object/public/a.jpg','/api/ai-image?id=3','/api/img-proxy?url=x','/api/openai','https://cdn.x/y.js'].map(X.trafficCat),['research','baza','poze','ai-image','poze','api','']);
eq('contor: format',[X.trafficFmt(512*1024),X.trafficFmt(3.25*1048576)],['512 KB','3,3 MB']);

console.log('\n— #878 Poze locale —');
const l={images:['https://a/1.jpg','local:aa11','local:bb22','local:cc33'],description_html:'<p>x</p><img src="local:dd44"><img src="https://a/2.jpg"><img src="local:aa11">',main_image:'local:aa11'};
eq('referințele locale de urcat: primele 8 din poze + toate din descriere, fără dubluri',X.rsxLocalRefsFor(l,l.images),['local:aa11','local:bb22','local:cc33','local:dd44']);
eq('max 8 din „Poze selectate”',X.rsxLocalRefsFor({},Array.from({length:12},(_,i)=>'local:f'+i)).length,8);
const l2=X.rsxApplyUploaded(JSON.parse(JSON.stringify(l)),{aa11:'https://s/aa.jpg',dd44:'https://s/dd.jpg'});
eq('după urcare: referințele devin URL-uri (poze, principală, descriere); cele neurcate rămân locale',[l2.images,l2.main_image,l2.description_html],[['https://a/1.jpg','https://s/aa.jpg','local:bb22','local:cc33'],'https://s/aa.jpg','<p>x</p><img src="https://s/dd.jpg"><img src="https://a/2.jpg"><img src="https://s/aa.jpg">']);
eq('rsxIsLocal / hash',[X.rsxIsLocal('local:ab'),X.rsxIsLocal('https://x'),X.rsxIsLocal(null),X.rsxLocalHash('local:ab')],[true,false,false,'ab']);
const folders=['BZ9. Mașinuță metalică sport coupe roșie, 15.5x7 cm, uși funcționale','BZ17. Tabla alba cu cifre pentru copii - joc educativ','BZ18. Tabla verde cu cifre pentru copii - invatarea numerelor'];
const best=t=>folders.map(f=>[f,X.rsxFolderScore(f,[t],folders)]).sort((a,b)=>b[1]-a[1])[0][0];
eq('folderul produsului sugerat după titlul dosarului',[best('Tablă verde cu cifre pentru copii, joc educativ numere'),best('Tablă albă cu cifre pentru copii, joc educativ matematică')],[folders[2],folders[1]]);
eq('prefixul „BZn.” nu contează la potrivire (folder „BZ20” gol)',X.rsxFolderScore('BZ20',['BZ20 ceva'],folders),0);
eq('mașinuța nu ajunge la o tablă',best('Mașinuță sport coupe roșie metalică, uși funcționale'),folders[0]);
eq('folder nou: următorul număr BZ, fără caractere interzise',X.rsxNextBzName(folders,'Set 9 mașinuțe / remorcă: 10 cm'),'BZ19. Set 9 mașinuțe remorcă 10 cm');
eq('pagina publică ignoră pozele doar locale',/\/\^https\?:\\\/\\\/\/i\.test\(String\(u\)\)/.test(api('product-page.js')),true);
eq('adăugarea în „Poze selectate”: întâi local, fără folder → urcare directă fără blocaj (#892), comprimat',[/rsxAddLocalBlobs\(l,imgs,label\)/.test(src),/Urc totuși/.test(src),/rsxCompressForUpload\(blob\)/.test(src)],[true,false,true]);
eq('„Link public produs” urcă pozele locale înainte de salvare',/await rsxPublishLocal\(l,\{interactive:true\}\);   \/\/ #878/.test(src),true);

console.log('\n— #879 Galeria AI pe SSD + migrarea ai_images —');
const M=require('./migrate-ai-images.js');
eq('id-urile ai_images din orice câmp (absolut / relativ, fără dubluri)',M.aiIdsIn({images:['https://x.vercel.app/api/ai-image?id=12','/api/ai-image?id=7'],d:'<img src="/api/ai-image?id=12">'}),[12,7]);
const rr=M.replaceAiUrls({images:['https://g.vercel.app/api/ai-image?id=12','/api/ai-image?id=8'],html:'<img src="https://g.vercel.app/api/ai-image?id=12">'},{12:'https://s/ai-12.jpg'});
eq('înlocuirea linkurilor: doar id-urile cu URL nou, peste tot (inclusiv în HTML)',[rr.n,rr.value],[2,{images:['https://s/ai-12.jpg','/api/ai-image?id=8'],html:'<img src="https://s/ai-12.jpg">'}]);
eq('fără potriviri → aceeași valoare, n=0',M.replaceAiUrls({a:1},{1:'x'}),{value:{a:1},n:0});
eq('server: store:false întoarce poza fără s-o salveze în ai_images',/if\(req\.body\?\.store===false\)return res\.status\(200\)\.json\(\{b64/.test(api('ai-image.js')),true);
eq('aplicația: generarea cu folder legat cere store:false și scrie pe SSD; „Înlocuiește” la fel',[/\.\.\.\(loc\?\{store:false\}:\{\}\)/.test(src),/rsxStoreGalleryBlob\(projectId,f,blob\)/.test(src),/rsxStoreGalleryBlob\(projectId,f,file\)/.test(src)],[true,true,true]);
eq('migrarea: --clear doar cu --yes și după verificare',[/--yes/.test(fs.readFileSync(path.join(__dirname,'migrate-ai-images.js'),'utf8')),/if\(!\(await verify\(s\)\)\)/.test(fs.readFileSync(path.join(__dirname,'migrate-ai-images.js'),'utf8'))],[true,true]);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);

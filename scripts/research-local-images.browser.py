#!/usr/bin/env python3
"""Test în browser pentru pozele locale din Research (Update #878). Cere serverul local cu api/ (implicit :8791, argument 1 = port).
Folderul legat = folder privat al browserului (OPFS, același API ca un folder de pe SSD). Toate scrierile (bază, Storage, dosar) sunt
interceptate — nimic real nu se modifică. Rulează: python3 scripts/research-local-images.browser.py [port]"""
import asyncio,json,sys
from playwright.async_api import async_playwright
PORT=sys.argv[1] if len(sys.argv)>1 else '8791'
failed=0
def eq(n,a,b):
    global failed
    ok=a==b
    if not ok: failed+=1
    print(('OK   ' if ok else 'FAIL ')+n+('' if ok else f'\n       primit:   {a!r}\n       așteptat: {b!r}'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1300,'height':1000}); pg=await ctx.new_page()
        errs=[]; up=[]; saves=[]; dialogs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        async def on_dialog(d):
            dialogs.append(d.message[:60]); await (d.accept() if 'Urc ' in d.message and 'totuși' not in d.message else d.dismiss())
        pg.on('dialog',lambda d:asyncio.ensure_future(on_dialog(d)))
        async def rest(r):
            if r.request.method=='GET': await r.continue_()
            else: await r.fulfill(status=200,content_type='application/json',body='[]')
        await pg.route('**/rest/v1/**',rest)
        async def storage(r):
            if r.request.method=='POST': up.append(len(r.request.post_data_buffer or b'')); await r.fulfill(status=200,content_type='application/json',body='{}')
            else: await r.continue_()
        await pg.route('**/storage/v1/object/**',storage)
        async def rp(r):
            bd=r.request.post_data or ''
            if r.request.method=='POST' and not any(a in bd for a in ['get_full','hydrate_project','ean_pool']):
                saves.append(len(bd)); await r.fulfill(status=200,content_type='application/json',body='{"project":{}}'); return
            await r.continue_()
        await pg.route('**/api/research-projects**',rp)
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('typeof sbReady!=="undefined"&&sbReady&&P.length>0',timeout=90000)
        await pg.evaluate("goPage('research',document.querySelector('[onclick*=research]'))"); await pg.wait_for_function('researchProjectsLoaded&&!researchProjectsLoading',timeout=90000)
        pid=await pg.evaluate("(()=>{const p=researchProjects.find(x=>/coupe ro/i.test(x.title)&&x.listing&&x.listing.title)||researchProjects.find(x=>x.listing&&x.listing.title);const l=p.listing;delete l.local_folder;delete l.local_images;showSavedProjectListing(p.id);return p.id})()")
        await pg.wait_for_timeout(1500)
        # folderul „legat” = OPFS, cu un folder de produs și unul străin
        st=await pg.evaluate("""async()=>{const root=await navigator.storage.getDirectory();
          for await(const [n] of root.entries())await root.removeEntry(n,{recursive:true});
          await root.getDirectoryHandle('BZ9. Mașinuță metalică sport coupe roșie, 15.5x7 cm, uși funcționale',{create:true});
          await root.getDirectoryHandle('BZ17. Tabla alba cu cifre pentru copii - joc educativ',{create:true});
          await idbSet('kv','rsx_dir',root);rsxDir=null;rsxLocalSubCache=null;return await rsxDirInit()}""")
        eq('folderul legat (din IndexedDB) are permisiune',st,'granted')
        r=await pg.evaluate("""async()=>{const mk=(c,w,h,name)=>new Promise(res=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d');x.fillStyle=c;x.fillRect(0,0,w,h);for(let i=0;i<4000;i++){x.fillStyle='#'+((Math.random()*0xffffff)|0).toString(16).padStart(6,'0');x.fillRect(Math.random()*w,Math.random()*h,6,6);}cv.toBlob(b=>res(new File([b],name,{type:'image/png'})),'image/png')});
          window.__files=[await mk('#c33',2400,1800,'poza-1.png'),await mk('#36c',1200,1500,'poza-2.png'),await mk('#3a3',900,900,'poza-3.png')];
          const n=await poolAddImageBlobs(window.__files,'din calculator');const l=listingData;
          const dir=await rsxDir.getDirectoryHandle(l.local_folder);const sub=await dir.getDirectoryHandle('2. Emag');const files=[];for await(const [k] of sub.entries())files.push(k);
          const thumbs=await Promise.all(Object.keys(l.local_images).map(h=>idbGet('thumbs',h)));
          return{n,folder:l.local_folder,local:l.images.filter(rsxIsLocal).length,files:files.sort(),thumbs:thumbs.map(t=>t&&t.size<60000),meta:Object.values(l.local_images).map(m=>[m.w,m.h,m.sub])}}""")
        eq('3 poze adăugate, folderul produsului ales singur după titlu',[r['n'],r['folder'][:4],r['local']],[3,'BZ9.',3])
        eq('fișierele scrise pe „SSD”, în „2. Emag”',r['files'],['poza-1.png','poza-2.png','poza-3.png'])
        eq('miniaturi mici în IndexedDB + dimensiunile reale',[r['thumbs'],r['meta']],[[True,True,True],[[2400,1800,'2. Emag'],[1200,1500,'2. Emag'],[900,900,'2. Emag']]])
        eq('nimic urcat în Storage; anunțul salvat e mic (doar referințe)',[len(up),max(saves)<400000],[0,True])
        await pg.wait_for_timeout(1500)
        cards=await pg.evaluate("[...document.querySelectorAll('.pool-card img')].filter(i=>i.dataset.localHash).map(i=>[i.src.slice(0,5),i.dataset.realW,(i.parentNode.querySelector('.img-dim-badge')||{}).textContent])")
        eq('„Poze selectate”: cele 3 locale afișate din miniatura locală (blob:), cu rezoluția reală',cards,[['blob:','2400','2400×1800 ✓'],['blob:','1200','1200×1500 ✓'],['blob:','900','900×900 ✓']])
        bar=await pg.evaluate("(document.getElementById('rsx-localbar')||{}).textContent||''")
        eq('bara „💾 Poze locale” arată folderul și butonul de urcare',['BZ9.' in bar,'Urcă pentru eMAG (3)' in bar],[True,True])
        n2=await pg.evaluate("poolAddImageBlobs([window.__files[0]],'din calculator').then(()=>listingData.images.filter(rsxIsLocal).length)")
        eq('aceeași poză adăugată din nou → fără dublură, fără fișier nou',n2,3)
        ready=await pg.evaluate("emgReadyChecks(listingData,researchProjects.find(p=>p.id==listingProjectId)).filter(c=>c.k==='localimg').map(c=>c.ok)")
        eq('„Gata de eMAG”: avertizează că pozele sunt doar pe SSD',ready,[False])
        await pg.evaluate("rsxPublishLocalBtn()"); await pg.wait_for_timeout(4000)
        res=await pg.evaluate("({imgs:listingData.images.filter(rsxIsLocal).length,urls:Object.values(listingData.local_images).filter(m=>m.url).length,ready:emgReadyChecks(listingData,researchProjects.find(p=>p.id==listingProjectId)).filter(c=>c.k==='localimg').length})")
        eq('„⬆ Urcă pentru eMAG”: 3 poze urcate, comprimate (< 360 KB fiecare)',[len(up),all(x<360*1024 for x in up)],[3,True])
        eq('după urcare: anunțul are URL-uri, nu mai rămâne nimic doar local',[res['imgs'],res['urls'],res['ready']],[0,3,0])
        await pg.wait_for_timeout(1500)
        src=await pg.evaluate("[...document.querySelectorAll('.pool-card img')].filter(i=>i.dataset.localHash).map(i=>i.src.slice(0,5))")
        eq('pozele urcate se afișează tot din miniatura locală (fără descărcare din Supabase)',src,['blob:','blob:','blob:'])
        await pg.evaluate("rsxPublishLocalBtn()"); await pg.wait_for_timeout(1500)
        eq('a doua urcare nu mai urcă nimic (o singură dată per poză)',len(up),3)
        # #879: galeria AI pe SSD — generare (server cu store:false, simulat) + „Înlocuiește” manual
        aicalls=[]
        async def aiimg(r):
            bd=json.loads(r.request.post_data or '{}'); aicalls.append({k:bd.get(k) for k in ('store','imageData') if k in bd})
            png=await pg.evaluate("(()=>{const c=document.createElement('canvas');c.width=1024;c.height=1024;const x=c.getContext('2d');x.fillStyle='#a5f';x.fillRect(0,0,1024,1024);return c.toDataURL('image/png').split(',')[1]})()")
            await r.fulfill(status=200,content_type='application/json',body=json.dumps({'b64':png,'mime':'image/png'} if bd.get('store') is False else {'id':1,'url':'/api/ai-image?id=1'}))
        await pg.route('**/api/ai-image**',aiimg)
        await pg.route('**/api/openai**',lambda r:asyncio.ensure_future(r.fulfill(status=200,content_type='application/json',body=json.dumps({'text':'{"identity_score":95,"recommendation":"approve","issues":[]}'}))))
        g=await pg.evaluate("""async()=>{const pid=listingProjectId,g=galleryFor(pid);g.refImages=['https://example.com/a.jpg'];g.settings=g.settings||{};
          const f={position:3,type:'lifestyle',title:'Copil în parc',generation_prompt:'x',status:'planned',enabled:true};g.plan=[f];
          await generateOneGalleryImage(pid,f);
          const l=listingData,m=l.local_images[rsxLocalHash(f.url)]||{};
          const dir=await rsxDir.getDirectoryHandle(l.local_folder),sub=await dir.getDirectoryHandle('2. Emag');const names=[];for await(const [k] of sub.entries())names.push(k);
          const v={position:9,type:'vinted',title:'Vinted — pe pat',status:'generated',enabled:true};g.plan.push(v);
          const file=new File([await (await fetch('data:image/png;base64,'+(await new Promise(r=>{const c=document.createElement('canvas');c.width=800;c.height=1000;c.toBlob(b=>{const fr=new FileReader();fr.onload=()=>r(fr.result.split(',')[1]);fr.readAsDataURL(b)})}))) ).blob()],'chatgpt.png',{type:'image/png'});
          await replaceGalleryFrameImage(pid,1,{target:{files:[file],value:''}});
          const root=[];for await(const [k,h] of dir.entries())if(h.kind==='file')root.push(k);
          return{url:f.url.slice(0,6),status:f.status,file:m.file,sub:m.sub,names:names.filter(n=>n.startsWith('galerie')),vurl:v.url.slice(0,6),vroot:root.filter(n=>/^[12]-0\d-/.test(n))}}""")
        eq('generare AI cu folder legat: cerută cu store:false, scrisă în „2. Emag”, referință locală',[g['url'],g['status'],g['sub'],g['names']],['local:','generated','2. Emag',['galerie_foto_3_copil_in_parc.png']])
        eq('„Înlocuiește” (poza din ChatGPT) pe un cadru Vinted: în folderul produsului (#880: 1-01-coperta), fără ai_images',[g['vurl'],g['vroot'],[c for c in aicalls if 'imageData' in c]],['local:',['1-01-coperta.png'],[]])
        eq('serverul AI chemat o singură dată, cu store:false',aicalls,[{'store':False}])
        # fără folder legat: #892 — urcă direct, fără întrebare
        n3=await pg.evaluate("(async()=>{rsxDir=null;await idbSet('kv','rsx_dir',null);rsxDirPerm='none';return await poolAddImageBlobs([window.__files[1]],'din calculator')})()")
        eq('fără folder legat: urcă direct, fără întrebare (#892)',[n3,len(up),any('Poze locale indisponibile' in d for d in dialogs)],[1,4,False])
        eq('fără erori JS',errs,[])
        await b.close()
    print(f'\n{failed} TESTE EȘUATE' if failed else '\nToate testele au trecut.')
    sys.exit(1 if failed else 0)
asyncio.run(main())

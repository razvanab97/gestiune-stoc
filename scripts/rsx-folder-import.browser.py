#!/usr/bin/env python3
"""Test în browser Update #891/#892: „🔁 schimbă folderul legat” + „📥 Pozele din folder” (pozele deja salvate în folderul produsului → „Poze selectate”
și descrierea amplă, fără copiere). Cere serverul local cu api/ (port 8791). Folder = OPFS; scrieri interceptate; AI simulat.
Rulează: python3 scripts/rsx-folder-import.browser.py"""
import asyncio,json,sys
from playwright.async_api import async_playwright
PORT=sys.argv[1] if len(sys.argv)>1 else '8791';failed=0
def eq(n,a,b):
    global failed
    ok=a==b
    if not ok: failed+=1
    print(('OK   ' if ok else 'FAIL ')+n+('' if ok else f'\n       primit:   {a!r}\n       așteptat: {b!r}'))
SECTIONS={'sections':[{'heading':h,'paragraphs':['Text despre '+h+'.']} for h in ['Unu','Doi','Trei','Patru','Cinci','Sase']]}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();ctx=await b.new_context(viewport={'width':1300,'height':1000});pg=await ctx.new_page()
        errs=[];writes=[];ai=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.on('dialog',lambda d:asyncio.ensure_future(d.dismiss()))
        async def block(r):
            if r.request.method=='GET': await r.continue_()
            else: writes.append(r.request.url[:80]); await r.fulfill(status=200,content_type='application/json',body='[]')
        await pg.route('**/rest/v1/**',block); await pg.route('**/storage/v1/**',block)
        async def api(r):
            u=r.request.url
            if '/api/openai' in u:
                if 'Traduce în română titlurile' in (r.request.post_data or ''):   # traducerea titlurilor de comenzi (pornește singură la încărcare, după datele reale) — nu e a testului
                    await r.fulfill(status=200,content_type='application/json',body=json.dumps({'content':[{'type':'text','text':'[]'}]})); return
                ai.append(1)
                txt=json.dumps(SECTIONS) if len(ai)==1 else json.dumps({'poze':[{'index':i,'subiect':'poza '+str(i),'sectiune':min(i,5)} for i in range(3)]})
                await r.fulfill(status=200,content_type='application/json',body=json.dumps({'content':[{'type':'text','text':txt}]})); return
            bd=r.request.post_data or ''
            if r.request.method!='GET' and not any(a in bd for a in ['get_full','hydrate_project','ean_pool']):
                writes.append(u[:80]); await r.fulfill(status=200,content_type='application/json',body='{"project":{},"ok":true}'); return
            await r.continue_()
        await pg.route('**/api/**',api)
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('typeof sbReady!=="undefined"&&sbReady&&P.length>0',timeout=90000)
        eq('rădăcină = subfolder recunoscută',await pg.evaluate("['2. Emag','1. poze platforma','BZ20. Joc','05 Vinted - de listat','Produse',''].map(rsxRootLooksSub)"),[True,True,True,False,False,False])
        await pg.evaluate("goPage('research',document.querySelector('[onclick*=research]'))"); await pg.wait_for_function('researchProjectsLoaded&&!researchProjectsLoading',timeout=90000)
        await pg.evaluate("(()=>{const p=researchProjects.find(x=>x.listing&&x.listing.title);const l=p.listing;delete l.local_folder;delete l.local_images;showSavedProjectListing(p.id);})()")
        await pg.wait_for_timeout(2500)
        await pg.evaluate("""async()=>{const root=await navigator.storage.getDirectory();for await(const [n] of root.entries())await root.removeEntry(n,{recursive:true});
          const prod=await root.getDirectoryHandle('BZ21. Joc test',{create:true});
          const mk=(c)=>new Promise(res=>{const cv=document.createElement('canvas');cv.width=900;cv.height=900;const x=cv.getContext('2d');x.fillStyle=c;x.fillRect(0,0,900,900);cv.toBlob(res,'image/jpeg',0.9)});
          const put=async(sub,name,c)=>{const d=sub?await prod.getDirectoryHandle(sub,{create:true}):prod;const w=await(await d.getFileHandle(name,{create:true})).createWritable();await w.write(await mk(c));await w.close();};
          await put('1. poze platforma','BZ21-10.jpg','#c33');await put('1. poze platforma','BZ21-02.jpg','#36c');await put('1. poze platforma','BZ21-01.jpg','#3a3');
          await put('1. poze platforma','.DS_Store.jpg','#000');await put('2. Emag','01-Coperta.jpg','#fa0');await put('','1-01-coperta.jpg','#0aa');
          await idbSet('kv','rsx_dir',root);rsxDir=null;rsxLocalSubCache=null;await rsxDirInit();
          const l=listingData;l.local_folder='BZ21. Joc test';l.images=[];l.removed_pool_images=[];l.description_html='<p>fără poze</p>';rsxLocalRefreshUi();}""")
        bar=await pg.evaluate("document.getElementById('rsx-localbar').textContent")
        eq('bara are „schimbă folderul legat” și „Pozele din folder”',['schimbă folderul legat' in bar,'Pozele din folder' in bar],[True,True])
        await pg.evaluate("rsxImportPick()"); await pg.wait_for_timeout(600)
        btns=await pg.evaluate("[...document.querySelectorAll('#rsx-folder-import button')].map(b=>b.textContent.trim()+(b.disabled?' [x]':''))")
        eq('alegere pe subfoldere cu numărul de poze',btns,['📥 2. Emag (1)','📥 1. poze platforma (3)','📥 folderul produsului (Vinted) (1)'])
        await pg.evaluate("rsxImportFromFolder('1. poze platforma')"); await pg.wait_for_timeout(1500)
        r=await pg.evaluate("""async()=>{const l=listingData,loc=l.images.filter(rsxIsLocal).map(u=>l.local_images[rsxLocalHash(u)]);
          const d=await(await(await navigator.storage.getDirectory()).getDirectoryHandle('BZ21. Joc test'));const cnt=async s=>{const out=[];for await(const[n]of(await d.getDirectoryHandle(s)).entries())out.push(n);return out.sort();};
          return{files:loc.map(m=>m.sub+'/'+m.file),emag:await cnt('2. Emag'),plat:await cnt('1. poze platforma')}}""")
        eq('cele 3 poze aduse în ordine naturală, din subfolderul lor',r['files'],['1. poze platforma/BZ21-01.jpg','1. poze platforma/BZ21-02.jpg','1. poze platforma/BZ21-10.jpg'])
        eq('niciun fișier copiat sau rescris pe SSD',[r['emag'],r['plat']],[['01-Coperta.jpg'],['.DS_Store.jpg','BZ21-01.jpg','BZ21-02.jpg','BZ21-10.jpg']])
        await pg.evaluate("rsxImportFromFolder('1. poze platforma')"); await pg.wait_for_timeout(800)
        eq('a doua oară nu se dublează',await pg.evaluate("listingData.images.filter(rsxIsLocal).length"),3)
        await pg.evaluate("rsxImportPick()"); await pg.wait_for_timeout(600)
        eq('după import butonul arată 0 poze noi (dezactivat)',await pg.evaluate("[...document.querySelectorAll('#rsx-folder-import button')][1].textContent.trim()+[...document.querySelectorAll('#rsx-folder-import button')][1].disabled"),'📥 1. poze platforma (0/3)true')
        await pg.evaluate("richDescriptionGenerate(null)"); await pg.wait_for_timeout(3000)
        n=await pg.evaluate("[...listingData.description_html.matchAll(/<img src=\"(local:[a-f0-9]+)\"/g)].length")
        eq('descrierea amplă are pozele aduse din folder',n,3)
        eq('fără scrieri în Supabase Storage (import din folder)',[w for w in writes if 'storage' in w],[])
        # #892: fără folderul produsului ales → poza din calculator se urcă direct, fără blocaj și fără confirm
        dialogs=[];pg.on('dialog',lambda d:dialogs.append(d.message))
        r=await pg.evaluate("""async()=>{const l=listingData;l.local_folder=null;l.title='zzqx xqzz';const before=l.images.length;
          const b=await new Promise(res=>{const cv=document.createElement('canvas');cv.width=800;cv.height=800;cv.getContext('2d').fillRect(0,0,800,800);cv.toBlob(x=>res(new File([x],'pc.png',{type:'image/png'})),'image/png')});
          const n=await poolAddImageBlobs([b],'din calculator');return{n,added:l.images.length-before,last:l.images[l.images.length-1]||''}}""")
        eq('fără folder ales: poza se urcă direct și apare în „Poze selectate”',[r['n'],r['added'],'/storage/v1/object/public/product-images/' in r['last']],[1,1,True])
        eq('fără fereastră de confirmare',dialogs,[])
        # #893: alegerea folderului aduce singură pozele (2. Emag are 1 poză → aceea; apoi 1. poze platforma la a doua alegere, dacă 2. Emag e deja adus)
        r=await pg.evaluate("""async()=>{const l=listingData;l.local_folder=null;l.images=[];l.local_images={};rsxLocalSubCache=null;
          await rsxPickFolder();document.getElementById('rsx-folder-sel').value='BZ21. Joc test';await rsxSetFolder();const a=l.images.filter(rsxIsLocal).map(u=>l.local_images[rsxLocalHash(u)].file);
          await rsxPickFolder();document.getElementById('rsx-folder-sel').value='BZ21. Joc test';await rsxSetFolder();const b=l.images.filter(rsxIsLocal).map(u=>l.local_images[rsxLocalHash(u)].file);return[a,b]}""")
        eq('alegerea folderului aduce singură pozele (întâi 2. Emag, apoi platforma)',r,[['01-Coperta.jpg'],['01-Coperta.jpg','BZ21-01.jpg','BZ21-02.jpg','BZ21-10.jpg']])
        # #894: rădăcină greșită refuzată / tratată ca nelegată; folderul produsului inexistent → găsit singur, fără să se creeze nimic
        r=await pg.evaluate("""async()=>{const root=await navigator.storage.getDirectory(),prod=await root.getDirectoryHandle('BZ21. Joc test'),em=await prod.getDirectoryHandle('2. Emag');
          return[await rsxRootProblem(root),await rsxRootProblem(prod),await rsxRootProblem(em),rsxRootLooksSub('IMP05. Pistol'),rsxRootLooksSub('05 Vinted - de listat')]}""")
        eq('rsxRootProblem: rădăcina bună / folder produs / 2. Emag',r,['','product','sub',True,False])
        r=await pg.evaluate("""async()=>{const root=await navigator.storage.getDirectory(),em=await(await root.getDirectoryHandle('BZ21. Joc test')).getDirectoryHandle('2. Emag');
          await idbSet('kv','rsx_dir',em);rsxDir=null;rsxRootCheckedFor=null;rsxLocalSubCache=null;const st=await rsxDirInit();const l=listingData;l.local_folder='BZ21. Joc test';rsxLocalRefreshUi();
          const bar=document.getElementById('rsx-localbar').textContent;const before=l.images.length;
          const b=await new Promise(res=>{const cv=document.createElement('canvas');cv.width=500;cv.height=500;cv.getContext('2d').fillRect(0,0,500,500);cv.toBlob(x=>res(new File([x],'pc2.png',{type:'image/png'})),'image/png')});
          const n=await poolAddImageBlobs([b],'din calculator');const last=l.images[l.images.length-1]||'';
          const kids=[];for await(const[k]of em.entries())kids.push(k);
          return{st,warn:bar.includes('Folder legat greșit'),relink:bar.includes('05 Vinted - de listat'),n,remote:last.includes('/storage/v1/object/public/'),kids:kids.sort()}}""")
        eq('rădăcina „2. Emag” = stare bad, bară cu avertisment, poza urcată direct, nimic scris în 2. Emag',r,{'st':'bad','warn':True,'relink':True,'n':1,'remote':True,'kids':['01-Coperta.jpg']})
        r=await pg.evaluate("""async()=>{const root=await navigator.storage.getDirectory();await idbSet('kv','rsx_dir',root);rsxDir=null;rsxRootCheckedFor=null;rsxLocalSubCache=null;await rsxDirInit();
          const l=listingData;l.local_folder='BZ1. Joc test inexistent';l.title='Joc test';l.images=[];l.local_images={};
          const r0=await rsxAddLocalBlobs(l,[new File([new Uint8Array([1,2,3])],'x.jpg',{type:'image/jpeg'})],'x');
          rsxHealDone.clear();rsxLocalRefreshUi();for(let i=0;i<40&&l.local_folder!=='BZ21. Joc test';i++)await new Promise(r=>setTimeout(r,100));await new Promise(r=>setTimeout(r,1200));
          const kids=[];for await(const[k]of root.entries())kids.push(k);
          return{r0,folder:l.local_folder,imgs:l.images.filter(rsxIsLocal).length,kids,bar:document.getElementById('rsx-localbar').textContent.includes('BZ21. Joc test')}}""")
        eq('folder inexistent: nu se creează; se găsește singur BZ21 și se aduc pozele',r,{'r0':None,'folder':'BZ21. Joc test','imgs':1,'kids':['BZ21. Joc test'],'bar':True})
        r=await pg.evaluate("""async()=>{const l=listingData;l.local_folder='BZ9. Altceva complet diferit';l.title='zzqx';rsxHealDone.clear();rsxLocalSubCache=null;rsxLocalRefreshUi();await new Promise(r=>setTimeout(r,800));
          const t=document.getElementById('rsx-localbar').textContent;return[l.local_folder,t.includes('nu există în'),t.includes('Alege folderul produsului')]}""")
        eq('folder inexistent și fără potrivire: rămâne, bara îl arată „nu există” + Alege',r,['BZ9. Altceva complet diferit',True,True])
        eq('fără erori JS',errs,[])
        await b.close()
    print(f'\n{failed} TESTE EȘUATE' if failed else '\nToate testele au trecut.'); sys.exit(1 if failed else 0)
asyncio.run(main())

#!/usr/bin/env python3
"""Test în browser pentru cele DOUĂ postări Vinted (Update #880): galeria cu 2 seturi × 3 cadre (dosar vechi cu 4 cadre → + Adaugă,
Recreează doar setul acesta, Copiază toate pe postare), pozele pe „SSD” cu numele 1-01-coperta…, cele 2 anunțuri text (AI simulat),
„Salvează descrierile pe SSD” (fișier existent → doar cu confirmare; „0. Descriere.rtf” neatins; prețul doar în fișier).
Folderul legat = OPFS (folder privat al browserului). TOATE scrierile (bază, Storage, dosar, AI) sunt interceptate — nimic real nu se
modifică. Cere serverul local cu api/ (implicit :8791). Rulează: python3 scripts/vinted-two-posts.browser.py [port]"""
import asyncio,json,sys
from playwright.async_api import async_playwright
PORT=sys.argv[1] if len(sys.argv)>1 else '8791'
failed=0
def eq(n,a,b):
    global failed
    ok=a==b
    if not ok: failed+=1
    print(('OK   ' if ok else 'FAIL ')+n+('' if ok else f'\n       primit:   {a!r}\n       așteptat: {b!r}'))
ANS=[{'title':'Masinuta metalica SUV grena, 15,5x7 cm','description':'Vand masinuta metalica tip SUV, noua, cu eticheta.\n\nAre usi care se deschid. Imi poti scrie daca ai intrebari.'},
     {'title':'SUV de jucarie din metal, culoare grena','description':'Cauti un cadou pentru un mic pasionat de masini? Model nou, cu eticheta, 15,5 x 7 cm.'},
     {'title':'Jucarie SUV metalica grena','description':'Model mic de colectie, cu finisaj metalizat si usi care se deschid.'}]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1300,'height':1000})
        await ctx.grant_permissions(['clipboard-read','clipboard-write'],origin=f'http://localhost:{PORT}')
        pg=await ctx.new_page()
        errs=[]; writes=[]; dialogs=[]; ai=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        async def on_dialog(d):
            dialogs.append(d.message[:70]); await (d.accept() if pg._accept else d.dismiss())
        pg._accept=False
        pg.on('dialog',lambda d:asyncio.ensure_future(on_dialog(d)))
        async def rest(r):
            if r.request.method=='GET': await r.continue_()
            else: writes.append(r.request.method+' '+r.request.url.split('/rest/v1/')[1][:40]); await r.fulfill(status=200,content_type='application/json',body='[]')
        await pg.route('**/rest/v1/**',rest)
        async def storage(r):
            if r.request.method!='GET': writes.append('storage'); await r.fulfill(status=200,content_type='application/json',body='{}')
            else: await r.continue_()
        await pg.route('**/storage/v1/object/**',storage)
        async def rp(r):
            bd=r.request.post_data or ''
            if r.request.method=='POST' and not any(a in bd for a in ['get_full','hydrate_project','ean_pool']):
                writes.append('research:'+(json.loads(bd).get('action') or '')); await r.fulfill(status=200,content_type='application/json',body='{"project":{}}'); return
            await r.continue_()
        await pg.route('**/api/research-projects**',rp)
        async def openai(r):
            if 'Traduce în română titlurile' in (r.request.post_data or ''):   # traducerea titlurilor de comenzi (pornește singură la încărcare, după datele reale) — nu e a testului
                await r.fulfill(status=200,content_type='application/json',body=json.dumps({'content':[{'type':'text','text':'[]'}]})); return
            ai.append(json.loads(r.request.post_data or '{}')['messages'][0]['content'])
            await r.fulfill(status=200,content_type='application/json',body=json.dumps({'content':[{'type':'text','text':json.dumps(ANS[len(ai)-1] if len(ai)<=len(ANS) else ANS[-1])}]}))
        await pg.route('**/api/openai**',openai)
        await pg.route('**/api/settings**',lambda r:r.fulfill(status=200,content_type='application/json',body='{}') if r.request.method=='POST' else r.continue_())
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('typeof sbReady!=="undefined"&&sbReady&&P.length>0',timeout=90000)
        await pg.evaluate("goPage('research',document.querySelector('[onclick*=research]'))"); await pg.wait_for_function('researchProjectsLoaded&&!researchProjectsLoading',timeout=90000)
        pid=await pg.evaluate("""(()=>{const p=researchProjects.find(x=>x.listing&&x.listing.title);const l=p.listing;delete l.local_folder;delete l.local_images;delete l.vinted;
          p.acquisition_price=22.71;p.links=[{platform:'furnizor',title:'Masinuta SUV grena 15,5x7 cm, usi functionale',description:'Metal, usi care se deschid',specs:{Material:'metal'},price:4.48,currency:'EUR'}];
          showSavedProjectListing(p.id);return p.id})()""")
        await pg.wait_for_timeout(2500)
        # OPFS = „SSD”, cu folderul produsului (are deja „0. Descriere.rtf” vechi și „1. Descriere Vinted.rtf” vechi)
        await pg.evaluate("""async()=>{const root=await navigator.storage.getDirectory();for await(const [n] of root.entries())await root.removeEntry(n,{recursive:true});
          const d=await root.getDirectoryHandle('BZ99. Produs test',{create:true});
          for(const [n,t] of [['0. Descriere.rtf','{\\\\rtf1 VECHI0}'],['1. Descriere Vinted.rtf','{\\\\rtf1 VECHI1}']]){const w=await (await d.getFileHandle(n,{create:true})).createWritable();await w.write(t);await w.close();}
          await idbSet('kv','rsx_dir',root);rsxDir=null;rsxLocalSubCache=null;await rsxDirInit();listingData.local_folder='BZ99. Produs test';researchProjects.find(p=>p.id==listingProjectId).listing=listingData;}""")
        # ── galeria: dosar vechi cu 4 cadre Vinted
        r=await pg.evaluate(f"""(()=>{{const g=galleryFor({pid});g.refImages=['https://x/r.jpg'];g.settings={{...g.settings,frameMeta:{{}},copied:{{}}}};
          g.plan=[{{position:1,type:'hero',title:'Principala',enabled:true,status:'planned',url:'https://x/h.jpg'}},
            ...[['Vinted — pe pat',9],['Vinted — pe masă / podea',10],['Vinted — detaliu de aproape',11],['Vinted — altă parte / ce primești',12]].map(([t,p])=>({{position:p,type:'vinted',title:t,vhome:'warm',vlight:'morning',enabled:true,status:'planned',reference_images:[]}}))];
          let box=document.getElementById('t-gal');if(!box){{box=document.createElement('div');box.id='t-gal';document.body.prepend(box);}}box.innerHTML=galleryInnerHtml({pid});
          return{{groups:[...box.querySelectorAll('.gpc-group b')].map(x=>x.textContent),add:([...box.querySelectorAll('button')].find(x=>/Adaugă cadrele Vinted lipsă/.test(x.textContent))||{{}}).textContent}}}})()""")
        eq('dosar vechi: se deschide cu un grup „Vinted – Postarea 1” (4 cadre) și „+ Adaugă cadrele Vinted lipsă (3)”',[r['groups'],(r['add'] or '').strip()],[['eMAG / Trendyol','📱 Vinted – Postarea 1 · din dreapta'],'+ Adaugă cadrele Vinted lipsă (3)'])
        r=await pg.evaluate(f"""(async()=>{{await galleryAddVintedFrames({pid});const g=galleryFor({pid});const box=document.getElementById('t-gal');box.innerHTML=galleryInnerHtml({pid});
          const v=g.plan.filter(galleryIsVinted);return{{groups:[...box.querySelectorAll('.gpc-group b')].map(x=>x.textContent),n:[1,2].map(s=>v.filter(f=>galleryVintedSetOf(f)===s).length),
          homes:[1,2].map(s=>v.find(f=>galleryVintedSetOf(f)===s).vhome),t2:v.filter(f=>galleryVintedSetOf(f)===2).map(f=>f.title),recBtns:[...box.querySelectorAll('button')].filter(x=>/Recreează doar setul acesta/.test(x.textContent)).length,
          copy:[...box.querySelectorAll('.gpc-copyall')].map(x=>x.textContent.trim())}}}})()""")
        eq('+ Adaugă → Postarea 2 cu 3 cadre din stânga (copertă, lateral, spate cu cutia), în altă casă; setul vechi rămâne (4)',[r['groups'][1:],r['n'],r['homes'][0],r['homes'][1]!='warm',r['t2']],[['📱 Vinted – Postarea 1 · din dreapta','📱 Vinted – Postarea 2 · din stânga'],[4,3],'warm',True,['Vinted — copertă, din stânga','Vinted — lateral stânga','Vinted — din spate cu cutia, stânga']])
        eq('fiecare postare: „Copiază toate (N)” + „↻ Recreează doar setul acesta”',[r['copy'],r['recBtns']],[['📋 Copiază toate (1)','📋 Copiază toate (4)','📋 Copiază toate (3)'],2])
        await pg.evaluate("document.querySelectorAll('#t-gal .gpc-copyall')[2].click()"); await pg.wait_for_timeout(500)
        clip=await pg.evaluate("navigator.clipboard.readText()")
        eq('„Copiază toate (3)” pe Postarea 2 → exact cele 3 prompturi ale ei (Vinted, telefon, din stânga, cutia la a 3-a)',[clip.count('SMARTPHONE photo'),clip.startswith('1. '),'\n\n2. ' in clip.replace('────────────────────\n\n',''),'3. ' in clip,'FRONT-LEFT' in clip,'LEFT side' in clip,'REAR-LEFT' in clip,'RIGHT' in clip],[3,True,True,True,True,True,True,False])
        before=await pg.evaluate(f"JSON.stringify(galleryFor({pid}).plan.filter(f=>!galleryIsVinted(f)||galleryVintedSetOf(f)===1).map(f=>[f.title,f.position,f.vhome,f.url||null]))")
        r=await pg.evaluate(f"""(async()=>{{const g=galleryFor({pid});const old2=g.plan.filter(f=>galleryIsVinted(f)&&galleryVintedSetOf(f)===2).map(f=>f.vspot+'|'+f.vhome);await galleryRecreateVinted({pid},2);
          const v2=g.plan.filter(f=>galleryIsVinted(f)&&galleryVintedSetOf(f)===2),v1=g.plan.filter(f=>galleryIsVinted(f)&&galleryVintedSetOf(f)===1);
          return{{after:JSON.stringify(g.plan.filter(f=>!galleryIsVinted(f)||galleryVintedSetOf(f)===1).map(f=>[f.title,f.position,f.vhome,f.url||null])),n2:v2.length,newScenes:v2.every(f=>!old2.includes(f.vspot+'|'+f.vhome)&&!v1.some(x=>x.vspot===f.vspot||x.vhome===f.vhome)),meta:Object.values(g.settings.frameMeta||{{}}).map(m=>m.vset).filter(Boolean).sort().join('')}}}})()""")
        eq('„Recreează doar setul acesta” pe Postarea 2: Postarea 1 și eMAG neatinse; alt loc și altă casă (nici ale setului vechi, nici ale Postării 1)',[r['after']==before,r['n2'],r['newScenes']],[True,3,True])
        eq('setul fiecărui cadru e salvat în frameMeta (4× postarea 1, 3× postarea 2)',r['meta'],'1111222')
        # pozele Vinted pe „SSD”: nume 1-01-coperta … 2-03-detaliu
        names=await pg.evaluate(f"""(async()=>{{const g=galleryFor({pid});const mk=c=>new Promise(res=>{{const cv=document.createElement('canvas');cv.width=60;cv.height=80;const x=cv.getContext('2d');x.fillStyle=c;x.fillRect(0,0,60,80);cv.toBlob(res,'image/png')}});
          const v=g.plan.filter(galleryIsVinted);let i=0;for(const f of v){{f.url=await rsxStoreGalleryBlob({pid},f,await mk('#'+(100+i*111).toString(16).padStart(3,'0').slice(0,3)));i++;}}
          const d=await rsxDir.getDirectoryHandle('BZ99. Produs test');const out=[];for await(const [n,h] of d.entries())if(h.kind==='file')out.push(n);return out.sort()}})()""")
        eq('pozele Vinted direct în folderul produsului: 1-01-coperta … 1-04-spate (setul vechi), 2-01-coperta, 2-02-lateral, 2-03-spate; fișierele vechi rămân',names,
           ['0. Descriere.rtf','1-01-coperta.png','1-02-lateral.png','1-03-spate.png','1-04-spate.png','1. Descriere Vinted.rtf','2-01-coperta.png','2-02-lateral.png','2-03-spate.png'])
        # ── cele 2 anunțuri text
        await pg.evaluate("vintedGenerate()"); await pg.wait_for_function("listingData.vinted&&listingData.vinted.posts&&listingData.vinted.posts[1]",timeout=20000); await pg.wait_for_timeout(500)
        r=await pg.evaluate("""(()=>{const b=document.getElementById('vinted-box');return{t:[1,2].map(k=>(document.getElementById('vinted-title-'+k)||{}).value),
          d:[1,2].map(k=>(document.getElementById('vinted-desc-'+k)||{}).value),btn:[...b.querySelectorAll('button')].map(x=>x.textContent.trim()).filter(x=>/Regenerează postarea|SSD/.test(x)),
          other:/Cealaltă postare/.test(window.__x||'')}})()""")
        eq('„Generează cele 2 postări” → 2 postări afișate separat, titluri diferite',r['t'],[ANS[0]['title'],ANS[1]['title']])
        eq('butoane pe fiecare postare + „Salvează descrierile pe SSD”',r['btn'],['↻ Regenerează postarea 1','↻ Regenerează postarea 2','💾 Salvează descrierile pe SSD'])
        eq('AI: 2 cereri; a doua primește prima postare ca interzisă',[len(ai),'POSTAREA 2 din 2' in ai[1],'Cealaltă postare (celălalt cont): TITLU „'+ANS[0]['title'] in ai[1]],[2,True,True])
        eq('prețul de achiziție NU e în titluri/descrieri (textul public)',any(('22,71' in x or '4,48' in x) for x in r['t']+r['d']),False)
        await pg.evaluate("document.getElementById('vinted-desc-1').value+='\\nModificat de mine.'")
        await pg.evaluate("vintedGenerate(1)"); await pg.wait_for_function("listingData.vinted.posts[1].title==='"+ANS[2]['title']+"'",timeout=20000); await pg.wait_for_timeout(300)
        r=await pg.evaluate("[listingData.vinted.posts[0].description.endsWith('Modificat de mine.'),listingData.vinted.posts[0].title,listingData.vinted.posts[1].prev[0].title,document.getElementById('vinted-title-2').value]")
        eq('„↻ Regenerează postarea 2”: doar ea se schimbă; Postarea 1 (cu editarea mea nesalvată) rămâne',r,[True,ANS[0]['title'],ANS[1]['title'],ANS[2]['title']])
        # ── salvarea pe SSD: „1.” există → refuz → neatins; „2.” nou
        pg._accept=False; dialogs.clear()
        await pg.evaluate("vintedSaveToSsd()"); await pg.wait_for_timeout(1500)
        rd="""(async()=>{const d=await rsxDir.getDirectoryHandle('BZ99. Produs test');const o={};for(const n of ['0. Descriere.rtf','1. Descriere Vinted.rtf','2. Descriere Vinted.rtf']){try{o[n]=await (await (await d.getFileHandle(n)).getFile()).text()}catch(e){o[n]=null}}return o})()"""
        f=await pg.evaluate(rd)
        eq('fișier existent → întreabă; refuz → „1.” neatins, „2.” creat, „0. Descriere.rtf” neatins',[len(dialogs),'există deja' in (dialogs[0] if dialogs else ''),f['1. Descriere Vinted.rtf'],f['0. Descriere.rtf'],bool(f['2. Descriere Vinted.rtf'])],[1,True,'{\\rtf1 VECHI1}','{\\rtf1 VECHI0}',True])
        pg._accept=True; dialogs.clear()
        await pg.evaluate("vintedSaveToSsd()"); await pg.wait_for_timeout(1500)
        f=await pg.evaluate(rd)
        r1=f['1. Descriere Vinted.rtf'] or ''
        eq('accept → „1.” înlocuit; „2.” suprascris doar după încă o confirmare',[len(dialogs),r1.startswith('{\\rtf1'),'{\\b Pret achizitie: 4,48 EUR (22,71 RON)}' in r1,'--- NU COPIA PE VINTED CE E MAI SUS ---' in r1,'Masinuta metalica SUV grena' in r1,'Modificat de mine.' in r1,'Jucarie SUV metalica grena' in (f['2. Descriere Vinted.rtf'] or ''),f['0. Descriere.rtf']],
           [2,True,True,True,True,True,True,'{\\rtf1 VECHI0}'])
        eq('nicio scriere reală: doar cereri interceptate (fără ștergeri de poze)',[w for w in writes if w.startswith('DELETE') and 'product_generated_images?project_id' in w],[])
        eq('fără erori JavaScript',errs,[])
        import os
        if os.environ.get('SHOT'):   # SHOT=<folder> → capturi ale secțiunilor (galerie Vinted + anunțurile text)
            await pg.evaluate(f"document.getElementById('t-gal').innerHTML=galleryInnerHtml({pid})")
            for sel,n in [('#t-gal','vinted-galerie.png'),('#vinted-box','vinted-anunturi.png')]:
                el=await pg.query_selector(sel); await el.scroll_into_view_if_needed(); await el.screenshot(path=os.path.join(os.environ['SHOT'],n))
        await b.close()
    print(f'\n{failed} TESTE EȘUATE' if failed else '\nToate testele au trecut.'); sys.exit(1 if failed else 0)
asyncio.run(main())

#!/usr/bin/env python3
"""Test în browser Update #890: „Descriere amplă cu poze” cu pozele de pe SSD (local:). Cere serverul local cu api/ (port 8791).
Folder = OPFS; toate scrierile (bază, Storage, /api) interceptate; AI simulat. Rulează: python3 scripts/rich-desc-local.browser.py"""
import asyncio,json,sys
from playwright.async_api import async_playwright
PORT='8791';failed=0
def eq(n,a,b):
    global failed
    ok=a==b
    if not ok: failed+=1
    print(('OK   ' if ok else 'FAIL ')+n+('' if ok else f'\n       primit:   {a!r}\n       așteptat: {b!r}'))
SECTIONS={'sections':[{'heading':h,'paragraphs':['Text despre '+h+'.']} for h in ['Creativitate fără acuarele','Joacă repetabilă','Sprijină dezvoltarea','Ușor de folosit','Detalii esențiale','Întreținere simplă']]}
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
                bd=json.loads(r.request.post_data or '{}');ai.append(bd)
                txt=json.dumps(SECTIONS) if len(ai)==1 else json.dumps({'poze':[{'index':i,'subiect':'poza '+str(i),'sectiune':min(i,5)} for i in range(3)]})
                await r.fulfill(status=200,content_type='application/json',body=json.dumps({'content':[{'type':'text','text':txt}]})); return
            bd=r.request.post_data or ''
            if r.request.method!='GET' and not any(a in bd for a in ['get_full','hydrate_project','ean_pool']):
                writes.append(u[:80]); await r.fulfill(status=200,content_type='application/json',body='{"project":{},"ok":true}'); return
            await r.continue_()
        await pg.route('**/api/**',api)
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('typeof sbReady!=="undefined"&&sbReady&&P.length>0',timeout=90000)
        await pg.evaluate("goPage('research',document.querySelector('[onclick*=research]'))"); await pg.wait_for_function('researchProjectsLoaded&&!researchProjectsLoading',timeout=90000)
        await pg.evaluate("(()=>{const p=researchProjects.find(x=>x.listing&&x.listing.title);const l=p.listing;delete l.local_folder;delete l.local_images;showSavedProjectListing(p.id);})()")
        await pg.wait_for_timeout(2500)
        await pg.evaluate("""async()=>{const root=await navigator.storage.getDirectory();for await(const [n] of root.entries())await root.removeEntry(n,{recursive:true});
          await root.getDirectoryHandle('BZ1. '+String(listingData.title||'Produs').replace(/[\\/:*?"<>|]/g,' ').slice(0,90),{create:true});
          await idbSet('kv','rsx_dir',root);rsxDir=null;rsxLocalSubCache=null;await rsxDirInit();
          const l=listingData;l.local_folder=null;
          const mk=(c,name)=>new Promise(res=>{const cv=document.createElement('canvas');cv.width=1200;cv.height=1200;const x=cv.getContext('2d');x.fillStyle=c;x.fillRect(0,0,1200,1200);cv.toBlob(b=>res(new File([b],name,{type:'image/png'})),'image/png')});
          // doar pozele locale, ca în captură
          l.images=[];l.description_html='<h3>Vechi</h3><p>fără poze</p>';
          await poolAddImageBlobs([await mk('#c33','a.png'),await mk('#36c','b.png'),await mk('#3a3','c.png')],'din calculator');}""")
        await pg.wait_for_timeout(800)
        n_local=await pg.evaluate("listingData.images.filter(rsxIsLocal).length")
        eq('3 poze locale în „Poze selectate” (SSD), nimic urcat',n_local,3)
        await pg.evaluate("richDescriptionGenerate(null)"); await pg.wait_for_timeout(3000)
        r=await pg.evaluate("({imgs:[...listingData.description_html.matchAll(/<img src=\"(local:[a-f0-9]+)\"/g)].map(m=>m[1]),local:listingData.images.filter(rsxIsLocal),shown:[...document.querySelectorAll('#listing-html-raw')].length})")
        eq('descrierea amplă are cele 3 poze locale printre secțiuni',sorted(r['imgs']),sorted(r['local']))
        match=ai[1] if len(ai)>1 else {}
        parts=[c for m in match.get('messages',[]) for c in (m.get('content') if isinstance(m.get('content'),list) else [])]
        eq('potrivirea AI primește pozele ca miniaturi atașate (base64), nu „local:”',[[c['source']['type'] for c in parts if c.get('type')=='image'],'local:' in json.dumps(match)],[['base64']*3,False])
        pend=await pg.evaluate("rsxLocalRefsFor(listingData,listingData.images).length")
        eq('„Urcă pentru eMAG” le vede (3 de urcat)',pend,3)
        eq('fără erori JS',errs,[])
        await b.close()
    print(f'\n{failed} TESTE EȘUATE' if failed else '\nToate testele au trecut.'); sys.exit(1 if failed else 0)
asyncio.run(main())

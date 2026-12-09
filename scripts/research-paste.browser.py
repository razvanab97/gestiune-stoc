#!/usr/bin/env python3
"""Test în browser pentru bookmarkletul „📑 Preia produs” (Update #827) + fluxul „📋 Lipește date” din Research.
Cere serverul local pe :8790 (index.html). Paginile de produs sunt simulate; scrierile spre bază/API sunt interceptate.
Rulează: python3 scripts/research-paste.browser.py"""
import asyncio,json,sys
from urllib.parse import unquote
from playwright.async_api import async_playwright
PAGES={
'https://furnizor.test/p/buldozer':"""<html><head><meta property="og:title" content="OG titlu (nu trebuie folosit)">
<script type="application/ld+json">{ invalid json</script>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"https://schema.org/BreadcrumbList"},
{"@type":"https://schema.org/Product","name":"  Buldozer metalic   galben ","sku":"AX-77","gtin13":"5901234123457","brand":{"@type":"Brand","name":"Alex"},
"description":"Cupă <b>funcțională</b>","image":[{"@type":"ImageObject","url":"/img/1.jpg"},"https://cdn.test/2.jpg"],
"offers":[{"@type":"Offer","priceSpecification":{"price":"11.21","priceCurrency":"RON"},"availability":"https://schema.org/InStock"}]}]}</script>
</head><body><h1>H1 nu</h1></body></html>""",
'https://www.emag.test/x/pd/D1/':"""<html><head><script type="application/ld+json">[{"@type":"Product","name":"Produs similar","url":"https://www.emag.test/alt/pd/D9/","offers":{"price":5}},
{"@type":["Product","Thing"],"name":"Produsul paginii","url":"https://www.emag.test/x/pd/D1/","image":"poza.jpg","offers":{"@type":"Offer","price":98.99,"priceCurrency":"RON","availability":"http://schema.org/OutOfStock"}}]</script></head><body></body></html>""",
'https://og.test/p':"""<html><head><meta property="og:title" content="Doar OG"><meta property="og:image" content="/o.jpg"><meta property="product:price:amount" content="49,99"><meta property="product:price:currency" content="EUR"></head><body><h1>Titlu H1</h1></body></html>""",
'https://h1.test/p':"""<html><head></head><body><h1>  Doar   H1 </h1></body></html>""",
'https://schema.test/p':"""<html><head><script type="application/ld+json">{"@context":"http://schema.org","@type":"schema:Product","name":"Tip prefixat","offers":{"price":"1.299,00","priceCurrency":"RON"}}</script></head><body></body></html>""",
}
failed=0
def eq(n,a,b):
    global failed
    ok=a==b
    if not ok: failed+=1
    print(('OK   ' if ok else 'FAIL ')+n+('' if ok else f'\n       primit:   {a!r}\n       așteptat: {b!r}'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':1300,'height':1000})
        await ctx.grant_permissions(['clipboard-read','clipboard-write'])
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/rest/v1/**',lambda r: r.continue_() if r.request.method=='GET' else r.fulfill(status=200,body='[]'))
        saved=[]
        async def api(r):
            if r.request.method=='POST':
                bd=json.loads(r.request.post_data or '{}')
                if bd.get('action')=='set_link_data':
                    saved.append(bd); await r.fulfill(status=200,content_type='application/json',body=json.dumps({'link':{'id':bd['link_id'],'title':bd['title'] or 'x','source':'jsonld'},'verdict':None})); return
            await r.continue_()
        await pg.route('**/api/research-projects**',api)
        await pg.goto('http://localhost:8790/index.html'); await pg.wait_for_function('typeof sbReady!=="undefined"&&sbReady&&P.length>0',timeout=60000)
        href=await pg.evaluate('rsxBookmarkletHref()')
        eq('href = javascript:(function…, codat (fără spații/ghilimele brute)',[href.startswith('javascript:(function'),' ' in href,'"' in href],[True,False,False])
        code=unquote(href[len('javascript:'):])
        bm=await ctx.new_page()
        async def serve(r):
            u=r.request.url
            if u in PAGES: await r.fulfill(status=200,content_type='text/html; charset=utf-8',body=PAGES[u])
            else: await r.fulfill(status=200,content_type='image/jpeg',body=b'')
        await bm.route('**/*',serve)
        out={}
        for u in PAGES:
            await bm.goto(u); await bm.evaluate(code); await bm.wait_for_timeout(300)
            out[u]=json.loads(await bm.evaluate('navigator.clipboard.readText()'))
        a=out['https://furnizor.test/p/buldozer']
        eq('@graph + @type URL schema.org: câmpuri',[a['fields'][k] for k in ['name','sku','gtin','brand','price','currency','availability']],['Buldozer metalic galben','AX-77','5901234123457','Alex','11.21','RON','InStock'])
        eq('descriere cu diacritice; HTML rămâne text brut (curățat abia la salvare, pe server)',a['fields']['description'],'Cupă <b>funcțională</b>')
        eq('poze: ImageObject relativ → absolut + URL direct',a['fields']['images'],['https://furnizor.test/img/1.jpg','https://cdn.test/2.jpg'])
        eq('JSON-LD invalid ignorat, og:/h1 NU folosite când JSON-LD are numele',[a['jsonLdProducts'],a['sources'].get('name')],[1,'json-ld'])
        eq('URL-ul paginii inclus + format',[a['url'],a['format']],['https://furnizor.test/p/buldozer','abhomes-product/1'])
        e=out['https://www.emag.test/x/pd/D1/']
        eq('mai multe produse: îl alege pe cel cu URL-ul paginii; @type listă; preț numeric',[e['fields']['name'],e['fields']['price'],e['fields']['availability'],e['fields']['images']],['Produsul paginii','98.99','OutOfStock',['https://www.emag.test/x/pd/D1/poza.jpg']])
        o=out['https://og.test/p']
        eq('fără JSON-LD → og:title, og:image, product:price (brut), monedă',[o['fields']['name'],o['fields']['images'],o['fields']['price'],o['fields']['currency'],o['sources']],['Doar OG',['https://og.test/o.jpg'],'49,99','EUR',{'name':'og','images':'og','price':'og','currency':'og'}])
        h=out['https://h1.test/p']
        eq('fără JSON-LD și og → h1; restul gol',[h['fields']['name'],h['fields']['price'],h['fields']['brand'],h['fields']['images']],['Doar H1','','',[]])
        s=out['https://schema.test/p']
        eq('„schema:Product” recunoscut; preț „1.299,00” trimis brut (aplicația îl lasă gol)',[s['fields']['name'],s['fields']['price']],['Tip prefixat','1.299,00'])
        eq('mesajul vizual pe pagină (text, nu HTML)',await bm.evaluate("[...document.querySelectorAll('div')].some(d=>d.textContent.startsWith('✓ Copiat pentru Stoc Manager'))"),True)
        # ── Flux în aplicație: rând FURNIZOR al unui dosar real, lipire, formular, salvare ──
        await pg.evaluate("goPage('research',document.querySelector('[onclick*=research]'))")
        await pg.wait_for_function('researchProjects.length>0',timeout=60000); await pg.wait_for_timeout(800)
        pid,lid,lurl=await pg.evaluate("(()=>{for(const p of researchProjects){const l=(p.links||[]).find(x=>x.platform==='furnizor'&&/^https?:/.test(x.url));if(l)return[p.id,l.id,l.url]}})()")
        await pg.evaluate(f"researchCollapsed.delete({pid});rsxStepOpen.set('{pid}:3',true);renderResearchProjects()")
        btns=await pg.locator(f'#rp-card-{pid} button:has-text("Lipește date")').count()
        eq('butonul „📋 Lipește date” există pe rândurile dosarului',btns>=1,True)
        # JSON pentru URL-ul REAL al rândului, cu HTML în nume (trebuie să rămână text)
        js=dict(a); js['url']=lurl; js['fields']=dict(a['fields'],name='<img src=x onerror="window.__xss=1">Buldozer',brand='')
        await pg.evaluate(f"rsxPasteOpen({lid})")
        await pg.fill('#rsx-paste-ov .rsx-paste-ta',json.dumps(js)); await pg.click('#rsx-paste-ov [data-act=parse]'); await pg.wait_for_timeout(300)
        eq('URL verificat ✓',await pg.inner_text('#rsx-paste-ov .rsx-paste-check .ok'),'✓ URL-ul corespunde rândului.')
        eq('nume cu HTML afișat ca text, niciun script executat',[await pg.input_value('#rsx-paste-ov [data-k=name]'),await pg.evaluate('window.__xss||0'),await pg.locator('#rsx-paste-ov img[src="x"]').count()],['<img src=x onerror="window.__xss=1">Buldozer',0,0])
        eq('brand lipsă → gol, editabil; preț completat',[await pg.input_value('#rsx-paste-ov [data-k=brand]'),await pg.input_value('#rsx-paste-ov [data-k=price]')],['','11.21'])
        await pg.fill('#rsx-paste-ov [data-k=brand]','Alex Toys'); await pg.fill('#rsx-paste-ov [data-k=price]','12,50')
        await pg.screenshot(path='/private/tmp/claude-501/-Users-razvanabunei-gestiune-stoc/2f2f06e9-d109-4585-973b-54a93033000b/scratchpad/paste_form.png')
        await pg.click('#rsx-paste-ov [data-act=save]'); await pg.wait_for_timeout(800)
        sv=saved[-1] if saved else {}
        eq('salvare: mode=paste, preț și brand editate manual, cod, EAN, disponibilitate',[sv.get('mode'),sv.get('price'),sv.get('brand'),sv.get('productCode'),sv.get('ean'),sv.get('availability'),len(sv.get('images',[]))],['paste','12.50','Alex Toys','AX-77','5901234123457','InStock',2])
        eq('fereastra se închide după salvare',await pg.locator('#rsx-paste-ov').count(),0)
        # URL greșit → avertisment și confirmare
        js2=dict(js); js2['url']='https://alt-site.test/altceva'; js2['canonical']=''
        await pg.evaluate(f"rsxPasteOpen({lid})"); await pg.fill('#rsx-paste-ov .rsx-paste-ta',json.dumps(js2)); await pg.click('#rsx-paste-ov [data-act=parse]'); await pg.wait_for_timeout(300)
        eq('URL diferit → avertisment roșu',(await pg.locator('#rsx-paste-ov .rsx-paste-check .bad').count())>=1,True)
        n0=len(saved); pg.once('dialog',lambda d:asyncio.ensure_future(d.dismiss()))
        await pg.click('#rsx-paste-ov [data-act=save]'); await pg.wait_for_timeout(400)
        eq('refuz la confirmare → nu se salvează nimic',len(saved),n0)
        await pg.evaluate('rsxPasteClose()')
        # text care nu e JSON
        await pg.evaluate(f"rsxPasteOpen({lid})"); await pg.fill('#rsx-paste-ov .rsx-paste-ta','Buldozer 98 lei'); await pg.click('#rsx-paste-ov [data-act=parse]')
        eq('text oarecare → mesaj clar, fără formular',[bool(await pg.inner_text('#rsx-paste-ov .rsx-paste-err')),await pg.is_hidden('#rsx-paste-ov .rsx-paste-step2')],[True,True])
        # ── Editare manuală pe rândul furnizorului: preț greșit → corectat, poză de profil ──
        saved_proj=[]
        async def api2(r):
            if r.request.method=='POST':
                bd=json.loads(r.request.post_data or '{}')
                if bd.get('action')=='set_link_data':
                    saved.append(bd); await r.fulfill(status=200,content_type='application/json',body=json.dumps({'link':{'id':bd['link_id'],'price':float(bd['price'] or 0) or None,'source':'manual'},'verdict':None})); return
                if bd.get('action')=='set_project_image':
                    saved_proj.append(bd); await r.fulfill(status=200,content_type='application/json',body='{"project":{}}'); return
            await r.continue_()
        await pg.unroute('**/api/research-projects**'); await pg.route('**/api/research-projects**',api2)
        await pg.evaluate(f"(()=>{{const f=rsxFindLink({lid});f.l.price=1121;f.l.title='Buldozer metalic';f.l.images=['https://cdn.test/a.jpg','https://cdn.test/b.jpg'];f.p.cover_image='data:image/png;base64,AAA';renderResearchProjects();}})()")
        eq('butonul ✏️ pe rând',await pg.locator(f'#rp-card-{pid} .rsx-row-actions button[onclick^="rsxEditOpen({lid})"]').count(),1)
        await pg.evaluate(f"rsxEditOpen({lid})"); await pg.wait_for_timeout(300)
        eq('formular cu valorile actuale (preț 1121, nume)',[await pg.input_value('#rsx-paste-ov [data-k=price]'),await pg.input_value('#rsx-paste-ov [data-k=name]')],['1121','Buldozer metalic'])
        eq('⭐ profil implicit = prima poză a furnizorului',await pg.evaluate("document.querySelector('#rsx-paste-ov input[name=rsx-prof]:checked').value"),'https://cdn.test/a.jpg')
        await pg.fill('#rsx-paste-ov [data-k=price]','11.21'); await pg.locator('#rsx-paste-ov .rsx-paste-img').nth(1).locator('.rsx-prof').click()
        await pg.screenshot(path='/private/tmp/claude-501/-Users-razvanabunei-gestiune-stoc/2f2f06e9-d109-4585-973b-54a93033000b/scratchpad/edit_form.png')
        await pg.click('#rsx-paste-ov [data-act=save]'); await pg.wait_for_timeout(800)
        sv=saved[-1]
        eq('salvare manuală: preț 11.21, sursă manual, poze neschimbate nu se retrimit',[sv.get('source'),sv.get('price'),sv.get('images')],['manual','11.21',[]])
        eq('poza de profil setată din furnizor (a doua aleasă)',[x.get('image') for x in saved_proj],['https://cdn.test/b.jpg'])
        eq('fără erori JS',errs,[])
        await b.close()
    print(f'\n{failed} TESTE EȘUATE' if failed else '\nToate testele au trecut.')
    sys.exit(1 if failed else 0)
asyncio.run(main())

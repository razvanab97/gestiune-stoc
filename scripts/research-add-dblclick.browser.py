#!/usr/bin/env python3
"""Test în browser (Update #864): dublu clic pe „Preia datele de la furnizor” trimite linkul O SINGURĂ dată.
Cere serverul local :8790. add_links e simulat (răspuns lent, 1,5 s) — nimic nu se scrie în bază. Rulează: python3 scripts/research-add-dblclick.browser.py"""
import asyncio,json,sys
from playwright.async_api import async_playwright
failed=0
def eq(n,a,b):
    global failed
    ok=a==b
    if not ok: failed+=1
    print(('OK   ' if ok else 'FAIL ')+n+('' if ok else f'\n       primit:   {a!r}\n       așteptat: {b!r}'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={'width':1300,'height':1000})).new_page(); errs=[]; adds=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        async def rest(r):
            if r.request.method=='GET': await r.continue_()
            else: await r.fulfill(status=200,content_type='application/json',body='[]')
        await pg.route('**/rest/v1/**',rest)
        async def rp(r):
            if r.request.method=='POST':
                bd=json.loads(r.request.post_data or '{}')
                if bd.get('action')=='add_links':
                    adds.append(bd.get('urls')); await asyncio.sleep(1.5)
                    await r.fulfill(status=200,content_type='application/json',body=json.dumps({'added':[{'id':999001,'project_id':bd['project_id'],'platform':'furnizor','url':bd['urls'][0],'title':'Test','price':1,'status':'analizat','images':[],'specs':{}}],'skipped':[],'flagged':[]})); return
            await r.continue_()
        await pg.route('**/api/research-projects**',rp)
        await pg.goto('http://localhost:8790/index.html'); await pg.wait_for_function('typeof sbReady!=="undefined"&&sbReady&&P.length>0',timeout=60000)
        await pg.evaluate("goPage('research',document.querySelector('[onclick*=research]'))"); await pg.wait_for_function('researchProjects.length>0',timeout=60000); await pg.wait_for_timeout(800)
        pid=await pg.evaluate("researchProjects[0].id")
        await pg.evaluate(f"researchCollapsed.delete({pid});rsxStepOpen.set('{pid}:1',true);renderResearchProjects()")
        ta=pg.locator(f'#rp-sup-{pid}'); await ta.fill('https://exemplu-furnizor.ro/produs-test-dublu-clic/')
        btn=pg.locator(f'#rp-sup-{pid} + button')
        await btn.dblclick(); await pg.wait_for_timeout(200)
        st=await btn.evaluate("b=>[b.disabled,b.textContent]")
        eq('în timpul citirii butonul e blocat („⏳ Citesc…”)',st,[True,'⏳ Citesc…'])
        await pg.evaluate(f"addResearchProjectLinks({pid},'rp-sup-{pid}')")
        await pg.wait_for_timeout(2200)
        eq('dublu clic + încă un apel → o singură cerere add_links',len(adds),1)
        eq('după răspuns: link adăugat o dată, câmpul golit',await pg.evaluate(f"[researchProjects.find(p=>p.id=={pid}).links.filter(l=>l.id===999001).length,(document.getElementById('rp-sup-{pid}')||{{value:''}}).value]"),[1,''])
        await pg.evaluate(f"document.getElementById('rp-sup-{pid}').value='https://exemplu-furnizor.ro/alt-produs/'")
        await pg.evaluate(f"addResearchProjectLinks({pid},'rp-sup-{pid}')"); await pg.wait_for_timeout(1900)
        eq('după terminare se poate adăuga din nou (blocajul s-a eliberat)',len(adds),2)
        eq('fără erori JS',errs,[])
        await b.close()
asyncio.run(main())
print(f'\n{failed} TESTE EȘUATE' if failed else '\nToate testele au trecut.'); sys.exit(1 if failed else 0)

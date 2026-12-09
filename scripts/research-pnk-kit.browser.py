#!/usr/bin/env python3
"""Test în browser pentru „📮 Postează pe acest PNK” (Update #829). Cere serverul local :8790. Banca EAN, numărătorul de coduri
și scrierile sunt simulate — nimic real nu se consumă. Rulează: python3 scripts/research-pnk-kit.browser.py"""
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
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1300,'height':1000})
        await ctx.grant_permissions(['clipboard-read','clipboard-write'])
        pg=await ctx.new_page(); errs=[]; calls=[]; dbw=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
        async def rest(r):
            if r.request.method=='GET': await r.continue_()
            else: dbw.append(r.request.method+' '+r.request.url.split('/rest/v1/')[1][:40]); await r.fulfill(status=200,content_type='application/json',body='[]')
        await pg.route('**/rest/v1/**',rest)
        counter={'v':0}
        async def settings(r):
            if 'emag_id_counter' not in (r.request.url+(r.request.post_data or '')): await r.continue_(); return
            if r.request.method=='GET': await r.fulfill(status=200,content_type='application/json',body=json.dumps({'value':str(counter['v'])}))
            else: counter['v']+=1; calls.append('alloc'); await r.fulfill(status=200,content_type='application/json',body='{}')
        await pg.route('**/api/settings**',settings)
        async def rp(r):
            if r.request.method=='POST':
                bd=json.loads(r.request.post_data or '{}')
                if bd.get('action')=='ean_pool_list': await r.fulfill(status=200,content_type='application/json',body=json.dumps({'codes':[{'id':11,'ean':'5940000000011'},{'id':12,'ean':'5940000000028'}]})); return
                if bd.get('action')=='remove_ean_code': calls.append('ean-used:'+str(bd.get('id'))); await r.fulfill(status=200,content_type='application/json',body='{"count":1}'); return
            await r.continue_()
        await pg.route('**/api/research-projects**',rp)
        await pg.goto('http://localhost:8790/index.html'); await pg.wait_for_function('typeof sbReady!=="undefined"&&sbReady&&P.length>0',timeout=60000)
        await pg.evaluate("goPage('research',document.querySelector('[onclick*=research]'))"); await pg.wait_for_function('researchProjects.length>0',timeout=60000); await pg.wait_for_timeout(800)
        pid,lid,pnk,inv=await pg.evaluate("(()=>{let best=null;for(const p of researchProjects){const l=(p.links||[]).find(x=>x.platform==='emag'&&x.pnk);if(!l)continue;const m=rsxInvMatch(p,p.links||[]);if(m)return[p.id,l.id,l.pnk,m.name];if(!best)best=[p.id,l.id,l.pnk,null]}return best})()")
        print('dosar',pid,'PNK',pnk,'Inventar:',inv)
        await pg.evaluate(f"researchCollapsed.delete({pid});rsxStepOpen.set('{pid}:3',true);renderResearchProjects()")
        eq('butonul 📮 lângă PNK',await pg.locator(f'#rp-card-{pid} button[onclick="rsxPnkKitOpen({lid})"]').count(),1)
        await pg.click(f'#rp-card-{pid} button[onclick="rsxPnkKitOpen({lid})"]'); await pg.wait_for_selector('#rsx-paste-ov .rsx-kit-row',timeout=20000)
        rows=await pg.eval_on_selector_all('#rsx-paste-ov .rsx-kit-row',"rs=>rs.map(r=>[r.querySelector('.k').textContent,(r.querySelector('.rsx-pnk')||{}).textContent||''])")
        d=dict(rows)
        eq('PNK, EAN (primul din bancă), ID + Cod produs (AB…)',[d.get('PNK'),d.get('EAN'),d.get('ID produs','')[:1].isdigit(),d.get('Cod produs','').startswith('AB'+d.get('ID produs',''))],[pnk,'5940000000011',True,True])
        eq('preț recomandat eMAG afișat',bool(d.get('Preț recomandat eMAG')),True)
        eq('deschiderea NU consumă EAN-ul',[c for c in calls if c.startswith('ean-used')],[])
        await pg.locator('#rsx-paste-ov .rsx-kit-row').nth(1).locator('.rsx-pnk').click()
        eq('click pe EAN → copiat în clipboard',await pg.evaluate('navigator.clipboard.readText()'),'5940000000011')
        await pg.screenshot(path='/private/tmp/claude-501/-Users-razvanabunei-gestiune-stoc/2f2f06e9-d109-4585-973b-54a93033000b/scratchpad/pnk_kit.png')
        await pg.evaluate('rsxPasteClose()')
        n_alloc=calls.count('alloc')
        await pg.click(f'#rp-card-{pid} button[onclick="rsxPnkKitOpen({lid})"]'); await pg.wait_for_selector('#rsx-paste-ov .rsx-kit-row',timeout=20000)
        eq('redeschis: același cod (nu se mai alocă unul nou)',calls.count('alloc'),n_alloc)
        await pg.click('#rsx-paste-ov button:has-text("Am postat")'); await pg.wait_for_timeout(1500)
        eq('„✓ Am postat” → EAN-ul 11 scos din bancă',[c for c in calls if c.startswith('ean-used')],['ean-used:11'])
        eq('asociere în platforma_mapari doar dacă produsul e în Inventar',any('platforma_mapari' in w for w in dbw),bool(inv))
        eq('fereastra se închide',await pg.locator('#rsx-paste-ov').count(),0)
        eq('fără erori JS',errs,[])
        await b.close()
    print(f'\n{failed} TESTE EȘUATE' if failed else '\nToate testele au trecut.')
    sys.exit(1 if failed else 0)
asyncio.run(main())

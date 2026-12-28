#!/usr/bin/env python3
"""Test în browser Update #896: Asistent AI → facturi de achiziție. Server local cu api/ (port 8791).
Toate scrierile (bază, Storage, /api) interceptate; AI simulat (nu trebuie chemat deloc pentru facturi).
Rulează: python3 scripts/ai-invoices.browser.py [port]"""
import asyncio,json,sys
from playwright.async_api import async_playwright
PORT=sys.argv[1] if len(sys.argv)>1 else '8791';failed=0
def eq(n,a,b):
    global failed
    ok=a==b
    if not ok: failed+=1
    print(('OK   ' if ok else 'FAIL ')+n+('' if ok else f'\n       primit:   {a!r}\n       așteptat: {b!r}'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();ctx=await b.new_context(viewport={'width':1300,'height':1000});pg=await ctx.new_page()
        errs=[];writes=[];ai=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.on('dialog',lambda d:asyncio.ensure_future(d.dismiss()))
        async def block(r):
            if r.request.method=='GET': await r.continue_()
            else: writes.append(r.request.url[:90]); await r.fulfill(status=200,content_type='application/json',body='[]')
        await pg.route('**/rest/v1/**',block); await pg.route('**/storage/v1/**',block)
        async def api(r):
            u=r.request.url;bd=r.request.post_data or ''
            if '/api/openai' in u:
                if 'Traduce în română titlurile' in bd:
                    await r.fulfill(status=200,content_type='application/json',body=json.dumps({'content':[{'type':'text','text':'[]'}]})); return
                ai.append(bd[:200]); await r.fulfill(status=200,content_type='application/json',body=json.dumps({'content':[{'type':'text','text':'{"items":[]}'}]})); return
            if r.request.method!='GET': writes.append(u[:90]); await r.fulfill(status=200,content_type='application/json',body='{"ok":true}'); return
            await r.continue_()
        await pg.route('**/api/**',api)
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('typeof sbReady!=="undefined"&&sbReady&&P.length>0',timeout=90000)
        await pg.evaluate("goPage('asistent',document.querySelector('.h-tab[data-page=\"asistent\"]'))"); await pg.wait_for_timeout(800)
        eq('butonul „Facturi de achiziție” în Asistent',await pg.evaluate("!![...document.querySelectorAll('.aiq-act')].find(b=>/Facturi de achiziție/.test(b.textContent))"),True)
        w0=len(writes)
        async def ask(q):
            await pg.evaluate("q=>aiChatSend(q)",q); await pg.wait_for_function('!aiChatBusy',timeout=30000)
            return await pg.evaluate("(()=>{const m=AIC.filter(x=>x.rol==='asistent');return m[m.length-1].continut})()")
        m=await ask('avem incarcata factura de 1020.22 euro?')
        eq('întrebarea din captură → „Da”, factura 93825/M/2026',['✓ **Da**' in m,'93825/M/2026' in m,'5.172,53 RON' in m],[True,True,True])
        eq('fără apel AI pentru verificare',ai,[])
        html=await pg.evaluate("document.getElementById('aic-list-tab').innerHTML")
        eq('butonul „Vezi factura în Comenzi stoc” e randat',('aiInvOpenOrder(683)' in html),True)
        m2=await ask('ultimele 3 facturi de la Maxy')
        eq('ultimele 3 Maxy',m2.count('🧾'),3)
        m3=await ask('e incarcata factura de 12.345,67 euro?')
        eq('sumă inexistentă → „Nu” + propune adăugarea',[m3.startswith('✗ **Nu**'),'adaugă factura' in m3],[True,True])
        await pg.evaluate("aiInvOpenOrder(683)"); await pg.wait_for_timeout(1500)
        r=await pg.evaluate("({mode:jMode,page:document.getElementById('page-jurnal').classList.contains('on'),open:!!document.getElementById('ord683')?.classList.contains('op')})")
        eq('butonul deschide Jurnal → Comenzi stoc cu factura deschisă',r,{'mode':'orders','page':True,'open':True})
        # adăugare: PDF atașat + „adaugă factura” → Importă factură, fără scrieri
        await pg.evaluate("goPage('asistent',document.querySelector('.h-tab[data-page=\"asistent\"]'))")
        await pg.evaluate("""()=>{window.__routed=[];const o=routeInvFile;routeInvFile=f=>{window.__routed.push(f.name);};
          aiChatAddPendingPdfs([new File(['%PDF-1.4'],'FS 99999_M_2026.pdf',{type:'application/pdf'})]);}""")
        bar=await pg.evaluate("document.getElementById('aic-pending-tab').innerText")
        eq('PDF atașat → bara are „🧾 E o factură”','E o factură' in bar,True)
        await pg.evaluate("aiChatSendInvoiceFrom('tab')"); await pg.wait_for_function('!aiChatBusy',timeout=30000)
        r=await pg.evaluate("({routed:window.__routed,ov:document.getElementById('ov-inv').classList.contains('on')||getComputedStyle(document.getElementById('ov-inv')).display!=='none',src:invSourceName})")
        eq('„E o factură” → Importă factură deschis cu PDF-ul',r,{'routed':['FS 99999_M_2026.pdf'],'ov':True,'src':'FS 99999_M_2026.pdf'})
        await pg.evaluate("closeInvoice()")
        await pg.evaluate("aiChatAddPendingPdfs([new File(['x'],'comanda_jumbo.xlsx')])")
        bar=await pg.evaluate("document.getElementById('aic-pending-tab').innerText")
        eq('Excel atașat → „🧾 Adaugă factura”','Adaugă factura' in bar,True)
        await pg.evaluate("aiChatSendFrom('tab')"); await pg.wait_for_function('!aiChatBusy',timeout=30000)
        eq('Excel → import (fără să întrebe AWB)',await pg.evaluate("window.__routed"),['FS 99999_M_2026.pdf','comanda_jumbo.xlsx'])
        await pg.evaluate("closeInvoice()")
        m4=await ask('avem AWB 7000189853622 in sistem?')
        eq('AWB rămâne la fluxul AWB','🧾' not in m4,True)
        # scrierile: doar istoricul de chat (asistent_chat) — nimic în stoc/comenzi_stoc
        bad=[w for w in writes[w0:] if 'comenzi_stoc' in w or 'produse' in w]
        eq('nicio scriere în produse/comenzi_stoc',bad,[])
        eq('fără erori JS',errs,[])
        await b.close()
asyncio.run(main())
print(f'\n{failed} FAIL' if failed else '\nToate testele au trecut.');sys.exit(1 if failed else 0)

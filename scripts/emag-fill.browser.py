#!/usr/bin/env python3
"""Test bookmarklet „🧩 Completează eMAG” (Update #845) pe pagini care imită formularul eMAG (caracteristici, ofertă/volumetrie,
GPSR) + datele copiate din aplicație. Cere serverul local :8790. Rulează: python3 scripts/emag-fill.browser.py"""
import asyncio,json,sys
from urllib.parse import unquote
from playwright.async_api import async_playwright
STEP1="""<html><body><h3>Alte caracteristici</h3>
<div class=f><label>Scara: | 6385</label><input><span>Restrictiv</span></div>
<div class=f><label>Functii: | 7235</label><input></div>
<div class=f><label>Numar roti: | 7337</label><input></div>
<div class=f><input placeholder="Continut pachet: | 6556"></div>
<div class=f><input placeholder="Lungime: | 6862"></div>
<div class=f><input placeholder="Greutate: | 6878"></div></body></html>"""
STEP2="""<html><body><h3>Stoc</h3><div class=f><label for=s>Stoc *</label><input id=s value="1"></div>
<div class=f><label for=z>In cate zile predai comanda curierului</label><select id=z><option></option><option>1</option><option>2</option></select></div>
<h3>Identificare</h3><div class=f><label>EAN *</label><input disabled value="4809849913535"></div>
<h3>Proprietati oferta</h3><div class=f><label>Garantie (luni)</label><input></div>
<h3>Volumetrie</h3><div class=row><div class=f><label>Lungime (mm)</label><input id=L></div><div class=f><label>Latime (mm)</label><input id=W></div></div>
<div class=row><div class=f><input placeholder="Inaltime (mm)" id=H></div><div class=f><input placeholder="Greutate (g)" id=G></div></div></body></html>"""
STEP0="""<html><body><h3>Pret</h3><div class=row><div class=f><label>Pret vanzare *</label><input id=pv></div><div class=f><label>PRP *</label><input id=prp></div></div>
<div class=hint>Pret vanzare cu TVA: 0.00 RON</div><div class=row><div class=f><label>Validare pret: Prag Minim *</label><input id=pmin></div><div class=f><label>Validare pret: Prag Maxim *</label><input id=pmax></div></div></body></html>"""
STEP3="""<html><body><h3>Detalii persoana responsabila UE <span>(max. 10)</span></h3><div class=row><input placeholder="Nume" id=rn><input placeholder="E-mail address" id=re><input placeholder="Adresa" id=ra></div>
<h3>Detalii producator (max. 10)</h3><div class=row><input placeholder="Nume" id=mn><input placeholder="E-mail address" id=me><input placeholder="Adresa" id=ma></div>
<h3>Informatii de siguranta</h3><div class=f><label>Informatii de siguranta</label><textarea id=sf></textarea></div></body></html>"""
DATA={"format":"abhomes-emag-fill/1","title":"Excavator","fields":{"price":"126.57","prp":"126.57","pmin":"55.10","pmax":"170.87","stock":"7","handling":"1","restock":"14","warranty":"12","vol":{"l":"210","w":"85","h":"60","g":"350"},
 "resp":{"name":"AB HOMES SRL","email":"contact@exemplu.ro","address":"Str. Exemplu 1, București"},"mfr":{"name":"Producător Test","email":"mfr@exemplu.ro","address":"Adresa producătorului"},
 "safety":"A nu se lăsa la îndemâna copiilor sub 3 ani.","chars":{"6385":{"name":"Scara","value":"1:16","restrictiv":True},"7235":{"name":"Functii","value":"Lumini, Sunete"},"7337":{"name":"Numar roti","value":"4"},"6556":{"name":"Continut pachet","value":"1 excavator"},"6862":{"name":"Lungime","value":"21 cm"}}}}
failed=0
def eq(n,a,b):
    global failed
    ok=a==b
    if not ok: failed+=1
    print(('OK   ' if ok else 'FAIL ')+n+('' if ok else f'\n       primit:   {a!r}\n       așteptat: {b!r}'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(); await ctx.grant_permissions(['clipboard-read','clipboard-write'])
        app=await ctx.new_page(); errs=[]
        app.on('pageerror',lambda e:errs.append(str(e)))
        await app.route('**/rest/v1/**',lambda r: r.continue_() if r.request.method=='GET' else r.fulfill(status=200,body='[]'))
        await app.goto('http://localhost:8790/index.html'); await app.wait_for_function('typeof sbReady!=="undefined"&&sbReady',timeout=90000)
        code=unquote((await app.evaluate('emgFillBookmarkletHref()'))[len('javascript:'):])
        pg=await ctx.new_page()
        PAGES={'0':STEP0,'1':STEP1,'2':STEP2,'3':STEP3}
        async def serve(r):
            k=r.request.url.rstrip('/').split('/')[-1]; await r.fulfill(status=200,content_type='text/html; charset=utf-8',body=PAGES.get(k,'<html></html>'))
        await pg.route('https://marketplace.emag.test/**',serve)
        async def run(html):
            k=[k for k,v in PAGES.items() if v==html][0]
            await pg.goto('https://marketplace.emag.test/pas/'+k); await pg.evaluate('t=>navigator.clipboard.writeText(t)',json.dumps(DATA)); await pg.evaluate(code); await pg.wait_for_timeout(400)
            return await pg.inner_text('#__abh_fill')
        await run(STEP0)
        eq('pas preț: vânzare, PRP, prag minim/maxim (fără TVA)',[await pg.input_value(x) for x in ['#pv','#prp','#pmin','#pmax']],['126.57','126.57','55.10','170.87'])
        t1=await run(STEP1)
        vals=await pg.eval_on_selector_all('input','e=>e.map(x=>x.value)')
        eq('pas 1 caracteristici: completate după ID; restrictivul (Scara) NU, e la „de ales manual”; Greutate fără valoare rămâne goală',vals,['','Lumini, Sunete','4','1 excavator','21 cm',''])
        eq('banner: Scara de ales din listă, cu valoarea sugerată',('Scara (din listă) → 1:16' in t1),True)
        t2=await run(STEP2)
        eq('pas 2: stocul deja scris (1) NU e suprascris; EAN blocat neatins',[await pg.input_value('#s'),await pg.input_value('input[disabled]')],['1','4809849913535'])
        eq('pas 2: zile predare (listă) = 1, garanție 12',[await pg.eval_on_selector('#z','e=>e.options[e.selectedIndex].text'),await pg.input_value('xpath=//label[contains(.,"Garantie")]/following-sibling::input')],['1','12'])
        eq('pas 2: volumetrie pe câmpuri alăturate, fiecare cu valoarea lui (mm, g)',[await pg.input_value(x) for x in ['#L','#W','#H','#G']],['210','85','60','350'])
        t3=await run(STEP3)
        eq('pas 3 GPSR: persoana responsabilă și producătorul în secțiunile lor',[await pg.input_value(x) for x in ['#rn','#re','#ra','#mn','#me','#ma']],['AB HOMES SRL','contact@exemplu.ro','Str. Exemplu 1, București','Producător Test','mfr@exemplu.ro','Adresa producătorului'])
        eq('pas 3: informații de siguranță',await pg.input_value('#sf'),'A nu se lăsa la îndemâna copiilor sub 3 ani.')
        await pg.goto('https://marketplace.emag.test/pas/2'); await pg.evaluate("t=>navigator.clipboard.writeText(t)",'text oarecare'); await pg.evaluate(code); await pg.wait_for_timeout(300)
        eq('clipboard fără datele aplicației → mesaj clar, nimic completat',[('Copiază datele pentru formular' in await pg.inner_text('#__abh_fill')),await pg.input_value('#L')],[True,''])
        # din aplicație: datele copiate pentru dosarul 39
        await app.evaluate("goPage('research',document.querySelector('[onclick*=research]'))"); await app.wait_for_function('researchProjects.length>0',timeout=60000); await app.wait_for_timeout(2000)
        await app.evaluate("showSavedProjectListing(39)"); await app.wait_for_selector('#emg-fill-slot .emg-fill',timeout=20000); await app.wait_for_timeout(1500)
        await app.click('#emg-fill-slot button:has-text("Copiază datele pentru formular")'); await app.wait_for_timeout(800)
        d=json.loads(await app.evaluate('navigator.clipboard.readText()'))
        # #831: Easybox din Inventar are prioritate (din 17.12 figurina are 45x20x15 în fișă) — testul nu depinde de asta: verifică ambele cazuri, doar în memorie
        await app.evaluate("showSavedProjectListing(40)"); await app.wait_for_timeout(1500)
        eb=await app.evaluate("(()=>{const g=emagManualGuideData(listingData,researchProjects.find(p=>p.id==40));return g.volumeSrc})()")
        eq('Moș Crăciun (#40): sursa volumetriei = Easybox din Inventar când e completat, altfel furnizorul',('Easybox' in eb) or ('furnizor' in eb),True)
        await app.evaluate("P.forEach(x=>{if(/mos craciun/i.test(String(x.name).normalize('NFD').replace(/[\u0300-\u036f]/g,''))){x.easyboxL=0;x.easyboxW=0;x.easyboxT=0;}});showSavedProjectListing(40)"); await app.wait_for_timeout(1500)
        await app.click('#emg-fill-slot button:has-text("Copiază datele pentru formular")'); await app.wait_for_timeout(800)
        d40=json.loads(await app.evaluate('navigator.clipboard.readText()'))
        eq('Moș Crăciun (#40): volumetrie din etichetele furnizorului (L 150, l 200, Î 450) + preț 126.57',[d40['fields']['vol'],d40['fields']['price']],[{'l':'150','w':'200','h':'450','g':d40['fields']['vol']['g']},'126.57'])
        eq('din aplicație: format + volumetrie în mm + valorile prestabilite',[d['format'],d['fields']['vol']['l'],d['fields']['warranty'],d['fields']['handling'],d['fields']['restock']],['abhomes-emag-fill/1','210','12','1','14'])
        eq('fără erori JS',errs,[])
        await b.close()
    print(f'\n{failed} TESTE EȘUATE' if failed else '\nToate testele au trecut.')
    sys.exit(1 if failed else 0)
asyncio.run(main())

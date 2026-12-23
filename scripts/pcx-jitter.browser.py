#!/usr/bin/env python3
"""Test în browser Update #895: (1) Comenzi Platforme nu mai „tremură” la derulare (cardurile primesc mărimea reală în timpul liber al browserului,
deschiderea tabului rămâne rapidă); (2) reîmprospătarea de la 20 s nu mai readuce `sold` vechi peste o scriere pe stoc terminată între timp.
Cere serverul local cu api/ (port 8791). TOATE scrierile sunt interceptate (nimic nu ajunge în bază).
Rulează: python3 scripts/pcx-jitter.browser.py [port]"""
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
        b=await p.chromium.launch();ctx=await b.new_context(viewport={'width':1500,'height':1000});pg=await ctx.new_page()
        errs=[];slow={'on':False}
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.on('dialog',lambda d:asyncio.ensure_future(d.dismiss()))
        async def block(r):
            m=r.request.method;u=r.request.url
            if m in('GET','HEAD','OPTIONS'):
                if slow['on'] and '/rest/v1/produse?select=' in u and 'limit=1' not in u:
                    resp=await r.fetch();body=await resp.text();await asyncio.sleep(1.5)   # citire „veche”: pornită înainte de scriere, ajunge după ea
                    await r.fulfill(status=200,content_type='application/json',body=body);return
                await r.continue_();return
            if '/api/openai' in u: await r.fulfill(status=200,content_type='application/json',body=json.dumps({'content':[{'type':'text','text':'[]'}]}));return
            await r.fulfill(status=200,content_type='application/json',body='[{}]')
        await pg.route('**/*',block)
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('typeof sbReady!=="undefined"&&sbReady&&P.length>0',timeout=90000)
        await pg.evaluate("goPage('pcom',document.querySelector(\"[onclick*=\\\"'pcom'\\\"]\"))"); await pg.wait_for_timeout(8000)
        n=await pg.evaluate("document.querySelectorAll('#pcx-orders-list>.pcx-order').length")
        if n<20: print(f'(atenție: doar {n} comenzi în listă — testul de derulare e mai puțin relevant)')
        r=await pg.evaluate("[document.querySelectorAll('#pcx-orders-list>.pcx-order.pcx-real').length,document.querySelectorAll('#pcx-orders-list>.pcx-order').length]")
        eq('după deschidere toate cardurile au mărimea reală (pcx-real)',r[0],r[1])
        scroll="""async()=>{const sc=document.scrollingElement;let h=sc.scrollHeight,c=0;for(let y=0;y<sc.scrollHeight;y+=400){sc.scrollTop=y;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));if(sc.scrollHeight!==h){c++;h=sc.scrollHeight;}}sc.scrollTop=0;return c}"""
        eq('la derulare înălțimea paginii nu se mai schimbă (fără tremurat)',await pg.evaluate(scroll),0)
        await pg.evaluate("goPage('stoc',document.querySelector(\"[onclick*=\\\"'stoc'\\\"]\"))"); await pg.wait_for_timeout(800)
        eq('plecat din tab: cardurile revin la desenarea leneșă',await pg.evaluate("document.querySelectorAll('#pcx-orders-list>.pcx-order.pcx-real').length"),0)
        t=await pg.evaluate("""new Promise(res=>{const t=performance.now();goPage('pcom',document.querySelector("[onclick*=\\"'pcom'\\"]"));document.body.offsetHeight;requestAnimationFrame(()=>setTimeout(()=>res(Math.round(performance.now()-t)),0))})""")
        eq(f'redeschiderea tabului rămâne rapidă ({t} ms < 200)',t<200,True)
        await pg.wait_for_timeout(2500)
        eq('după redeschidere: tot fără salturi la derulare',await pg.evaluate(scroll),0)
        # (2) reîmprospătare cu citire veche peste o scriere pe stoc terminată între timp
        slow['on']=True
        r=await pg.evaluate("""async()=>{const p=P.find(x=>x.id);const id=p.id,s0=p.sold||0;liveProdFullAt=0;liveProdSig='';liveSyncInFlight=false;
          const live=liveRefreshProducts();await new Promise(r=>setTimeout(r,300));
          const q=P.find(x=>x.id===id);q.sold=s0+1;await dbPatch(`produse?id=eq.${id}`,{sold:q.sold});await live;
          const after=P.find(x=>x.id===id).sold;return{s0,after,probe:liveProdProbe,full:liveProdFullAt}}""")
        eq('citirea pornită înainte de scriere NU readuce sold vechi',r['after'],r['s0']+1)
        eq('citirea aruncată → ciclul următor reîncarcă tot',[r['probe'],r['full']],['',0])
        slow['on']=False
        r=await pg.evaluate("""async()=>{let blocked=true;const id=P[0].id;pcomApplyInFlight=true;liveProdFullAt=0;const before=P;await liveRefreshProducts();blocked=P===before;pcomApplyInFlight=false;return blocked}""")
        eq('în timpul aplicării comenzilor reîmprospătarea nu atinge P',r,True)
        eq('fără erori JS',errs,[])
        await b.close()
asyncio.run(main())
print('\nToate testele au trecut.' if not failed else f'\n{failed} TESTE EȘUATE');sys.exit(1 if failed else 0)

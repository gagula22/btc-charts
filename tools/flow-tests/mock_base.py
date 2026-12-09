import asyncio, json, re, math, random, urllib.parse as up
from playwright.async_api import async_playwright
random.seed(1)
IV={'1s':1,'1m':60,'5m':300,'15m':900,'1h':3600,'4h':14400,'1d':86400,'1w':604800}
NOW=1796840000
def price(t): return 60000+15000*math.sin(t/3e6)+3000*math.sin(t/2e5)
def kl(q):
    iv=IV[q['interval'][0]]; lim=int(q.get('limit',['1000'])[0])
    if 'startTime' in q: s=int(q['startTime'][0])//1000; ts=[s - s%iv + iv*i for i in range(lim)]; e=int(q.get('endTime',[NOW*1000])[0])//1000; ts=[t for t in ts if t<=e and t<=NOW]
    else:
        e=int(q.get('endTime',[NOW*1000])[0])//1000; e=min(e,NOW); last=e-e%iv; ts=[last-iv*i for i in range(lim)][::-1]
    out=[]
    for t in ts:
        o=price(t); c=price(t+iv); h=max(o,c)*1.004; l=min(o,c)*0.996; v=100+50*random.random(); tb=v*(0.5+0.1*math.sin(t/1e5))
        out.append([t*1000,str(o),str(h),str(l),str(c),str(v),t*1000+iv*1000-1,str(v*o),100,str(tb),str(tb*o),"0"])
    return out
async def handle(route):
    u=up.urlparse(route.request.url); q=up.parse_qs(u.query)
    if 'interval' not in q: return await route.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body='[]')
    await route.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body=json.dumps(kl(q)))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1400,'height':1000})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append('c:'+m.text) if m.type=='error' else None)
        await pg.route(re.compile('binance'),handle); await pg.route(re.compile('coingecko|tradingview|fonts'),lambda r:r.abort())
        await pg.add_init_script("localStorage.setItem('flow-anchors-v1', JSON.stringify({BTCUSDT:[{k:'lo',id:1},{k:'hi',id:2},{k:'etf',id:3},{k:'mo',id:4}]}))")
        await pg.goto('http://127.0.0.1:8765/flow.html'); await pg.wait_for_timeout(4000)
        await pg.screenshot(path='/tmp/hm/f1.png',full_page=True)
        # click to anchor
        await pg.click('.fl-pick'); await pg.mouse.click(600,300); await pg.wait_for_timeout(1500)
        print(await pg.eval_on_selector_all('.fl-chip','e=>e.map(x=>x.textContent)'))
        print(errs[:10]); await b.close()
asyncio.run(main())
